# Smoke check on the real platform

`/forge smoke` deploys the development environment and runs the app's self-test inside Forge on
a Jira Cloud site, then tests the public supplier form from outside (the GitHub Actions
runner), then checks the result inside Forge again. See `docs/ENVIRONMENTS.md` for how it is
guarded.

Last run: 22 December 2026, commit `7c27af6`, result **ALL PASS**. The site name and link are
removed; nothing else is changed.

```
site: <demo site>.atlassian.net
== step 1: inside Forge (storage, Jira as the app, request, own data)
PASS storage: list returns all 25 keys across pages  [25]
PASS storage: values round-trip
PASS a PDF can be read inside Forge  [{"kind":"read","figure":true,"page":1,"line":"Self-test Embedded emissions: 0.31 t CO2e per tonne Sample document create…","verifier":null}]
PASS storage: delete works
PASS the deployed version can be read  [3.36.0]
PASS storage: a write-once key is created once and refused the second time  [true false]
PASS jira: the app can list projects  [24 projects of the demo site]
PASS settings saved  [CLSD]
PASS supplier saved
PASS product saved
PASS request created with Jira work items  [CLSD-34; ]
PASS fuel saved, comment and status change accepted by Jira
PASS production saved; number is 297.87 EUR per tonne  [297.86686]
PASS supplier link created  [https://<app>.hello.atlassian-dev.net/x1/<id>?t=...]
== step 2: the public supplier form, from outside
GET form: HTTP 200, 14790 bytes
PASS security headers reach the browser
PASS form page shown
PASS a wrong link gets 404
PASS the test link does not open real data without the key
PASS answer with a 2900000 byte file accepted
== step 3: inside Forge again (answer arrived, proof attached, accept, clean up)
PASS request still readable
PASS supplier answer arrived through the public form  [submitted 0.25]
PASS proof file attached to the Jira work item  [[{"at":"2026-12-22T16:43:06.429Z","attachmentId":"10109","check":{"kind":"unreadable"},"filename":"report.pdf","on":"CLSD-36","size":2900016}]]
PASS accepted; number is 22.88 EUR per tonne  [22.875048; ]
PASS request removed from storage
PASS self-test storage is empty again
SMOKE: ALL PASS
```

What this shows:

- Storage works as the code assumes: paged listing, and the atomic "write only if absent" call
  that the short lock is built on.
- Jira calls made as the app work: listing projects, creating a work item and its tasks side by
  side, comments, status moves, attachments.
- The numbers on the real platform are the ones in the tests: EUR 297.87 per tonne with the
  factory's own data and the supplier on the default, EUR 22.88 with the supplier's accepted
  figure.
- The public form is reachable from outside with its security headers, a wrong link gets 404,
  and a 2.9 MB file made of random bytes (the worst case for form encoding) is accepted and
  lands on the Jira work item.

What it does not show: the Jira screens, the Rovo agent and the MCP tools need a signed-in
person and are covered by the judge guide.
