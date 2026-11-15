# Private six-site measurement

## Collector outcome diagnostics (server-only)

The separate private `collector_diagnostics` SQLite table records UTC-day request counts by fixed site, event, visitor/test/unknown quality, outcome and reason. Outcomes distinguish a committed event (`accepted/stored`), a deduplicated delivery (`duplicate/receipt_reused`), the existing site/minute limit, fixed validation rejection reasons and storage/internal failures. These are operational request outcomes, never visitors, assessment answers, browser readiness or additional conversions. Do not add them to the existing website counters or use retries as funnel stages.

`Store.diagnostics_report()` is a separate local reporting method; no public diagnostics route exists. The existing `Store.report()` schema, counts, receipt deduplication, rate limit, source classification and browser script remain unchanged. `collector_diagnostics_started_at` records the first database initialization with this feature; earlier history is **Not measured**, not zero. Daily diagnostic rows expire after 90 days on the next diagnostic write. A private SQL reader may select only these aggregate columns and the measurement-start metadata; it must never export the `receipts` table.

Diagnostics retain no path, source bucket, receipt hash, raw host/referrer, IP, cookie, query, contact information, free-form exception or request text. Unknown labels collapse to fixed `unknown` values. DNT, GPC and recognized bot requests remain excluded from both diagnostics and marketing counts. Tests remain explicitly separate. Requests rejected by nginx, events never sent by a browser, process termination and transport losses before reaching the handler are outside this measurement.

Diagnostic writes occur after the raw counter commits and are best effort with a short lock timeout. A diagnostic failure cannot undo accepted traffic or change its successful response. `persisted_available: false` means durable diagnostics are unavailable, not zero failures. Failed diagnostic writes leave a measurement gap; no fallback estimates are invented. Even a currently available report does not establish complete prior delivery or diagnostic coverage during a database failure.

The existing browser sends only its coarse source bucket with `credentials: omit` and `referrerPolicy: no-referrer`. The collector therefore cannot distinguish a Gmail arrival misclassified as search from a real search arrival. No server-side reclassification or historical attribution backfill is performed. A source fix or browser-rendered/question-ready milestone requires a separately authorized client change.

For a server-only release, preserve the current live `client.js`, nginx configuration and systemd service byte-for-byte. Stage the reviewed server and tests in a new release cloned from the current release, verify the previous server/source hashes again, test against temporary databases, and switch the collector release only. Do not use a stale full release or deploy unrelated website changes. Record the verified start and previous symlink for rollback; rollback keeps the additive diagnostics table and all raw counters.

## Assessment funnel milestones (October 25 release)

The collector accepts twelve additional fixed events only for Personality and Psychology. Nine email stages are: `email_requested`, `email_code_sent`, `email_code_presented`, `email_send_failed`, `email_security_failed`, `email_verify_failed`, `email_rate_limited`, `report_link_sent`, and `report_link_failed`. The other three are `test_progress_25`, `test_progress_50`, `test_progress_75`, emitted when an actual answer crosses 35/70/105 distinct answered questions of 140. Passive draft restoration and navigation do not emit them. These are browser milestones, at most once per page, not all attempts or unique people. No identity, free-form error or email-provider message data is added. Existing test quality, privacy signals, retry deduplication and other sites remain unchanged.

Send-confirmed means provider accepted, not inbox delivery or reading. Request-error events can include ambiguous transport outcomes even when a provider accepted mail. Code-presented means its form mounted or restored. Security-failed means a visible challenge/load failure, not waiting or expiry. Successful email verification and full-report display stay separate existing events.

After the frontend is verified live, record its actual ISO timestamp in the private output `Website-Metric-Releases.json` as `{"assessment_funnel_milestones":"ACTUAL_VERIFIED_UTC_TIMESTAMP"}`. The dashboard generator reads this file, or an explicit `--measurement-releases` path. Missing coverage or earlier ranges show **Not measured** instead of invented historical zeros. A range crossing release contains only measured events after release; separate provider delivery audits must never be backfilled as browser events.

The on-demand generator preserves existing dated advertising/budget/support metadata and curated HTML sections. It changes aggregate fields and embedded JSON only when refreshing an existing dashboard, and stops if its input/output files change concurrently. Initial creation still uses the template; a renderer upgrade requires its own reviewed update.

Focused checks: `python -m unittest test_server.py test_dashboard_refresh.py`; `node --test test-client.mjs test-dashboard.mjs`.

The owner requested all-source totals, article views/clicks, meaningful outcomes, QA exclusion and one dashboard on October 22, 2026. This collector adds no paid subscription or ad-platform pixel.

`server.py` listens only on 127.0.0.1:3196. The six named nginx application blocks expose exactly `GET /__metrics/v1/client.js` and write-only `POST /__metrics/v1/event`. They do not expose a report. Cookies, authorization and forwarding IP headers are removed; location access logs are off. Reports are retrieved through existing authorized SSH. Existing website access logs are not imported.

The SQLite file is `/var/lib/first-party-metrics/counts.sqlite3`, outside website releases, owned by www-data. It stores daily UTC counters by site, public path, fixed source bucket, fixed event and visitor/test quality. No individual browsing records, raw referrers/query strings, answers, scores, contact details or visitor IDs. Each delivery has a distinct random receipt hashed for deduplication for three hours. Daily aggregates expire after 90 days; cleanup is on next write. The systemd service is sandboxed and has no external network access. This is a web-serving process, not an agent monitoring automation.

Deploy tested sources to a new server staging directory and run `sudo python3 install.py`. It backs up only the six exact nginx files, validates nginx before reloading, preserves runtime data, and restores configurations on failure. Site-specific frontend changes deploy through their established workflows. Do not overwrite other server files or environments. After installation verify script/collector on each host and report-only access is unavailable publicly. Preserve the release receipt and previous symlink for rollback.

## Interpretation

- Page views are visible browser page opens and route changes. Visit starts are per-tab visits after 30 minutes inactivity, not unique people. Privacy signals, blocking, no-JS and bot filtering can undercount. Bots that mimic people can still pass.
- Article clicks count links into an article; views count arrivals. These do not provide card-impression CTR. Article engagement requires 60 visible/focused seconds and a trusted interaction.
- Source categories come from fixed UTM categories or known referrer domains, not proof of paid incrementality. No cross-domain visitor joining.
- MMS `inquiry_accepted` occurs only after the form service accepts the submission; mailbox receipt, qualification and revenue need separate confirmation.
- Assessment starts, first answer, completion, new save and existing-profile load hook into existing transitions. No answer values are read. App Store clicks are not installs or native activation.
- Doctors pathway clicks require engaged time on hospitals/apply pages before an external link. They are not applications or service delivered.
- `?traffic_test=1` on each site sets a browser-local internal-test flag. A badge appears except on MissionaryDoctors, whose banners remain clear. Test counts stay separate on every site. `?traffic_test=0` removes the flag. Known QA campaign codes and WebDriver also use the test bucket. Team members must enable this on each browser they use. Old legacy campaign counters and Bible read counts remain separate; historical totals cannot be reconstructed as humans or source-level traffic.

Run `python -m unittest test_server.py` and `node --test test-client.mjs`. The private dashboard refresh tool exports only aggregate rows and builds a local HTML dashboard. No public analytics credentials, cron jobs, extra advertising or account permissions are introduced.

## Dashboard refresh

The activation date of each website feature is recorded in the private dashboard release metadata. Bible focused reading retains its original definition. `chapter_audio_60s` measures a minute of advancing media at the chosen rate, including background playback. Next-chapter navigation, the mobile next-question link, and voluntary short-answer feedback have separate counters. MMS records quote, service, and careers contact-link clicks. Doctors records marked outbound hospital-information clicks separately from the existing focused pathway event. Assessment report-ready and report-failed events reflect the status observed by the browser; PDF retrieval means validated bytes were handed to the browser for download. These are daily aggregate events. No answers, addresses, link tokens or report IDs are added.

Run `python refresh_dashboard.py --output <private-output-folder> --ledger <traffic-spend-ledger.json> --coverage <coverage.json>` from the authorized workstation. It uses the existing `meetingstone-vps` SSH alias, reads only daily aggregate tables and the separately labeled legacy counters, and writes `Website-Traffic-Dashboard.html` plus `Website-Traffic-Data.json`. Open the HTML locally; never deploy the report or its data under a public website. The ad table is a separately dated ledger snapshot, not a live billing feed. Website statistics update when the refresh command runs.
