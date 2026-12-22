# Carbon Desk: product plan

This is the plan written before the build, kept as a record. The app has changed since: see
`ARCHITECTURE.md` for what was built and `JUDGE_GUIDE.md` for the current path through it.

Built for Codegeist 2026, category **Apps for Specialized Industries** (manufacturing).

## The problem

Since 1 January 2026 the EU's Carbon Border Adjustment Mechanism (CBAM) charges EU importers
for the carbon embedded in steel, aluminium, cement, fertiliser and hydrogen they bring in.

The charge depends on one number per product: tonnes of CO2 per tonne of goods.

- If the factory gives a verified number, that number is used.
- If it does not, the EU uses a **default value plus a mark-up** (10% in 2026, 20% in 2027,
  30% from 2028).

The default is high. Example, read from the EU's own tables: for threaded bolts made in India
(CN 7318 15) the default is 5.72 t CO2 per tonne, on the assumption that the steel came from a
blast furnace. A bolt maker that buys wire rod from a scrap-based electric furnace mill can be
far below that, but only if it can collect the numbers and the proof.

Most of the number comes from the **suppliers of the metal**, not from the factory itself. So
the real work is chasing small suppliers for data and proof, by email and spreadsheet, against
a buyer's deadline. Small exporters lose orders over this.

## Who it is for

- **The exporter's quality or export manager** who receives the buyer's request and owns the answer.
- **Their small suppliers**, who have no Jira account and often only a phone.
- **The consultant or ERP partner** who runs this for several exporters.

## What Carbon Desk does

1. **Request.** A buyer's request becomes a Jira work item with a due date.
2. **Tasks.** One task per data owner: own fuel use, own production, and each supplier.
3. **Supplier link.** Each supplier gets a private link to a simple form that works on a phone.
   They give their figure, with the verifier's report if they have one, or say they have no
   figure and name the mill. Proof is attached to their Jira task.
4. **The number.** The app calculates the product's emissions with the EU's published method
   and compares it with what the EU would assume. It shows three figures:
   - with no data (the EU default),
   - what can be declared today (verified data only),
   - what is possible if the suppliers' unverified figures are verified.
5. **Money.** The difference in certificates is turned into euro per tonne and per shipment,
   and projected to 2034 as free allocation is phased out.
6. **Actions.** Steps ranked by tax saved; one click makes a Jira task.
7. **Report.** An export in the fields of the Commission's operator emissions report template.
8. **Rovo agent.** Answers "what is missing?", "what does the EU assume for this product?",
   "what do we save if supplier X sends verified data?", always citing the source.

## What Carbon Desk does not do

- It does **not** replace an accredited verifier. The EU accepts actual values only after
  verification. Every unverified result is labelled an estimate.
- It does **not** file anything with the EU. It prepares and organises the data.
- This version calculates actual numbers for **iron, steel and aluminium goods made from
  bought metal** (direct emissions only, as the rules require for these sectors). For cement
  and fertilisers it shows the default route only.
- It does not invent numbers. A missing supplier figure is shown as missing, with the amount
  at stake.

## The path a judge takes (also the demo video)

1. Open **Apps > Carbon Desk** in Jira.
2. Click **Load sample exporter** (clearly labelled sample data; the calculation is real).
3. Open the sample request: bolts for a German buyer.
4. See the dashboard: which supplier answered, which is late.
5. Open a supplier link in a private window and submit a figure with a file.
6. Back in Jira: the task now holds the file and the number has changed.
7. Open the result: default vs today vs possible, euro saved, chart to 2034.
8. Create a task from the top action.
9. Ask the Rovo agent what is missing.

## How it maps to the judging criteria

| Criterion | How we meet it |
| --- | --- |
| Technological implementation | Real calculation engine tested against the Commission's own worked examples; official data imported with hashes; public supplier form; storage; Rovo agent and MCP tools |
| Design | One clear flow from request to number to action; native Jira components; supplier form for phones; empty, loading and error states |
| Potential impact | A specific audience (exporters of CBAM goods and their suppliers) and a figure in euro on screen, from official values |
| Innovation | Brings suppliers without Jira into a Jira workflow through a link, and turns a compliance task into a saving with ranked actions |
| Presentation | Real app footage; problem first; every figure with its source |

## Bonus prizes we aim for

- **Best Agents (Rovo):** `rovo:agent` with actions that call the tested engine.
- **Best app with Atlassian MCP:** `rovo:mcp` exposing the same actions as tools.
- Teamwork Graph and Marketplace: only if time allows; a working submission comes first.

## Order of work

See the roadmap issue. Phases: setup, engine, app, AI, hardening, submission.
