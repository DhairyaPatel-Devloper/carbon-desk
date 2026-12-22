# Carbon Desk for Jira

**A factory sells steel bolts to a buyer in Europe. The bolts arrive on time, and behind them a
second bill is building up, for the CO2 released when the steel was made.** The buyer settles it the
year after. If nobody can prove how much CO2 that was, the EU assumes a high amount and the bill is
far bigger. The proof sits with the mills that made the steel, so
someone has to ask each mill, on time, and keep what they send back.

Carbon Desk is a Jira app that runs that work: it asks the mills, keeps their proof, and shows
the bill getting smaller as proof arrives.

![A mill makes steel, a factory makes bolts from it, a buyer in Europe pays a CO2 bill. EUR 40,848 with no proof, EUR 14,067 when the factory and one mill can prove their figures.](site/assets/diagrams/problem.svg)

**Try it:** [demo in your browser](https://carbon-desk.bydhairya.cv/demo/) (sample data, no Jira needed) ·
[five-minute judge guide](docs/JUDGE_GUIDE.md) · [docs site](https://carbon-desk.bydhairya.cv) · [demo video](https://youtu.be/7ENgXDH4Dpg) (5 minutes)

Built on Atlassian Forge for Codegeist 2026, category **Apps for Specialized Industries** (manufacturing).

## One order, three bills

The sample in the app: 100 tonnes of steel bolts made in India in 2026. The factory buys its steel
from two mills.

| What can be proved | The buyer's CO2 bill |
| --- | --- |
| Nothing. The EU assumes 5.72 tonnes of CO2 per tonne of bolts and adds 10% | **EUR 40,848** |
| The factory's own fuel use. Both mills are still on the EU's assumed value | **EUR 29,781** (estimate) |
| The fuel use, and one mill's figure with a verifier's report | **EUR 14,067** (estimate) |

The last two are estimates until an accredited verifier has also checked the factory's own figures.
Until that day the buyer pays the first row, and the app says so on the screen. What the factory
learns is how much proof is worth, before it pays a verifier.

The EU's values and the price (EUR 82.32 per tonne of CO2, third quarter of 2026) are official. The
factory's and mills' figures are illustrative.

**The official words.** The rule is the Carbon Border Adjustment Mechanism (**CBAM**). It counts for
goods imported since 1 January 2026. Buyers pay for those in 2027: certificates go on sale on 1
February and the first declaration is due by 30 September. The CO2
released in making a product is its **embedded emissions**; this app also calls it the **carbon
number**, in tonnes of CO2 per tonne of product. The high assumed amount is the **EU default value**.

## What the app does

1. **Turns a buyer's question into Jira work.** One work item for the order, and one task for each
   missing figure, with a due date.
2. **Asks the mills.** Each mill gets a private link to a short form that works on a phone. No Jira
   account. The email opens ready to send. Their figure and proof file land on their Jira task.
3. **Helps a person check the proof.** If the mill sends a PDF, the app finds the figure in its text
   and shows the line. A person accepts it or sends it back.
4. **Calculates the bill** with the EU method and the EU's own values, and labels it an estimate or
   declarable today.
5. **Ranks what to do next in euro.** One press makes it a Jira task.
6. **Gives the buyer a report.** A PDF to download, or a PDF and CSV attached to the work item.
7. **Answers questions.** A Rovo agent explains the figures and can add a mill or a task after a yes.

## Screens

These are the app's own screens, mill's form and report on its sample data, captured outside Jira.

**The order.** Three bills at the top, then who still owes which figure. Mill A has answered and
its proof is waiting to be checked.

<img src="docs/images/request.png" alt="The Nordbolt order: EUR 40,848 with no data, EUR 29,781 with your data, EUR 14,067 if supplier figures are verified, and the list of data tasks with Mill A's answer open" width="820">

| The mill's form, on a phone | The report for the buyer |
| --- | --- |
| <img src="docs/images/supplier-form.png" alt="The form a mill fills in on a phone: do you have the figure, and the figure itself" width="330"> | <img src="docs/images/report.png" alt="Page one of the PDF report, marked as an estimate, with the three costs" width="390"> |

<details>
<summary>More screens: home, your own order, the AI assistant</summary>

**Home.** The total across all orders, and what to do next.

<img src="docs/images/home.png" alt="Home: carbon charge on all orders, the Do this next list and two buyer requests" width="760">

**Your own order.** Buyer, product and mills in one form.

<img src="docs/images/own-order.png" alt="The Your own order form, filled in with an example" width="760">

**AI assistant.** Where AI is used, and where it is not.

<img src="docs/images/ai-assistant.png" alt="The AI assistant tab: questions to ask, where AI works and the six things the agent can do" width="760">

</details>

## How it works

**The life of one order**

![Eight steps: buyer asks, create a request, one task per owner, collect the data, check and accept, see the number, act on it, hand over](site/assets/diagrams/request-flow.svg)

**The parts**

![The exporter's team, the mills, the buyer and Rovo or MCP clients reach one Forge app, which uses Jira, Forge storage and a scheduled trigger](site/assets/diagrams/overview.svg)

More: [how a mill answers without a Jira account](site/assets/diagrams/supplier-form.svg),
[how the three figures differ](site/assets/diagrams/three-figures.svg),
[from an issue to the judges' install](site/assets/diagrams/pipeline.svg), and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## How each Atlassian piece is used

| Piece | What it does here | Forge modules |
| --- | --- | --- |
| **Jira** | An order is a work item and each missing figure is a task. Mills' answers arrive as comments and attachments. Jira's permissions decide who sees and changes what | `jira:globalPage`, `jira:issuePanel`, Jira REST API |
| **Rovo** | The Carbon Desk agent. It has six actions and must call one for every figure it gives. An **Ask AI** line is on every page | `rovo:agent`, `action`, `rovo:skill` |
| **Atlassian MCP** | The same six tools for AI assistants outside Jira. Off until a site administrator turns them on | `rovo:mcp` |
| **Forge** | Runs everything: screens, calculation, storage, the mills' public form and the daily reminder | `function`, storage, `webtrigger`, `scheduledTrigger` |

![A person in Rovo chat and an outside MCP client reach the same six tools, which use the same calculation as the screens](site/assets/diagrams/agent-mcp.svg)

Four of the six tools only read: list the orders, explain one, look up the EU's assumed value, try
a "what if". Two write, and only after a clear yes: create a Jira task, add a mill.

There is no server of our own, no outside service and no AI model call in the app's code. The bill
is plain arithmetic, so the same input always gives the same answer.

## Why the figures can be trusted

- **Official data, imported by script.** 10,910 default values (121 countries, and the table for all
  others) and 570 benchmark codes come from the European Commission's workbooks. See
  [docs/SOURCES.md](docs/SOURCES.md).
- **Checked against the Commission's worked example** (Guidance No. 5d, a screws and nuts factory):
  the tests match it within 0.002.
- **More than 200 automated tests.** They include the screens, clicked through with the real backend calls on
  a stand-in for Jira.
- **Checked on the real platform.** A smoke check runs inside Forge on a Jira site: storage, Jira
  calls, the public form with a file upload. The last recorded run is in [docs/SMOKE_LOG.md](docs/SMOKE_LOG.md).
- **Reviewed.** A security review and a quality review were run on the code. The findings and fixes
  are in [docs/REVIEW.md](docs/REVIEW.md).

The formulas are in [docs/METHOD.md](docs/METHOD.md); data handling is in [docs/PRIVACY.md](docs/PRIVACY.md).

## Why it matters

- The charge began on 1 January 2026 and applies to goods from any country outside the EU, the EEA
  and Switzerland. The EU's mark-up on its assumed values grows from 10% in 2026 to 20% in 2027 and
  30% from 2028.
- With no proof, the same 100 tonnes of bolts carry a bill of about EUR 38,000 from Türkiye,
  EUR 41,000 from India, EUR 47,000 from China and EUR 64,000 from Indonesia (EU default values, 2026).
- From 1 January 2028 the rule is set to cover 417 more products made from steel and aluminium
  ([European Commission](https://europa.eu/newsroom/ecpc-failover/pdf/ip-26-2634_en.pdf),
  [Akin Gump](https://www.akingump.com/en/insights/alerts/eu-agrees-to-extend-cbam-to-417-downstream-steel-and-aluminium-products)).
- A steel maker in Gujarat told Down To Earth that some smaller European customers have already
  stopped buying because of the added cost and paperwork
  ([Down To Earth](https://www.downtoearth.org.in/economy/eus-carbon-rules-enter-implementation-phase-putting-indian-msmes-under-pressure)).
- The Observer Research Foundation names Rajkot, Coimbatore and Mandi Gobindgarh as clusters of small
  foundries exposed to the rule
  ([ORF](https://www.orfonline.org/expert-speak/the-cbam-challenge-for-india-s-steel-msmes)).

## Limits

- Carbon Desk prepares figures. It does not replace an accredited verifier and files nothing with the EU.
- Real figures are calculated for iron, steel and aluminium goods made from bought metal, such as
  bolts, wire and tubes. For making the metal itself, and for cement, fertilisers and hydrogen, the
  app shows the EU default value only.
- "Verified" is a recorded statement: who said it, which verifier, which report. The app does not
  check the report itself. The PDF look-up is a text search; it cannot read a photo or a scan.
- Biomass, process emissions without fuel, and carbon prices already paid in the country of origin
  are not calculated.
- The screens and the mills' form are in English.
- The mills' form is a public Forge page, so the app cannot carry the "Runs on Atlassian" badge. It
  still uses only Atlassian compute and storage.

## Run it yourself

You need Node.js 22. No Atlassian account is needed for these.

```
cd app
npm ci
npm test          # more than 200 tests
npm run lint
npm run preview   # the screens in a normal browser, on sample data
npm run site      # builds the demo into site/demo
```

Deploys go through GitHub Actions; see [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md). Production is at
version 2.2.0.

## Project structure

| Folder | What is in it |
| --- | --- |
| `app/manifest.yml` | Every Forge module, the agent's instructions and its six actions |
| `app/src/web/` | The screens (React, Forge Custom UI) |
| `app/src/engine/` | The calculation, plain JavaScript with no Forge code |
| `app/src/data/` | Official EU values, generated by `tools/` |
| `app/src/services/` | Orders, suppliers, products, results, report, PDF check, reminders |
| `app/src/supplier-form/` | The mills' public form |
| `app/src/agent/` | The six tools behind the Rovo agent and the MCP server |
| `app/skills/` | The agent's playbook |
| `app/test/` | Tests |
| `docs/` | Judge guide, architecture, method, sources, privacy, reviews |
| `site/` | The docs site and the diagrams |
| `tools/` | Import of the Commission's files, diagrams, deploy pipeline |

## Developer

**Dhairya Patel** · [github.com/DhairyaPatel-Devloper](https://github.com/DhairyaPatel-Devloper)

How changes are made: [CONTRIBUTING.md](CONTRIBUTING.md). Licence: [MIT](LICENSE).
