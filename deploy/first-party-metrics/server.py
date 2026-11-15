"""First-party daily counters. No raw events, identities, IPs, cookies or query strings stored.

Public surface: one versioned script and write-only POST. Reports require SSH/local disk.
"""
import hashlib
import json
import os
import re
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HOSTS = {"thepracticalbible.com": "bible", "medmissionsupplies.com": "mms",
         "missionarydoctors.com": "doctors", "meetingstoneai.com": "meetingstone",
         "personalitytestai.com": "personality", "psychologytestai.com": "psychology"}
SOURCES = {"direct_unknown", "google_paid", "meta_paid", "other_paid", "search_organic",
           "facebook_organic", "instagram_organic", "linkedin_organic", "social_other", "owned_referral", "referral_other"}
EMAIL_ATTEMPT_EVENTS = {"email_requested", "email_code_sent", "email_code_presented", "email_send_failed",
                        "email_security_failed", "email_verify_failed", "email_rate_limited",
                        "report_link_sent", "report_link_failed"}
ASSESSMENT_PROGRESS_EVENTS = {"test_progress_25", "test_progress_50", "test_progress_75"}
EVENTS = {"page_view", "visit_start", "article_view", "engaged_visit", "engaged_article",
          "link_click", "article_click", "cta_click", "outbound_click", "share_click", "app_store_click",
          "test_started", "first_answer", "test_completed", "profile_saved", "existing_profile_loaded",
          "report_preview", "email_verified", "report_viewed", "report_linked",
          "inquiry_accepted", "pathway_click"}
SITE_EVENTS = {
    "personality": {"test_started", "first_answer", "test_completed", "profile_saved", "existing_profile_loaded", "report_preview", "email_verified", "report_viewed", "report_linked"},
    "psychology": {"test_started", "first_answer", "test_completed", "profile_saved", "existing_profile_loaded", "report_preview", "email_verified", "report_viewed", "report_linked"},
    "mms": {"inquiry_accepted", "equipment_quote_click", "equipment_service_click", "careers_contact_click"},
    "doctors": {"pathway_click", "hospital_contact_click"},
    "bible": {"question_answered", "question_next_click", "chapter_next_click", "chapter_audio_60s"}}
REPORT_OUTCOMES = {"report_ai_ready", "report_ai_failed", "report_pdf_downloaded"}
for assessment_site in ("personality", "psychology"):
    SITE_EVENTS[assessment_site].update(EMAIL_ATTEMPT_EVENTS | ASSESSMENT_PROGRESS_EVENTS | REPORT_OUTCOMES)
SPECIAL = set().union(*SITE_EVENTS.values())
EVENTS.update(SPECIAL)
BOT = re.compile(r"bot|crawler|spider|headless|lighthouse|facebookexternalhit|preview|curl|python|wget|uptime", re.I)
SAFE_PATH = re.compile(r"^/[a-z0-9/_-]*(?:\.html)?$")
RECEIPT = re.compile(r"^[0-9a-f-]{36}$")
DIAGNOSTIC_REASONS = {
    "accepted": {"stored"},
    "duplicate": {"receipt_reused"},
    "rate_limited": {"site_minute_limit"},
    "rejected": {"body_size", "content_length", "json", "origin", "schema", "enum", "site_event", "receipt", "page", "event_scope"},
    "error": {"storage", "internal"},
}
VALIDATION_REASONS = {
    "origin": "origin", "schema": "schema", "enum": "enum", "site event": "site_event",
    "receipt": "receipt", "invalid public page": "page", "unknown site": "page",
    **{reason: "event_scope" for reason in ("chapter source", "chapter destination", "question source",
       "question destination", "contact destination", "hospital destination", "report source", "outcome target")},
}

def excluded(ua="", dnt="", gpc=""):
    return dnt == "1" or gpc == "1" or bool(BOT.search(ua))

def diagnostic_labels(site, event, quality):
    """Never retain arbitrary request values, even for rejected requests."""
    site = site if isinstance(site, str) and site in HOSTS.values() else "unknown"
    event = event if isinstance(event, str) and event in EVENTS else "unknown"
    if site == "unknown" or (event in SPECIAL and event not in SITE_EVENTS.get(site, set())):
        event = "unknown"
    quality = quality if isinstance(quality, str) and quality in {"visitor", "test"} else "unknown"
    return site, event, quality

def canonical_host(host):
    return host.lower().removeprefix("www.")

def page(site, value):
    if not isinstance(value, str) or len(value) > 240 or not SAFE_PATH.fullmatch(value):
        raise ValueError("invalid public page")
    value = value.rstrip("/") or "/"
    if value == "/index.html": value = "/"
    if site in {"personality", "psychology"}:
        return value if value in {"/", "/privacy", "/how-it-works"} else "/other"
    if site == "meetingstone":
        return value if value in {"/", "/inquiry", "/privacy-policy", "/terms-of-use"} else "/other"
    if any(x in value.split("/") for x in ["api", "admin", "profile", "account", "results", "preview", "playground"]):
        return "/other"
    if site == "bible":
        if re.fullmatch(r"/(question|positive-news)/[a-z0-9-]+", value) or re.fullmatch(r"/read/[a-z0-9-]+/\d{1,3}", value): return value
        return value if value in {"/", "/library", "/library/illustrated", "/top-100", "/controversial", "/read", "/question", "/positive-news", "/about", "/privacy", "/needs", "/project", "/submit"} else "/other"
    if site == "mms":
        value = value.removesuffix("/index.html")
        if value in {"/offerings", "/articles", "/contact", "/services", "/about", "/employment", "/measurement"}: value += ".html"
        if re.fullmatch(r"/(resources|equipment)/[a-z0-9-]+(?:\.html)?", value):
            return value if value.endswith(".html") else value + ".html"
        return value if value in {"/", "/index.html", "/contact.html", "/equipment.html", "/services.html", "/about.html", "/careers.html", "/learn.html", "/privacy.html", "/offerings.html", "/articles.html", "/employment.html", "/measurement.html"} else "/other"
    if site == "doctors":
        if re.fullmatch(r"/(news|hospitals|needs)/[a-z0-9-]+", value): return value
        return value if value in {"/", "/hospitals", "/news", "/needs", "/about", "/contact", "/apply", "/privacy"} else "/other"
    raise ValueError("unknown site")

def validate(host, origin, payload, ua="", dnt="", gpc=""):
    host = canonical_host(host)
    if host not in HOSTS or origin not in {"https://"+host, "https://www."+host}: raise ValueError("origin")
    if excluded(ua, dnt, gpc): return None
    if not isinstance(payload, dict) or set(payload) != {"page", "target", "source", "event", "quality", "receipt"}: raise ValueError("schema")
    site = HOSTS[host]
    if payload["event"] not in EVENTS or payload["source"] not in SOURCES or payload["quality"] not in {"visitor", "test"}: raise ValueError("enum")
    if payload["event"] in SPECIAL and payload["event"] not in SITE_EVENTS.get(site, set()): raise ValueError("site event")
    if not isinstance(payload["receipt"], str) or not RECEIPT.fullmatch(payload["receipt"]): raise ValueError("receipt")
    target = payload["target"]
    if target not in {"none", "external", "app_store", "phone", "email", "share", *["site:"+s for s in HOSTS.values()]}:
        target = page(site, target)
    path, event = page(site, payload["page"]), payload["event"]
    if event in {"chapter_next_click","chapter_audio_60s"} and not path.startswith("/read/"): raise ValueError("chapter source")
    if event == "chapter_next_click" and not target.startswith("/read/"): raise ValueError("chapter destination")
    if event in {"question_next_click","question_answered"} and not path.startswith("/question/"): raise ValueError("question source")
    if event == "question_next_click" and not target.startswith("/question/"): raise ValueError("question destination")
    if event in {"equipment_quote_click","equipment_service_click","careers_contact_click"} and target != "/contact.html": raise ValueError("contact destination")
    if event == "hospital_contact_click" and (not path.startswith("/hospitals/") or target != "external"): raise ValueError("hospital destination")
    if event in REPORT_OUTCOMES and path != "/": raise ValueError("report source")
    if event in REPORT_OUTCOMES | {"question_answered","chapter_audio_60s"} and target != "none": raise ValueError("outcome target")
    return (site, path, target, payload["source"], event, payload["quality"], payload["receipt"])

class Store:
    def __init__(self, path):
        self.path = path
        self.lock = threading.Lock()
        self.rate = {}
        with self.connect() as db:
            db.executescript('''PRAGMA journal_mode=WAL;
              CREATE TABLE IF NOT EXISTS counts(day TEXT,site TEXT,page TEXT,target TEXT,source TEXT,event TEXT,quality TEXT,n INTEGER,
                PRIMARY KEY(day,site,page,target,source,event,quality));
              CREATE TABLE IF NOT EXISTS receipts(digest TEXT PRIMARY KEY,expires INTEGER);
              CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT);
              CREATE TABLE IF NOT EXISTS collector_diagnostics(day TEXT,site TEXT,event TEXT,quality TEXT,outcome TEXT,reason TEXT,n INTEGER,
                PRIMARY KEY(day,site,event,quality,outcome,reason));
              ''')
            db.execute("INSERT OR IGNORE INTO metadata VALUES('started_at',?)", (datetime.now(timezone.utc).isoformat(),))
            db.execute("INSERT OR IGNORE INTO metadata VALUES('collector_diagnostics_started_at',?)", (datetime.now(timezone.utc).isoformat(),))
            self.diagnostics_started_at = db.execute("SELECT value FROM metadata WHERE key='collector_diagnostics_started_at'").fetchone()[0]
    @contextmanager
    def connect(self, timeout=10):
        db = sqlite3.connect(self.path, timeout=timeout)
        try:
            with db: yield db
        finally: db.close()
    def record(self, row, now=None):
        now = now or datetime.now(timezone.utc)
        site, path, target, source, event, quality, receipt = row
        digest = hashlib.sha256((site+":"+receipt).encode()).hexdigest()
        with self.lock, self.connect() as db:
            minute = int(now.timestamp()) // 60
            key = (site, minute)
            self.rate = {k:v for k,v in self.rate.items() if k[1] >= minute-1}
            if self.rate.get(key, 0) >= 1200:
                outcome, reason = "rate_limited", "site_minute_limit"
            else:
                db.execute("DELETE FROM receipts WHERE expires < ?", (int(now.timestamp()),))
                if db.execute("SELECT 1 FROM receipts WHERE digest=?", (digest,)).fetchone():
                    outcome, reason = "duplicate", "receipt_reused"
                else:
                    self.rate[key] = self.rate.get(key,0)+1
                    db.execute("INSERT INTO receipts VALUES(?,?)", (digest, int(now.timestamp())+10800))
                    db.execute("INSERT INTO counts VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(day,site,page,target,source,event,quality) DO UPDATE SET n=n+1", (now.date().isoformat(),site,path,target,source,event,quality))
                    db.execute("DELETE FROM counts WHERE day < ?", ((now.date()-timedelta(days=89)).isoformat(),))
                    outcome, reason = "accepted", "stored"
        # Observe only after the raw transaction commits. Diagnostics cannot roll it back.
        self.diagnose(site, event, quality, outcome, reason, now)
        return outcome != "rate_limited"
    def diagnose(self, site, event, quality, outcome, reason, now=None):
        """Best-effort, bounded operational counts; never raw request or error text."""
        if not isinstance(outcome, str) or outcome not in DIAGNOSTIC_REASONS:
            outcome, reason = "error", "internal"
        elif not isinstance(reason, str) or reason not in DIAGNOSTIC_REASONS[outcome]:
            outcome, reason = "error", "internal"
        site, event, quality = diagnostic_labels(site, event, quality)
        now = now or datetime.now(timezone.utc)
        day = now.date().isoformat()
        try:
            with self.connect(timeout=0.1) as db:
                db.execute("INSERT INTO collector_diagnostics VALUES(?,?,?,?,?,?,1) ON CONFLICT(day,site,event,quality,outcome,reason) DO UPDATE SET n=n+1", (day,site,event,quality,outcome,reason))
                db.execute("DELETE FROM collector_diagnostics WHERE day < ?", ((now.date()-timedelta(days=89)).isoformat(),))
            return True
        except Exception:
            # A broken diagnostics database must not convert a committed event into 503.
            # Failed diagnostic writes are an explicit coverage gap, never invented zeros.
            return False
    def diagnostics_report(self):
        """Private SSH/local report, separate from the unchanged website report schema."""
        keys = ["day","site","event","quality","outcome","reason","count"]
        try:
            with self.connect(timeout=0.1) as db:
                rows = [dict(zip(keys,r)) for r in db.execute("SELECT * FROM collector_diagnostics ORDER BY day,site,event,quality,outcome,reason")]
            persisted_available = True
        except Exception:
            rows, persisted_available = None, False
        return {"schema":1,"series":"collector_operational_diagnostics","started_at":self.diagnostics_started_at,
                "generated_at":datetime.now(timezone.utc).isoformat(),"timezone":"UTC",
                "persisted_available":persisted_available,"rows":rows,
                "limitations":"Request outcomes, not visitors or funnel conversions. Historical coverage is not measured. Failed diagnostic writes, process termination and transport failure leave unmeasured gaps; an available report does not establish complete delivery."}
    def report(self):
        with self.connect() as db:
            keys = ["day","site","page","target","source","event","quality","count"]
            rows = [dict(zip(keys,r)) for r in db.execute("SELECT * FROM counts ORDER BY day,site,page")]
            return {"schema":1,"started_at":db.execute("SELECT value FROM metadata WHERE key='started_at'").fetchone()[0], "generated_at":datetime.now(timezone.utc).isoformat(), "timezone":"UTC", "rows":rows}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def reply(self, status, body=b"", kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path == "/__metrics/v1/client.js" and canonical_host(self.headers.get("Host", "")) in HOSTS:
            return self.reply(200, Path(__file__).with_name("client.js").read_bytes(), "application/javascript")
        if self.path == "/health": return self.reply(200, b'{"status":"ok","schema":1}')
        self.reply(404)
    def do_POST(self):
        if self.path != "/__metrics/v1/event": return self.reply(404)
        data = None
        def observe(outcome, reason):
            if excluded(self.headers.get("User-Agent", ""), self.headers.get("DNT", ""), self.headers.get("Sec-GPC", "")):
                return
            host = canonical_host(self.headers.get("Host", ""))
            trusted_origin = self.headers.get("Origin", "") in {"https://"+host,"https://www."+host}
            site = HOSTS.get(host, "unknown") if trusted_origin else "unknown"
            fields = data if isinstance(data, dict) else {}
            self.server.store.diagnose(site, fields.get("event"), fields.get("quality"), outcome, reason)
        try:
            try:
                size = int(self.headers.get("Content-Length", "0"))
            except (ValueError, TypeError):
                observe("rejected", "content_length")
                return self.reply(400)
            if not 0 < size <= 1024:
                observe("rejected", "body_size")
                return self.reply(413)
            try:
                data = json.loads(self.rfile.read(size))
            except (ValueError, UnicodeError):
                observe("rejected", "json")
                return self.reply(400)
            row = validate(self.headers.get("Host", ""), self.headers.get("Origin", ""), data,
                           self.headers.get("User-Agent", ""), self.headers.get("DNT", ""), self.headers.get("Sec-GPC", ""))
            if row is None: return self.reply(204)
            if not self.server.store.record(row): return self.reply(429)
            self.reply(204)
        except (ValueError, TypeError, KeyError) as error:
            reason = VALIDATION_REASONS.get(error.args[0], "schema") if isinstance(error, ValueError) and error.args and isinstance(error.args[0], str) else "schema"
            observe("rejected", reason)
            self.reply(400)
        except Exception as error:
            observe("error", "storage" if isinstance(error, sqlite3.Error) else "internal")
            self.reply(503)  # No request payload or identifying metadata in logs.

if __name__ == "__main__":
    path = os.environ.get("METRICS_DB", "/var/lib/first-party-metrics/counts.sqlite3")
    server = ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "3196"))), Handler)
    server.store = Store(path)
    server.serve_forever()
