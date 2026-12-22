# Carbon Desk for Jira

Carbon Desk helps a manufacturer answer one question from a European buyer:
**"How much CO2 is in the goods you sell me, and can you prove it?"**

Built on Atlassian Forge for Codegeist 2026, category **Apps for Specialized Industries** (manufacturing).

**Docs site:** https://carbon-desk-8z0.pages.dev . The folder [`site/`](site/) holds an overview, the judge guide, the architecture with
diagrams, the method and a live preview of the real screens on sample data. [`site/README.md`](site/README.md)
says how to host it.

## The problem

Since 1 January 2026 the EU charges importers for the carbon in steel, aluminium, cement,
fertiliser and hydrogen (the Carbon Border Adjustment Mechanism, CBAM). The charge depends on
one number per product: tonnes of CO2 per tonne.

- If the factory gives a verified number, that number is used.
- If it cannot, the EU assumes a high default value plus a mark-up: 10% in 2026, 20% in 2027, 30% from 2028.

Most of that number does not come from the factory itself. It comes from the mills and traders
that sell it metal. So the real work is chasing small suppliers for a figure and a proof, on
time, and knowing what each missing answer costs. Today that happens in spreadsheets, email and
WhatsApp, and small exporters are already losing orders over it (see "Why it matters").

## What Carbon Desk does

1. **A buyer's request becomes Jira work.** One work item for the request, one task for each
   person or supplier who holds a piece of the data, with a due date.
2. **Suppliers answer through a private link.** No Jira account. The form works on a phone, in
   English. They enter their figure and attach the proof; both land on the
   Jira task.
3. **The app calculates the number with the EU method**, from the European Commission's own
   default values and benchmarks, and shows three figures: with no data (the EU default), with
   your data, and if supplier figures were verified. It always says whether a figure is an
   estimate or can be declared today.
4. **It ranks what to do next by euro per tonne**, and turns an action into a Jira task in one click.
5. **It attaches a data sheet for the buyer** (PDF and CSV) to the work item, in the field names
   of the Commission's own template, with the proof trail.
6. **A Rovo agent and an MCP server** answer questions such as "what is missing?" and "what
   would cut the cost most?" from the same calculated figures.

### One example, with the EU's own values

The same 100 tonnes of threaded bolts, with no data, carry about EUR 38,000 of carbon cost from
Türkiye, EUR 41,000 from India, EUR 47,000 from China and EUR 64,000 from Indonesia (EU default
values, 2026). Worked through for India (CN 7318 15 88), 100 tonnes, 2026, certificate price EUR 82.32:

| Case | Carbon cost |
| --- | --- |
| No data: EU default value 5.72 t CO2e/t plus 10% | EUR 40,848 |
| With the factory's own fuel data, both steel suppliers on the default | EUR 29,781 |
| Also with one supplier's scrap-based figure, accepted with a verifier's report | EUR 14,067 |

The buyer pays the first row until the factory's own data has been verified by an accredited
verifier; rows two and three are then what the order costs. Until that day they are estimates,
and the app labels them so. What it gives the exporter is the size of the prize before paying
a verifier, and the supplier evidence the verifier will ask for, collected and filed.

The default value, benchmarks, factors and price are official. The factory and supplier figures
are illustrative inputs from the app's sample exporter.

## Try it

`docs/JUDGE_GUIDE.md` is a five-minute walk-through: install, load the sample exporter, accept a
supplier's figure and watch the number fall, open a supplier link, attach the data sheet, ask
the agent.

## What is real

- **Official data, imported by script.** 10,910 default values (121 countries and the table for
  other countries) and 570 benchmark codes come from the Commission's workbooks (`tools/`,
  `docs/SOURCES.md`). Nothing is typed in by hand. An independent review compared every row
  with the workbooks and found no difference.
- **The engine reproduces the Commission's worked example** (Guidance No. 5d, a screws and nuts
  factory) within 0.002 in its tests (`app/test/engine/golden.test.mjs`).
- **191 automated tests**, including the screens: the real Jira pages are rendered in the
  tests with the real backend calls and clicked through (`app/test/web.test.mjs`).
- **Checked on the real platform.** `/forge smoke` runs inside Forge on a Jira site: storage,
  Jira calls, the public supplier form from outside with a file upload, acceptance, clean-up.
  The last run is in `docs/SMOKE_LOG.md`.
- **Honest by design.** Nothing a supplier types changes the number until it is verified and
  accepted. A number is called declarable only when the factory's own data is verified; until
  then it is labelled an estimate. An amount "at stake" is never shown as a saving.
- **Reviewed.** A security review and a quality review were run against the code before
  submission. What they found and what was changed is in `docs/REVIEW.md`, with a regression
  test for each finding.

## Built with

| Atlassian piece | Used for |
| --- | --- |
| Forge Custom UI (`jira:globalPage`, `jira:issuePanel`) | The Carbon Desk page and the panel on work items, responsive down to phone width |
| Jira REST API | Work items and tasks, comments, attachments, status moves, permissions |
| Forge key-value storage | Settings, suppliers, products, requests |
| Forge web trigger | The supplier's private form |
| Forge scheduled trigger | Daily reminders on open tasks |
| Rovo (`rovo:agent`, `action`, `rovo:skill`) | The Carbon Desk agent and its playbook |
| Atlassian MCP (`rovo:mcp`) | The same five tools for any MCP client |

No outside service, no database of its own, no AI model call of its own.

## Why it matters

- CBAM's payment phase began on 1 January 2026 and already covers goods such as screws and
  bolts. From 1 January 2028 it is set to cover 417 more products made from steel and aluminium
  ([European Commission](https://europa.eu/newsroom/ecpc-failover/pdf/ip-26-2634_en.pdf),
  [Akin Gump](https://www.akingump.com/en/insights/alerts/eu-agrees-to-extend-cbam-to-417-downstream-steel-and-aluminium-products)).
- It applies to producers in any country outside the EU, the EEA and Switzerland. Carbon Desk has
  the Commission's default values for 121 countries, and the row for all others.
- One example: the Observer Research Foundation names Rajkot, Coimbatore and Mandi Gobindgarh as clusters of
  small foundries exposed to the rule
  ([ORF](https://www.orfonline.org/expert-speak/the-cbam-challenge-for-india-s-steel-msmes)).
- A Gujarat steel maker told Down To Earth that some smaller European customers have already
  stopped buying because of the added cost and paperwork
  ([Down To Earth](https://www.downtoearth.org.in/economy/eus-carbon-rules-enter-implementation-phase-putting-indian-msmes-under-pressure)).

## Limits

- Carbon Desk prepares and organises the data. It does not replace an accredited verifier and
  files nothing with the EU. Results are estimates until verified.
- Actual numbers are calculated for iron, steel and aluminium goods made from bought metal,
  such as bolts, wire and tubes (direct emissions, as the rule requires for these goods). For
  the making of steel or aluminium itself, and for cement, fertilisers and hydrogen, it shows
  the default value only.
- The factory's own "verified" status is a recorded statement (who, which verifier, which
  report). Carbon Desk does not check verification reports.
- The screens and the supplier form are in English.
- Biomass, process emissions without fuel and carbon prices already paid in the country of
  origin are not calculated.

## Layout

| Folder | What is in it |
| --- | --- |
| `app/` | The Forge app: manifest, screens, supplier form, functions |
| `app/src/engine/` | The calculation engine (plain JavaScript, no Forge code) |
| `app/src/data/` | Official EU values, generated by the scripts in `tools/` |
| `app/src/services/` | Requests, suppliers, products, results, report, reminders |
| `app/src/supplier-form/` | The public supplier form |
| `app/src/agent/` | The tools behind the Rovo agent and the MCP server |
| `app/skills/` | The agent's playbook (also usable by other agents) |
| `app/test/` | Tests |
| `tools/` | Scripts that import the Commission's files, and the deploy pipeline |
| `docs/` | Plan, method, sources, architecture, privacy, judge guide |

See `CONTRIBUTING.md` for how changes are made. Licence: MIT.
