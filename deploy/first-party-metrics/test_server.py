import tempfile
import unittest
import json
import sqlite3
import threading
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest.mock import patch
from datetime import datetime, timedelta, timezone
from pathlib import Path
from server import Store, Handler, validate, page, EMAIL_ATTEMPT_EVENTS, ASSESSMENT_PROGRESS_EVENTS

def payload(**kw):
    return dict(page='/question/what-happens-after-death',target='none',source='google_paid',event='article_view',quality='visitor',receipt='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',**kw)

class Counters(unittest.TestCase):
    def test_release_events_require_correct_site_page_and_target(self):
        scenarios = [
            ("thepracticalbible.com","/read/genesis/1","/read/genesis/2","chapter_next_click"),
            ("thepracticalbible.com","/read/genesis/1","none","chapter_audio_60s"),
            ("thepracticalbible.com","/question/one","/question/two","question_next_click"),
            ("thepracticalbible.com","/question/one","none","question_answered"),
            ("missionarydoctors.com","/hospitals/sample","external","hospital_contact_click"),
        ]
        scenarios += [("medmissionsupplies.com","/services.html","/contact.html",e)
                      for e in ["equipment_quote_click","equipment_service_click","careers_contact_click"]]
        scenarios += [(s,"/","none",e) for s in ["psychologytestai.com","personalitytestai.com"]
                      for e in ["report_ai_ready","report_ai_failed","report_pdf_downloaded"]]
        for host,path,target,event in scenarios:
            p = dict(payload(),page=path,target=target,event=event,quality="test")
            self.assertEqual(validate(host,"https://"+host,p)[1:6],(path,target,"google_paid",event,"test"))
            for bad in [dict(p,target="share"),dict(p,email="example.invalid")]:
                with self.assertRaises(ValueError):validate(host,"https://"+host,bad)
            with self.assertRaises(ValueError):validate("meetingstoneai.com","https://meetingstoneai.com",p)
    def test_email_milestones_are_scoped_and_private(self):
        self.assertEqual(len(EMAIL_ATTEMPT_EVENTS),9)
        self.assertEqual(ASSESSMENT_PROGRESS_EVENTS,{'test_progress_25','test_progress_50','test_progress_75'})
        for event in EMAIL_ATTEMPT_EVENTS | ASSESSMENT_PROGRESS_EVENTS:
            for host in ['personalitytestai.com','psychologytestai.com']:
                for quality in ['visitor','test']:
                    p=dict(payload(),page='/',event=event,quality=quality)
                    row=validate(host,'https://'+host,p)
                    self.assertEqual(row[4:6],(event,quality))
                    for key in ['email','code','answers','error','report_id']:
                        with self.assertRaises(ValueError):validate(host,'https://'+host,dict(p,**{key:'private'}))
            for host in ['thepracticalbible.com','medmissionsupplies.com','missionarydoctors.com','meetingstoneai.com']:
                with self.assertRaises(ValueError):validate(host,'https://'+host,dict(payload(),page='/',event=event))
    def test_email_milestones_preserve_retry_dedup_and_test_separation(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as tmp:
            s=Store(str(Path(tmp)/'data.sqlite'))
            for n,event in enumerate(sorted(EMAIL_ATTEMPT_EVENTS | ASSESSMENT_PROGRESS_EVENTS)):
                for j,quality in enumerate(['visitor','test']):
                    p=dict(payload(),page='/',event=event,quality=quality,receipt=f'{n*2+j:08x}-aaaa-4aaa-aaaa-aaaaaaaaaaaa')
                    row=validate('personalitytestai.com','https://personalitytestai.com',p)
                    s.record(row);s.record(row)
            rows=s.report()['rows']
            self.assertEqual(len(rows),24)
            self.assertTrue(all(r['count']==1 for r in rows))
            self.assertTrue(all(set(r)=={'day','site','page','target','source','event','quality','count'} for r in rows))
    def test_privacy_and_input_boundary(self):
        p=payload()
        for bad in [dict(p,phone='123'),dict(p,page='/question/topic?email=private'),dict(p,event='answers'),dict(p,source='raw-search-term'),dict(p,target='https://external.test/private'),dict(p,receipt='person-id')]:
            with self.assertRaises(ValueError):validate('thepracticalbible.com','https://thepracticalbible.com',bad)
        for host,origin in [('pairbondai.com','https://pairbondai.com'),('thepracticalbible.com','https://evil.test')]:
            with self.assertRaises(ValueError):validate(host,origin,p)
        self.assertIsNone(validate('thepracticalbible.com','https://thepracticalbible.com',p,dnt='1'))
        self.assertIsNone(validate('thepracticalbible.com','https://thepracticalbible.com',p,gpc='1'))
        self.assertIsNone(validate('thepracticalbible.com','https://thepracticalbible.com',p,ua='Googlebot'))
        with self.assertRaises(ValueError):validate('thepracticalbible.com','https://thepracticalbible.com',dict(p,event='profile_saved'))
    def test_no_sensitive_path_and_aliases(self):
        self.assertEqual(page('personality','/profile/someone'),'/other')
        self.assertEqual(page('mms','/resources/ultrasound/index.html'),'/resources/ultrasound.html')
        self.assertEqual(page('mms','/articles/'),'/articles.html')
    def test_dedup_qa_and_retention(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as tmp:
            s=Store(str(Path(tmp)/'data.sqlite'))
            p=payload()
            row=validate('thepracticalbible.com','https://thepracticalbible.com',p)
            now=datetime(2026,10,22,tzinfo=timezone.utc)
            s.record(row,now);s.record(row,now)
            test=validate('thepracticalbible.com','https://thepracticalbible.com',dict(p,quality='test',receipt='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'))
            s.record(test,now)
            report=s.report()
            self.assertEqual(sum(r['count'] for r in report['rows'] if r['quality']=='visitor'),1)
            self.assertEqual(sum(r['count'] for r in report['rows'] if r['quality']=='test'),1)
            s.record(row,now+timedelta(days=100))
            self.assertEqual(len(s.report()['rows']),1)
            self.assertEqual(s.report()['rows'][0]['count'],1)
            self.assertNotIn('receipt',str(s.report()))
class Diagnostics(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=Path(__file__).parent)
        self.dbpath = str(Path(self.tmp.name)/'data.sqlite')
        self.store = Store(self.dbpath)
        self.http = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.http.store = self.store
        self.thread = threading.Thread(target=self.http.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.http.shutdown()
        self.http.server_close()
        self.thread.join()
        self.tmp.cleanup()

    def request(self, data=None, body=None, headers=None, method='POST', path='/__metrics/v1/event'):
        body = json.dumps(data if data is not None else payload()).encode() if body is None else body
        values = {'Host':'thepracticalbible.com','Origin':'https://thepracticalbible.com',
                  'User-Agent':'Mozilla/5.0','Content-Type':'text/plain'}
        values.update(headers or {})
        connection = HTTPConnection(*self.http.server_address, timeout=2)
        try:
            connection.request(method, path, body=body, headers=values)
            response = connection.getresponse()
            response.read()
            return response.status
        finally:
            connection.close()

    def outcomes(self):
        return {(r['outcome'],r['reason']):r['count'] for r in self.store.diagnostics_report()['rows']}

    def test_accept_duplicate_and_rate_limit_leave_raw_counts_unchanged(self):
        self.assertEqual(self.request(), 204)
        self.assertEqual(self.request(), 204)
        self.assertEqual(self.outcomes(), {('accepted','stored'):1,('duplicate','receipt_reused'):1})
        self.assertEqual(sum(r['count'] for r in self.store.report()['rows']), 1)
        self.store.rate[('bible',int(datetime.now(timezone.utc).timestamp())//60)] = 1200
        self.assertEqual(self.request(data=dict(payload(),receipt='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb')), 429)
        self.assertEqual(self.outcomes()[('rate_limited','site_minute_limit')], 1)
        self.assertEqual(sum(r['count'] for r in self.store.report()['rows']), 1)
        # Existing rate-limit semantics apply before receipt lookup; no hidden behavior change.
        self.assertEqual(self.request(), 429)

    def test_validation_failures_have_only_fixed_reason_labels(self):
        private = 'sensitive-contact-and-token-example'
        checks = [
            ({'body':b'{'},400,'json'),
            ({'body':b'\xff'},400,'json'),
            ({'body':b'a'*1025},413,'body_size'),
            ({'headers':{'Content-Length':'bad'}},400,'content_length'),
            ({'data':dict(payload(),email=private)},400,'schema'),
            ({'data':dict(payload(),event=private)},400,'enum'),
            ({'data':dict(payload(),event=[private])},400,'schema'),
            ({'data':dict(payload(),page='/question/test?token='+private)},400,'page'),
            ({'data':dict(payload(),receipt=private)},400,'receipt'),
            ({'data':dict(payload(),event='first_answer')},400,'site_event'),
            ({'data':dict(payload(),event='question_next_click',target='none')},400,'event_scope'),
            ({'headers':{'Origin':'https://'+private+'.invalid'}},400,'origin'),
        ]
        for args,status,reason in checks:
            with self.subTest(reason=reason,args=args):
                self.assertEqual(self.request(**args),status)
        rows = self.store.diagnostics_report()['rows']
        self.assertEqual(sum(r['count'] for r in rows),len(checks))
        self.assertEqual({r['reason'] for r in rows},{x[2] for x in checks})
        self.assertTrue(all(set(r)=={'day','site','event','quality','outcome','reason','count'} for r in rows))
        self.assertNotIn(private,json.dumps(rows))
        self.assertNotIn(private,self.db_dump())
        self.assertEqual(self.store.report()['rows'],[])
        self.assertTrue(all(r['site']=='unknown' and r['event']=='unknown' for r in rows if r['reason']=='origin'))

    def db_dump(self):
        with self.store.connect() as db:
            return '\n'.join(db.iterdump())

    def test_opt_out_bot_and_wrong_route_have_no_diagnostic_or_marketing_rows(self):
        for header in [{'DNT':'1'},{'Sec-GPC':'1'},{'User-Agent':'Googlebot'}]:
            self.assertEqual(self.request(headers=header),204)
            self.assertEqual(self.request(headers=header,body=b'{'),400)
        self.assertEqual(self.request(path='/not-a-metrics-route'),404)
        self.assertEqual(self.request(method='GET',path='/__metrics/v1/diagnostics'),404)
        self.assertEqual(self.store.report()['rows'],[])
        self.assertEqual(self.store.diagnostics_report()['rows'],[])

    def test_storage_and_internal_failures_do_not_record_exception_text(self):
        for error,reason in [(sqlite3.OperationalError('private-db-path-and-query'),'storage'),
                             (RuntimeError('private-request-detail'),'internal')]:
            with patch.object(self.store,'record',side_effect=error):
                self.assertEqual(self.request(),503)
            self.assertEqual(self.outcomes()[('error',reason)],1)
        self.assertNotIn('private-',self.db_dump())
        self.assertEqual(self.store.report()['rows'],[])

    def test_failed_diagnostics_cannot_undo_committed_event_or_expose_identifiers(self):
        with self.store.connect() as db:
            db.execute('DROP TABLE collector_diagnostics')
        self.assertEqual(self.request(),204)
        self.assertEqual(sum(r['count'] for r in self.store.report()['rows']),1)
        report=self.store.diagnostics_report()
        self.assertFalse(report['persisted_available'])
        self.assertIsNone(report['rows'])
        self.assertFalse(self.store.diagnose('bible','article_view','visitor','accepted','stored'))
        self.assertNotIn(payload()['receipt'],json.dumps(report))
        self.assertNotIn('digest',json.dumps(report))

    def test_existing_database_and_schema1_report_preserved(self):
        self.request()
        before=self.store.report()
        with self.store.connect() as db:
            db.execute('DROP TABLE collector_diagnostics')
            db.execute("DELETE FROM metadata WHERE key='collector_diagnostics_started_at'")
        upgraded=Store(self.dbpath)
        after=upgraded.report()
        self.assertEqual(set(after),{'schema','started_at','generated_at','timezone','rows'})
        self.assertEqual(after['started_at'],before['started_at'])
        self.assertEqual(after['rows'],before['rows'])
        self.assertEqual(upgraded.diagnostics_report()['rows'],[])
        # Reopening must retain the new measurement start instead of claiming historical coverage.
        self.assertEqual(Store(self.dbpath).diagnostics_started_at,upgraded.diagnostics_started_at)

    def test_test_quality_separation_retention_and_label_bounding(self):
        now=datetime(2026,11,15,tzinfo=timezone.utc)
        self.store.diagnose('psychology','first_answer','visitor','accepted','stored',now)
        self.store.diagnose('psychology','first_answer','test','accepted','stored',now)
        rows=self.store.diagnostics_report()['rows']
        self.assertEqual({r['quality'] for r in rows},{'visitor','test'})
        self.store.diagnose({'secret':'value'},['answer'],['contact'],'made-up-outcome','raw-error',now+timedelta(days=100))
        rows=self.store.diagnostics_report()['rows']
        self.assertEqual(len(rows),1)
        self.assertEqual((rows[0]['site'],rows[0]['event'],rows[0]['quality'],rows[0]['outcome'],rows[0]['reason']),
                         ('unknown','unknown','unknown','error','internal'))
        self.assertNotIn('secret',self.db_dump())

if __name__=='__main__': unittest.main()
