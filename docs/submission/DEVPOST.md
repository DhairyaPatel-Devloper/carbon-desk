# Devpost submission text

**Name:** Carbon Desk for Jira

**Tagline:** Know what your product's carbon number is worth to your EU buyer, and have the proof ready.

**Category:** Apps for Specialized Industries (manufacturing)

**Bonus prizes:** Best Agents (Rovo agent, actions, skill) and Best app with Atlassian MCP (`rovo:mcp`)

## Inspiration

Since 1 January 2026 the EU charges importers for the carbon in steel and aluminium goods. If a
factory cannot prove its real number, the EU assumes a high default value plus a mark-up, the
buyer pays more, and small orders go elsewhere. Rajkot, where this project comes from, is one
of the clusters of small metal factories named in research on the rule. From 2028 the rule
covers 417 more steel and aluminium products.

The hard part is not the formula. Most of a bolt's carbon number belongs to the mill that made
the steel. So a small exporter has to chase suppliers for a figure and a proof, on time, and
know what each missing answer costs. That is tracked work with owners, due dates and evidence,
which is what Jira is for.

## What it does

- Turns a buyer's request into one Jira work item and one task for each person or supplier who
  holds a piece of the data.
- Gives each supplier a private link to a form that works on a phone, in English, Hindi and
  Gujarati. Their figure and proof file land on the Jira task.
- Calculates the number with the EU method from the European Commission's own default values
  and benchmarks, and shows three figures: with no data (the EU default), with your data, and
  if supplier figures were verified. It always says whether a figure is an estimate or can be
  declared today.
- Ranks what to do next by euro per tonne, and turns an action into a Jira task.
- Attaches a data sheet for the buyer (PDF and CSV) in the field names of the Commission's
  template, with the proof trail.
- Reminds people on the Jira tasks as the due date comes close.
- A Rovo agent and an MCP server answer "what is missing?", "what does the EU assume for this
  code?" and "what if this supplier gave us 0.3?" from the same calculated figures.

Example with the EU's values: 100 tonnes of bolts from India cost the buyer EUR 40,848 with the
default value. With the factory's own fuel data it would be EUR 29,781. With one supplier's
scrap-based figure accepted with a verifier's report it would be EUR 14,067, once the factory's
own data is verified. (The factory and supplier figures are illustrative; the EU values are
official.) Carbon Desk shows that gap before the exporter pays a verifier, and files the
supplier evidence the verifier will ask for.

## How we built it

- **Forge UI Kit** for the Jira page and the work item panel; **Jira REST API** for work items,
  comments, attachments, status moves and permissions; **Forge storage**; a **web trigger** for
  the supplier form; a **scheduled trigger** for reminders; **Rovo agent, actions and skill**;
  **`rovo:mcp`** for the tools.
- The calculation engine is plain JavaScript with no Forge code. Scripts import 10,910 default
  values (121 countries and the table for other countries) and 570 benchmark codes from the
  Commission's workbooks.
- The tests reproduce the Commission's worked example for a screws and nuts factory within
  0.002. 161 tests in all, including the screens, which are rendered in the tests with
  the real backend calls and clicked through.
- A pipeline deploys through GitHub Actions and runs a smoke check inside Forge on a real Jira
  site: storage, Jira calls, the public form from outside with a file upload.
- Before submission a security review and a quality review were run against the code. Every
  finding was fixed and has a regression test (`docs/REVIEW.md`).
- No outside service and no AI model call of its own.

## Challenges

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
- **Building without seeing the screen first.** The screens were developed against a test
  harness that renders UI Kit in Node with the real backend calls.

## What we are proud of

- The number can be checked: every figure has a source, the sum is shown line by line, and an
  independent review matched all 10,910 default values against the Commission's workbook.
- Suppliers of small exporters can answer in their own language on a phone.
- The agent explains figures; it never makes them up.

## What we learned

The formula is the small part. The product is the chase: who owes which figure, by when, with
what proof, and what it costs if they do not answer.

## What is next

- Aluminium and steel routes with electricity (indirect emissions), then cement and fertiliser.
- Supplier answers reused across requests and years.
- The Commission's operator template filled in as a spreadsheet, not only the summary sheet.
- A pilot with exporters in Rajkot.

## How it meets the technology requirement

Carbon Desk is a Forge app for Jira. It uses UI Kit modules (`jira:globalPage`,
`jira:issuePanel`), the Jira REST API, Forge storage, a web trigger and a scheduled trigger. It
defines a Rovo agent with five actions and a skill (`rovo:agent`, `action`, `rovo:skill`) and
exposes the same five tools through the Atlassian MCP server (`rovo:mcp`).

## Testing instructions

See `docs/JUDGE_GUIDE.md` in the repository: install, set up, load the sample exporter, and
follow the five-minute walk-through.
