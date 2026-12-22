# Devpost submission text

Paste each part into the field of the same name. Links in `[square brackets]` are filled in at
submission time.

## The short fields

| Field | Text |
| --- | --- |
| Project name | Carbon Desk for Jira |
| Elevator pitch | The EU now bills importers for the carbon in steel. Carbon Desk turns a buyer's carbon request into Jira work, collects proof from suppliers and shows what each missing answer costs. |
| Category | Apps for Specialized Industries (manufacturing) |
| Bonus prizes | Best Agents; Best app with Atlassian MCP |
| Built with | forge, jira, rovo, atlassian-mcp, custom-ui, react, javascript, node.js, esbuild, github-actions |
| Video | [YouTube link] |
| Installation link | [from the developer console] |
| Try it out | https://carbon-desk.bydhairya.cv (overview, judge guide, architecture, live preview) |

## About the project

Everything below goes into the long description.

---

## Inspiration

A factory ships bolts to a buyer in Europe. The bolts arrive on time. So does a second bill:
forty thousand euro, for carbon.

Since 1 January 2026 the EU charges importers for the carbon inside steel and aluminium goods
(CBAM, the Carbon Border Adjustment Mechanism). If the factory cannot prove its real number, the
EU assumes a high default value and adds a mark-up, the buyer pays more, and the next order goes
to someone who can prove theirs. This reaches factories in every country that sells these goods
to the EU. The same 100 tonnes of bolts, with no proof, carry a carbon bill of about EUR 38,000
from Türkiye, EUR 41,000 from India, EUR 47,000 from China and EUR 64,000 from Indonesia. From
2028 the rule is set to cover 417 more steel and aluminium products.

The hard part is not the formula. In our sample, 98% of a bolt's number was emitted at the mills
that made the steel. So a small exporter has to chase suppliers for a figure and a proof, on
time, and know what each missing answer costs. That is tracked work with owners, due dates and
evidence. That is what Jira is for.

## What it does

Carbon Desk is a Jira app that runs the whole chase.

- **One request, one work item.** A buyer's request becomes a Jira work item, with one task for
  each person or supplier who holds a piece of the data.
- **Suppliers answer on a phone.** Each supplier gets a private link to a short form. No Jira
  account. Their figure and proof file land on their Jira task, where a person accepts or
  returns them.
- **Asked in one press.** The email to the mill opens ready to send, with its link. When the mill
  attaches a PDF, the app finds the figure they typed in it and shows the reviewer the line.
- **Three figures, honestly labelled.** With no data (the EU default), with your data, and if
  supplier figures were verified. The app always says whether a figure is an estimate or can be
  declared today, and shows every part of the sum with its source.
- **What to do next, in euro.** Actions are ranked by euro per tonne and become Jira tasks with
  one press.
- **A data sheet for the buyer.** A PDF and CSV in the field names of the Commission's
  template, with the proof trail, downloaded in one press or attached to the work item.
- **Your own order in one form.** Buyer, product and mills become a request with its Jira tasks.
- **Reminders.** A daily comment on open tasks as the due date comes close.
- **An agent that explains, and never invents.** A Rovo agent answers "what is missing?", "what
  does the EU assume for this code?" and "what if this mill gave us 0.3?" from the same
  calculated figures. The same tools are open to other agents through Atlassian MCP.

In the sample exporter, the buyer pays EUR 40,848 on the EU default. With the factory's own
fuel data the estimate is EUR 29,781. With one mill's scrap-based figure accepted with a
verifier's report it is EUR 14,067. (The factory and supplier figures are illustrative; the EU
values are official.) Carbon Desk shows that gap before the exporter pays a verifier, and files
the supplier evidence the verifier will ask for.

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
  0.002. There are 192 tests, including the screens, which are rendered with the real backend
  calls and clicked through.
- The backend takes its storage and its Jira client as arguments. So the same code runs in
  Forge, in the tests, and in a live preview in the browser on our docs site.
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
- The agent explains figures; it never makes them up.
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

The Carbon Desk agent is useful because it cannot guess. Its instructions make it call a tool
for every figure, and the tools run the same engine as the screens:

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
what a carbon request is missing and what it would cost. The tools stay off until a site
administrator turns them on, each call runs under the asking person's own Jira permissions, and
the only tool that writes asks for a yes first. The address and the steps are on the app's AI
assistant tab and in the judge guide.

### Testing instructions

1. Open the installation link and install the app on a Jira Cloud site where you are a site
   administrator.
2. Open **Apps > Carbon Desk**, fill in the set-up form (country `India`, year `2026`, price
   empty) and press **Save and start**.
3. Press **Load the sample exporter**. The Nordbolt request opens: EUR 40,848 with no data,
   EUR 29,781 with your data.
4. Press **Accept this figure** on Mill A. The estimate falls to EUR 14,067.
5. On Mill B press **Ask the supplier**, **Make a new private link**, **Open the supplier
   form**, and answer as the supplier.
6. Open the **AI assistant** tab and press a question to ask the Rovo agent.

The full five-minute path, with what to expect at each step, is in the judge guide:
https://carbon-desk.bydhairya.cv/guide (also `docs/JUDGE_GUIDE.md`). No Jira site to hand? The live preview
at https://carbon-desk.bydhairya.cv/demo/ runs the same screens on the same sample in a browser.
