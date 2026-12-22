# Demo video script

> The plan the film was made from. The published film follows its story, with some lines and scenes changed.

The story is global: any factory outside the EU that sells steel or aluminium goods to it. India is
the country in the sample data, not the limit of the product.

It is told by four voices. A buyer and a factory open it with a phone call, a mill does not answer,
and a narrator ties it together. The agent's reply is read on screen, not voiced.

## Rules

- Under five minutes (the contest limit), public on YouTube, in English, with captions.
- The app scenes are recorded in the real app inside Jira, on the sample order, and the agent scene
  is a real Rovo chat answer. The opening call is dramatised and labelled so.
- Never show the self-test's work items (their titles say so). Open only the Nordbolt sample order.
- The buyer does not pay when the bolts arrive. 2026 imports are settled in 2027: certificates go on
  sale on 1 February and the first declaration is due by 30 September.
- Every figure said or shown comes from the app's calculation or from an official source, named
  at the bottom of the frame.
- No third-party logos and no copyrighted music.
- Jira, Rovo, Atlassian MCP and Forge are named for what each one does in the app.

## Voices

| Voice | Who | Used for |
| --- | --- | --- |
| Narrator | A calm guide | The rule, the numbers, the app |
| Buyer | An importer in the EU | Opens and closes the story |
| Factory | The exporter who made the bolts | Pushes back |
| Mill | The factory's steel supplier | One short answer |

All four are synthetic voices. The captions show who is speaking.

## The film at a glance

| # | Time | Scene | On screen |
| --- | --- | --- | --- |
| 1 | 0:00–0:16 | call | A buyer and a factory on the phone; a carbon bill building up |
| 2 | 0:16–0:28 | rule | CBAM: with proof, without proof |
| 3 | 0:28–0:42 | stakes | The same bolts from four countries |
| 4 | 0:42–0:55 | chain | Whose number is it? The mills |
| 5 | 0:55–1:07 | what | Carbon Desk, an app for Jira |
| 6 | shots 1 to 3 | demo 1 | Real Jira: the order as a work item; accept Mill A's figure |
| 7 | shots 4 and 5 | demo 2 | Real Jira: Mill B's task, its private form, the answer on the task |
| 8 | shots 6 to 8 | demo 3 | Real Rovo chat: an answer, a mill added after a yes; the report |
| 9 | after the demo | stack | What it is built on |
| 10 | 9 seconds | trust | Why the number can be checked |
| 11 | 20 seconds | close | The buyer again; 2028; the name |

## Scenes

### 1. call

- **Picture:** Two cards, "EU buyer" and "The factory", joined by a dotted line. Speech appears as
  each one talks. A paper slip fills up: Carbon bill for 2026, PO-4411, EUR 40,848, to settle by 30
  September 2027.
- **Label:** Dramatised call · sample companies
- **Source on screen:** EUR 40,848 is the sample order on the EU default value. Calculated by Carbon Desk.

> **Buyer:** Your bolts arrived on time. Behind them a carbon bill is building up: about forty thousand euro.
> **Factory:** Carbon? That is not my mistake. I only make the bolts.
> **Buyer:** No proof, and Europe assumes a high number. I will have to pay it. So send me your real one.

### 2. rule

- **Picture:** "CBAM". A timeline: 2023 to 2025 importers only report; imports from 2026 have to be paid
  for, by 30 September 2027. Two
  lanes: with proof (the real number), no proof (the default value plus a mark-up).
- **Source on screen:** Regulation (EU) 2023/956; mark-up 10% in 2026, 20% in 2027, 30% from 2028.

> **Narrator:** Since January 2026, the EU charges importers for the carbon inside steel and aluminium.
> Without proof of the real number, it assumes a high one, and adds a penalty.

### 3. stakes

- **Picture:** Four bills, one per country, each counting up: Türkiye EUR 38,222, India EUR 40,848,
  China EUR 46,779, Indonesia EUR 63,577.
- **Source on screen:** European Commission default values and benchmarks; mark-up 10%;
  certificate price EUR 82.32 (Q3 2026). Calculated by Carbon Desk.

> **Narrator:** The same hundred tonnes of bolts, with no proof.
> From Türkiye, thirty-eight thousand euro. From India, forty-one.
> From China, forty-seven. From Indonesia, sixty-four.

### 4. chain

- **Picture:** Mill A and Mill B feed the factory, which sells to the EU buyer. Bars show each
  one's share of the number: 2.82 and 2.11 for the mills, 0.12 for the factory. "98% of the number
  comes from the mills." The factory's questions fly to the mills; one mill answers.
- **Label:** Sample factory

> **Factory:** But most of that carbon comes from the mills that sold me the steel.
> **Narrator:** He is right: ninety-eight percent of it.
> **Mill:** Emissions data? We will get back to you.
> **Narrator:** No owner. No deadline.

### 5. what

- **Picture:** "Chasing is tracked work." Then the Carbon Desk mark, "a Forge app for Jira". A
  buyer request becomes work item CD-101 and four tasks, each with an owner and a due date.
- **Label:** Sample data

> **Narrator:** So we built it where work is tracked. Carbon Desk, an app for Jira.
> One buyer request becomes a work item. Every missing figure becomes a task, with an owner and a due date.

### 6 to 8. demo: the real app inside Jira

Recorded on a real Jira Cloud site with the sample order, using the shot list below. Label on
screen: "Recorded in Jira Cloud, sample data".

> **Narrator, demo 1:** This is the order in Jira. With no proof, the buyer's bill is forty thousand
> eight hundred euro. With the factory's own fuel data, the estimate is under thirty thousand. Mill A
> has sent its figure and a report. A person checks it, and accepts it. The estimate falls to
> fourteen thousand.
>
> **Narrator, demo 2:** Mill B has not answered. It gets a private link to a short form. No Jira
> account. The answer lands on its Jira task. But there is no report yet, so the estimate does not
> move. A promise is not proof.
>
> **Narrator, demo 3:** Ask the Rovo agent what is still missing. Every figure comes from the app's
> calculation. Ask it to add a mill, and it does so only after a yes. Other agents reach the same six
> tools through Atlassian MCP. And the buyer gets a report that says what is still an estimate.

### 9. stack: what it is built on

- **Picture:** Six tiles appear as each is named: Jira, Rovo, Atlassian MCP, Forge storage,
  Scheduled trigger, Web trigger, each with one line on its use and its Forge module. Then: "No
  server of our own. No outside service."

> **Narrator:** All of it is built on Atlassian Forge.
> Jira holds the requests and tasks. Rovo runs the agent. Forge stores the data, sends reminders, and serves the supplier form.
> No server of our own.

### 10. trust

- **Picture:** Four counters: 10,910 EU default values, 121 countries, 570 benchmark codes, more than
  200 automated tests. A green bar: the Commission's worked example, reproduced within 0.002.

> **Narrator:** The default values are the European Commission's own: ten thousand nine hundred of them.
> And our tests reproduce its worked example.

### 11. close

- **Picture:** The buyer's card and the data sheet: Mill A verified, Mill B not yet, status
  estimate. Then "417" and the imports covered today and from 2028. Then the Carbon Desk mark:
  "Know your number. Have the proof." Forge app for Jira · Rovo agent · Atlassian MCP.
- **Source on screen:** 2028 extension: agreed in 2026, awaiting formal adoption; imports
  covered, European Commission estimate.

> **Buyer:** A number, with proof behind it. This, I can work with.
> **Narrator:** From 2028, four hundred and seventeen more steel and aluminium products are set to join.
> Carbon Desk. Know your number, and have the proof, before your buyer has to assume it.

## Shot list for recording in Jira (2:50 in all)

**Before you start**

- Use the installed app: **Apps > Carbon Desk**. In **Settings** press **Remove the sample data**, then load
  it again with **Load the sample exporter** (Home), so Mill A is waiting to be checked. Country `India`,
  year `2026`, certificate price empty: the figures below depend on it.
- Browser at 100% zoom, 1920 x 1080, other tabs and bookmarks hidden, notifications off.
- Record with **Win + Alt + R**. Move the mouse slowly and wait a second after every click. One clip
  per shot is fine. The voice can be added later.
- Only the sample order **Nordbolt GmbH** and its own tasks. No self-test work items, no board or list
  that shows them.

| Shot | Click | Say | Time |
| --- | --- | --- | --- |
| 1 | Open the **Nordbolt GmbH** order. Rest on the three amounts: EUR 40,848, 29,781, 14,067 | "With no proof, the buyer's bill is forty thousand eight hundred euro. With the factory's own data, the estimate is under thirty thousand." | 20 s |
| 2 | Click **Jira work item**. Scroll to the subtasks. Go back to the app | "The order is a Jira work item. Every missing figure is a task under it, with a due date." | 20 s |
| 3 | On **Wire rod from Mill A** point at the line found in their PDF. Press **Accept this figure**. Scroll up to the new amount | "Mill A sent a figure and a report. The app finds the figure in the PDF. A person accepts it, and the estimate falls to fourteen thousand." | 25 s |
| 4 | On **Wire rod from Mill B** press **Ask the supplier**, **Make a new private link**, **Open the supplier form**. Answer `0.3`, not verified, and send | "Mill B has not answered. It gets a private link to a short form. No Jira account." | 30 s |
| 5 | Back on the order press **Refresh**. Show Mill B waiting and the same estimate. Open its Jira task and show the answer as a comment | "The answer lands on its Jira task. But there is no report yet, so the estimate does not move. A promise is not proof." | 20 s |
| 6 | In **Ask AI** type `What is missing for Nordbolt, and what is it worth in euro?` and press **Ask**. Wait for the whole answer | "Ask the Rovo agent what is still missing. Every figure comes from the app's calculation." | 25 s |
| 7 | In the same chat type `Add a mill: Shree Steel, India`. When it asks, type `yes`. Open **Suppliers** and show it | "Ask it to add a mill, and it does so only after a yes." | 20 s |
| 8 | Open the order, press **Download report (PDF)**, open the file and rest on its first line | "And the buyer gets a report that says what is still an estimate." | 10 s |

If the agent's wording differs, keep the real answer. Never retype or redraw it.

## What changed from the first cut

- A story with people in it: the buyer's bill, the factory's protest, the mill that does not
  answer, and the buyer's last line.
- The Atlassian services are named and shown, each with what the app uses it for.
- The app scenes are recorded inside Jira, with a real Rovo answer, instead of screens shown outside
  Jira and a drawn chat panel.
- The payment date is right: the bill for 2026 is settled in 2027.
- The same facts and figures as before; nothing was added that the app does not do.

## Before publishing

1. Watch it once with the sound off: every scene must be clear from the captions.
2. Check the three figures against the app: EUR 40,848, EUR 29,781, EUR 14,067.
3. Upload as Public, with the 1280x720 thumbnail and the captions file.
