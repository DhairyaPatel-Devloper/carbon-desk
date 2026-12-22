# Devpost submission text

> **Bonus prizes:** the text for both is below. If the form allows only one bonus, choose Best Agents.

Paste each part into the field of the same name. Links in `[square brackets]` are filled in at
submission time.

## The short fields

| Field | Text |
| --- | --- |
| Project name | Carbon Desk for Jira |
| Elevator pitch | A factory sells bolts to Europe, and its buyer will owe the EU for the CO2 released in making the steel. Carbon Desk is a Jira app that collects the mills' proof and shows that bill fall. |
| Category | Apps for Specialized Industries (manufacturing) |
| Bonus prizes | Best Agents; Best app with Atlassian MCP |
| Built with | forge, jira, rovo, atlassian-mcp, custom-ui, react, javascript, node.js, esbuild, github-actions |
| Video | [YouTube link, added at submission] |
| Installation link | https://developer.atlassian.com/console/install/ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c?signature=AYABeJGBf6yAr7nW%2BIGtvGLw4o4AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBm0e0HILUbeECdG9pfdfmKQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEW9Ij8NwrzUz4VP3AIBEIA74eB0yDDjXe%2BJ%2FPWRs3V55gX7wts1gb3Yuiav040B%2BEcT2vP629Kd5kXaWvRxgt%2BDtJgDfzhLOShDx8sAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJdZjmj8c5DaMcv%2F7WDB0AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMziF5plZBTfFlVKOTAgEQgDtmBADYLimX1zenSpz3orjNzJt0WpHKydemf81shikMBe%2BFVgnj2keNQgxvonw8bxmVrOSsQBTGk22ihAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAdsIf%2BFFVgdJpYAv2lH%2BZu4AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwJQk%2FYx6vy%2F5%2BFUYACARCAO3Cq8%2Fj7s9vFULHi1DBuifPN319z26KjFcQzSgrBwaBjxl6ybunWS4o8QfvflRgCAcaLPs27ZZBPN7AzAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOK%2Fc%2FOo2g%2Fo2iFJWul18eP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKsc3QOPRiiv1f02ETvDFlj28y1UQTP2eWe7El8qIKC0xArjeZMrwoIH3z1clsnZ2mZ6u1awx261e3d1TZtMCXtlGg%3D&product=jira |
| Try it out | https://carbon-desk.bydhairya.cv (overview, judge guide, architecture); demo at https://carbon-desk.bydhairya.cv/demo/ |

## About the project

Everything below goes into the long description.

---

## Inspiration

A factory sells 100 tonnes of steel bolts to a buyer in Europe. The bolts arrive on time. Behind
them a carbon bill is building up: about forty thousand euro, for the CO2 released when the steel
was made. The buyer has to settle it in 2027, by 30 September.

Nobody can prove how much CO2 that really was. So the EU assumes a high amount and adds 10%.
With proof from the factory and just one of its two steel mills, the same bill would be about
fourteen thousand.

This is the EU's Carbon Border Adjustment Mechanism (CBAM). It counts for goods imported since 1
January 2026; the certificates that pay for them go on sale on 1 February 2027. It reaches factories in every country that sells steel or aluminium goods to the EU. About
20,000 importers in the EU come under it. (The European Commission says some 182,000 small ones, 90% of all, are exempt, and that more than 99% of the emissions stay covered.) With no
proof, the same 100 tonnes of bolts carry a bill of about EUR 38,000 from Türkiye, EUR 41,000 from
India, EUR 47,000 from China and EUR 64,000 from Indonesia. The EU's mark-up grows to 20% in 2027 and
30% from 2028. From 2028 the rule is set to cover 417 more steel and aluminium products.

The formula is not the hard part. In our sample, 98% of the CO2 in a bolt comes from the mills that
made the steel, not from the factory. So a small exporter has to ask each mill for a figure and a
proof, on time, and know what each missing answer costs. That is tracked work with owners, due dates
and evidence. That is what Jira is for.

## What it does

Carbon Desk is a Jira app that runs the whole chase.

- **One order, one work item.** A buyer's request becomes a Jira work item, with one task for each
  missing figure.
- **Mills answer on a phone.** The email to the mill opens ready to send, with a private link to a
  short form. No Jira account. The figure and proof file land on the mill's Jira task.
- **A person checks the proof.** If the mill sends a PDF, the app finds the figure in its text and
  shows the line. A person accepts it or sends it back. Nothing a mill types changes the estimate
  before that.
- **Three bills, honestly labelled.** With no data, with your data, and if the mills' figures were
  verified. The app always says whether a figure is an estimate or can be declared today.
- **What to do next, in euro.** Actions are ranked by euro per tonne and become Jira tasks with one
  press.
- **A report for the buyer.** A PDF to download, or a PDF and CSV attached to the work item, in the
  field names of the European Commission's template.
- **Your own order in one form.** Buyer, product and mills become an order with its Jira tasks.
- **Reminders.** A daily comment on open tasks as the due date comes close.
- **An agent that explains.** A Rovo agent answers "what is missing?" and "what if this mill gave us
  0.3?" from the calculated figures, and adds a mill or a task after a clear yes. The same tools are
  open to other agents through Atlassian MCP.

The sample order shows it. The buyer pays EUR 40,848 on the EU's assumed value. With the factory's
own fuel data the estimate is EUR 29,781. With one mill's figure accepted with a verifier's report it
is EUR 14,067. These are estimates until the factory's own figures are verified too. So the exporter
sees what proof is worth before paying a verifier, and has the mills' evidence filed when the
verifier asks for it. (The EU values are official; the factory and mill figures are illustrative.)

## How we built it

One Forge app. No server of our own, no outside service, and no AI model call of its own.

| Atlassian service | What Carbon Desk uses it for |
| --- | --- |
| Jira (REST API) | Requests are work items and data owners get tasks. Supplier answers arrive as comments and attachments, tasks move to in progress and done, and Jira's own permissions decide who sees and changes what |
| Forge Custom UI (`jira:globalPage`, `jira:issuePanel`) | The app page and the work item panel: responsive screens in React that follow the site's light or dark theme |
| Rovo (`rovo:agent`, `action`, `rovo:skill`) | An agent with six actions. Every figure in its answers comes from the calculation |
| Atlassian MCP (`rovo:mcp`) | The same six tools for other agents: four read; two add a Jira task or a supplier after a clear yes |
| Forge functions | The backend for the screens, the form, the reminder and the actions |
| Forge storage | Settings, products, suppliers, requests and tasks. Only the hash of a supplier link is kept |
| Web trigger | The public supplier form |
| Scheduled trigger | The daily reminder |

- The calculation engine is plain JavaScript with no Forge code. Scripts import 10,910 default
  values (121 countries and the table for other countries) and 570 benchmark codes from the
  European Commission's workbooks.
- The tests reproduce the Commission's worked example for a screws and nuts factory within
  0.002. There are more than 200 tests, including the screens, which are rendered with the real backend
  calls and clicked through.
- The backend takes its storage and its Jira client as arguments. So the same code runs in
  Forge, in the tests, and in the demo in the browser on our docs site.
- A pipeline deploys through GitHub Actions and runs a smoke check inside Forge on a real Jira
  site: storage, Jira calls, the public form from outside with a file upload.
- Before submission a security review and a quality review were run against the code, twice.
  The findings were fixed or listed as known, with regression tests for the attacks.

## Challenges we ran into

- **Getting the method right.** The rule has default values, mark-ups, two benchmark columns,
  production routes and a free allocation that is phased out to 2034. We checked the engine
  against the Commission's own examples before building any screen.
- **Being honest.** Our first version called an estimate "declarable" and a possible saving
  "saved". The review caught it. Now a number counts only when the factory's own data is
  verified, nothing a supplier types moves it until it is verified and accepted, and an amount
  at stake is never shown as a saving.
- **A public form inside Forge.** The supplier has no Jira account. The link carries a random
  256-bit token of which only the hash is stored, the page allows no outside content, and every
  field is checked again on the server. The price: the app cannot carry the Runs on Atlassian
  badge, because Forge excludes apps with such a page. It still uses only Atlassian compute and
  storage.
- **Making it readable.** The first screens used Jira's standard components and were crowded,
  worst of all on a phone. We rebuilt them as our own responsive screens: the number first, then
  what to do next.

## Accomplishments that we're proud of

- The number can be checked: every figure has a source, the sum is shown line by line, and an
  independent review matched all 10,910 default values against the Commission's workbook.
- A supplier with no Jira account can answer on a phone in a few minutes.
- The agent gets every figure from the app's calculation, so its answers can be checked on the screens.
- A judge can try the real screens in a browser before installing anything.

## What we learned

The formula is the small part. The product is the chase: who owes which figure, by when, with
what proof, and what it costs if they do not answer.

## What's next for Carbon Desk

- Aluminium and steel routes with electricity (indirect emissions), then cement and fertiliser.
- Supplier answers reused across requests and years.
- The Commission's operator template filled in as a spreadsheet, not only the summary sheet.
- A pilot with exporters in more than one country.

---

## The Codegeist questions

### How it meets the technology requirement

Carbon Desk is a Forge app for Jira. It uses Custom UI modules (`jira:globalPage`,
`jira:issuePanel`), the Jira REST API, Forge storage, a web trigger and a scheduled trigger. It
defines a Rovo agent with six actions and a skill (`rovo:agent`, `action`, `rovo:skill`) and
exposes the same six tools through the Atlassian MCP server (`rovo:mcp`).

### Best Agents

The Carbon Desk agent does not have to guess. It is instructed to call a tool for every figure, and
the tools run the same calculation as the screens:

- `list-carbon-requests`: what is open, due and missing
- `explain-carbon-request`: one request, with both costs, the missing data and ranked actions
- `eu-default-lookup`: what the EU assumes for a customs code, country and year
- `what-if-supplier-figure`: what a request would cost if a supplier gave a verified figure
- `create-carbon-task`: creates a Jira task for a ranked action, only after a clear yes
- `add-supplier`: adds a mill from chat, only after a clear yes

It opens from inside the app: an **Ask AI** line at the top of every page passes on the question
and the request on screen, and **Ask AI to explain this** does the same for one number.

### Best app with Atlassian MCP

The same six tools are exposed with `rovo:mcp`, so an outside agent can ask a factory's Jira
what a carbon request is missing and what it would cost. Four tools read. Two write: one creates a
Jira task and one adds a mill, each only after a clear yes. The tools stay off until a site
administrator turns them on, and each call runs under the asking person's own Jira permissions. The address and the steps are on the app's AI
assistant tab and in the judge guide.

### Testing instructions

1. Open the installation link and install the app on a Jira Cloud site where you are a site
   administrator.
2. Open **Apps > Carbon Desk**, fill in the set-up form (country `India`, year `2026`, price empty)
   and press **Save and start**.
3. Press **Load the sample exporter**. The Nordbolt order opens: EUR 40,848 with no data, EUR 29,781
   with your data.
4. Under Mill A press **Accept this figure**. The estimate falls to EUR 14,067.
5. On Mill B press **Ask the supplier**, **Make a new private link**, **Open the supplier form**, and
   answer as the mill. Back on the order press **Refresh**.
6. Press **Download report (PDF)** for the buyer's report.
7. Open the **AI assistant** tab and press a question. Then ask the agent: "Add a mill: Test Steel, in
   Türkiye." It asks for a yes, and Rovo shows
   a card to confirm. The mill is then on the **Suppliers** tab. (This step needs Rovo on the site; the rest does not.)
8. To try your own order: **Home > Your own order > Fill in an example**.

Every step with what you should see, a path without Rovo, and troubleshooting:
https://carbon-desk.bydhairya.cv/guide (also `docs/JUDGE_GUIDE.md`).

No Jira site? The demo at https://carbon-desk.bydhairya.cv/demo/ runs the same screens on the same
sample in a browser.
