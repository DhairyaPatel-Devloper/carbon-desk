# Demo video storyboard (2:58)

The story is global: any factory outside the EU that sells steel or aluminium goods to it. India is
the country in the sample data, not the limit of the product.

## Rules

- Under three minutes, public on YouTube, in English.
- Show only real footage of the app on a Jira site. Cards and the email are labelled illustrations.
- No third-party logos and no copyrighted music.
- Say what it is in the first 45 seconds, show it working, say what is still an estimate.

## Before recording

1. Open Carbon Desk. Set-up: company `Harbor Fasteners`, country `India`, year `2026`, price empty.
2. Press **Load the sample exporter**. Do not accept Mill A's figure yet.
3. Open Rovo chat once and check that the Carbon Desk agent answers. If it does not, cut scene 9.
4. Record at 1920x1080, browser zoom 110%. Hide bookmarks, other tabs, email addresses and account menus.
5. Record the screen first, without speaking. Then record the voice, slowly, scene by scene.

## The film at a glance

| # | Time | Scene | On screen |
|---|---|---|---|
| 1 | 0:00–0:12 | hook | A buyer's email |
| 2 | 0:12–0:28 | problem | The EU charges for carbon |
| 3 | 0:28–0:45 | stakes | Same bolts, four countries |
| 4 | 0:45–0:56 | what | Carbon Desk, inside Jira |
| 5 | 0:56–1:12 | work | One request becomes tasks |
| 6 | 1:12–1:34 | proof | Accept a supplier figure |
| 7 | 1:34–2:02 | chase | The next missing answer |
| 8 | 2:02–2:14 | trust | How the number is made |
| 9 | 2:14–2:34 | agent | Rovo agent and MCP |
| 10 | 2:34–2:44 | hand-over | The buyer's data sheet |
| 11 | 2:44–2:58 | close | What comes in 2028 |

## Scenes

### 1. hook, 0:00–0:12

- **Picture:** An email: "Please send the embedded emissions for PO-4411 by 15 January, or we must use the EU default value."
- **Label:** Illustration

> A factory gets a short email from its buyer in Europe.
> Send us your carbon number. If you cannot, we have to assume a high one.

### 2. problem, 0:12–0:28

- **Picture:** Plain card: "Since 1 January 2026: the EU's Carbon Border Adjustment Mechanism (CBAM)."
- **Source on screen:** European Commission, CBAM definitive regime.

> Since January 2026, the EU charges importers for the carbon inside steel, aluminium and other goods.
> It does not matter where the factory is. No proof means a default value, plus a penalty mark-up.

### 3. stakes, 0:28–0:45

- **Picture:** Card with four lines, appearing one by one: 100 t of threaded bolts (CN 7318 15 88), 2026, EU default value:
  Indonesia EUR 63,577 / China EUR 46,779 / India EUR 40,848 / Türkiye EUR 38,222
- **Source on screen:** European Commission default values and benchmarks; certificate price EUR 82.32 (Q3 2026). Computed by Carbon Desk.

> Take one hundred tonnes of bolts. With no proof, the carbon bill is about thirty-eight thousand euro from Türkiye,
> forty-one thousand from India, forty-seven from China, sixty-four from Indonesia.

### 4. what, 0:45–0:56

- **Picture:** Carbon Desk Overview in Jira.
- **On screen:** Carbon Desk for Jira
- **Label:** Sample data. EU values are official; factory and supplier figures are illustrative.

> Much of that number belongs to the mills that sold the factory its steel.
> Chasing them is real work. So we put it where work is tracked: Jira.

### 5. work, 0:56–1:12

- **Record:** Open the Nordbolt request. Scroll to **Data tasks**, then click one Jira key.

> This is Carbon Desk. One buyer request becomes a work item,
> and every piece of missing data becomes a task, with an owner and a due date.

### 6. proof, 1:12–1:34

- **Record:** Show "With your data (estimate)" EUR 29,781. On Mill A's task press **Accept this figure**. Hold on EUR 14,067.

> Mill A has already answered through a private link, with a report attached.
> Nothing changes until a person checks it. Accept it, and the estimate falls
> from about thirty thousand euro to fourteen thousand.
> It counts once a verifier has checked the factory's own data too. The app says so.

### 7. chase, 1:34–2:02

- **Record:** **What would cut the cost most**: press **Create a Jira task for this** on Mill B (EUR 12,473 at stake).
  Then on Mill B's task press **Make a new private link** and **Open the supplier form** in a narrow window.
  Enter `0.3`, scrap route, a plant name, country, "No" for verified, a name and a phone number. Send.
  Return to the app and press **Refresh**.

> Carbon Desk ranks what to do next by money. Mill B has not answered:
> twelve thousand euro at stake. One click makes it a task.
> The mill opens a private link on a phone. No Jira account.
> Its figure is not verified, so it does not lower the estimate. Carbon Desk never counts a promise as proof.

### 8. trust, 2:02–2:14

- **Record:** Scroll **How the number is made**, then the **Method** tab with its sources.

> Every step of the sum is visible, using the European Commission's own values.
> Our tests reproduce the Commission's worked example.

### 9. agent, 2:14–2:34

- **Record:** Rovo chat, Carbon Desk agent. Ask "What is missing for Nordbolt?" then
  "What does the EU assume for CN 7318 15 88 from China?"

> Ask the Rovo agent what is missing, or what the EU would assume for another country.
> It answers from the same calculated figures, and the same tools are open to other agents through Atlassian MCP.

### 10. hand-over, 2:34–2:44

- **Record:** Press **Attach the data sheet to the work item**, open the PDF, hold on its first line.

> The buyer gets a data sheet with the proof trail. It says plainly what is still an estimate.

### 11. close, 2:44–2:58

- **Picture:** End card: "From 2028 (agreed, awaiting formal adoption): 417 more steel and aluminium products. Covered imports: EUR 111 billion to EUR 265 billion a year (European Commission estimate)." Then "Carbon Desk for Jira".
- **Source on screen:** Akin Gump, "EU agrees to extend CBAM to 417 downstream steel and aluminium products".

> And it is growing. From 2028, four hundred and seventeen more products are set to join.
> Carbon Desk: know your number, and have the proof, before your buyer has to assume it.

## YouTube

**Title:** Carbon Desk for Jira: the carbon number your EU buyer asks for

**Description:**

```text
Since 2026 the EU charges importers for the carbon in steel and aluminium goods. Carbon Desk is a
Forge app for Jira that turns a buyer's request into tracked tasks, collects suppliers' figures and
proof through private links, and shows the cost with the EU's own default values. A Rovo agent and
MCP tools answer from the same figures. Results are estimates until an accredited verifier has
checked the data. Sample data: factory and supplier figures are illustrative.

0:00 The buyer's email
0:12 What changed in 2026
0:28 The same bolts from four countries
0:45 Carbon Desk in Jira
0:56 One request, clear tasks
1:12 A supplier's proof
1:34 The next missing answer
2:02 How the number is made
2:14 Rovo agent and MCP
2:34 The data sheet
2:44 What comes in 2028

Codegeist 2026, Apps for Specialized Industries.
```
