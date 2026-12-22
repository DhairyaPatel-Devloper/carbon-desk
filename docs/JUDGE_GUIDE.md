# Judge guide: Carbon Desk in five minutes

You need a Jira Cloud site where you are a site administrator, and one Jira project (any kind).

## 1. Install and set up (1 minute)

1. Open the installation link from the Devpost submission and install the app in Jira.
2. In Jira, open **Apps > Carbon Desk**.
3. Fill in the set-up form and press **Save and start**:
   - Company name: anything, for example `Shree Fasteners`
   - Country where the goods are made: `India` (the sample figures below assume it; any country can be chosen)
   - Jira project: any project you can create work in
   - Reporting year: `2026`
   - Certificate price: leave empty (the latest published price, EUR 82.32, is used)

## 2. Load the sample exporter (30 seconds)

Press **Load the sample exporter** on the Home screen.

It creates two suppliers, two products and two buyer requests through the same code a real user
goes through, and creates their work items in your project. Everything carries a "Sample" tag
(and "(sample)" in Jira). The first request opens by itself. Later, **Home** shows the totals
and a **Do this next** list that leads to the same place.

## 3. See the number, then make it fall (1 minute)

You are looking at **Nordbolt GmbH**, 100 t Hex bolts M12.

| What you see | Value |
| --- | --- |
| With no data (EU default) | EUR 40,848 |
| With your data (estimate) | EUR 29,781 |
| If supplier figures are verified | EUR 14,067 |

The yellow box says why it is an estimate: the factory's own fuel figures are not verified, so
the buyer still pays on the default today.

Under **Data tasks**, "Wire rod from Mill A, scrap-based" is **Waiting for your check** and is
already open: the supplier sent 0.25 t CO2e per tonne and a report. (Click the Jira task link in
it to see the supplier's answer as a comment and the proof file as an attachment. The file says
plainly that it is a sample.)

Press **Accept this figure**. The estimate falls to **EUR 14,067**, which is EUR 26,781 below
the EU default. Open **How the number is made** at the bottom to see every part of the sum.

To see a number that counts today: press **View** on "Fuel burned in your factory", tick **An
accredited verifier has checked these figures**, name a verifier and a report, and save. The label changes
to **Declarable today (verified)**, and the Jira task records who made that statement.

## 4. Be the supplier (1 minute)

On "Wire rod from Mill B, blast furnace" press **Ask the supplier**, then **Make a new private
link**, then **Open the supplier form**.

- The form needs no Jira account and works on a phone.
- Answer "Yes, I have the figure", enter `0.3`, choose the scrap route, any plant name, India,
  "No" for verified, your name and a phone number, and send.
- Back in Carbon Desk, press **Refresh** on the request. Mill B's answer is waiting for a
  check, and the app shows what the order would cost **if supplier figures are verified**. It
  does not count it yet: an unverified figure never replaces the EU default.
- Try the blast-furnace route with the same low figure: the reviewer is warned that the figure
  is very low for that route.
- Open the link again after accepting an answer: it is closed. A changed or made-up link
  shows only "This link is not valid any more".

## 5. Act and report (1 minute)

- Under **What would cut the cost most**, press **Create a Jira task for this** on the top
  action. A task appears under the request in Jira, with the euro amount and the proof needed.
- Press **Attach the data sheet to the work item**, then open the work item in Jira. The PDF
  uses the field names of the European Commission's template and states on its first line
  whether it is an estimate.
- Open a sample work item in Jira and press the **Carbon Desk** button under the title (or in Apps) to
  add the panel. It shows where the item stands.
- Narrow the browser window, or open Jira on a phone: every screen reflows to one column.

## 6. Ask the agent (30 seconds)

Open the **AI assistant** tab and press one of the questions: Rovo chat opens on the **Carbon
Desk** agent with the question filled in. (**Ask AI to explain this** on a request does the same
for that request. Or open Rovo chat yourself and choose the Carbon Desk agent.) Try:

- "Which carbon requests are due soon, and what is missing?"
- "Explain the carbon number for Nordbolt."
- "What does the EU assume for CN 7318 15 88 with no data?"
- "What if Mill B gave us 0.3 from a scrap furnace, with a verification report?" (it asks for
  the production route if you leave it out)
- "Create a Jira task for the top action." (It asks for a yes first.)

Every figure in its answers comes from the app's calculation, not from the model.

**MCP:** the same five tools are exposed through the `rovo:mcp` module; the address and these
steps are also on the AI assistant tab. An administrator turns
them on in Atlassian Administration: Apps, Sites, your site, Connected apps, Carbon Desk,
View app details, Tools. Then connect an MCP client (OAuth sign-in), for example:

```
claude mcp add --transport http carbon-desk https://mcp.atlassian.com/forge/ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c
```

If a tool answers that consent is needed, run it once in Rovo chat first.

## 7. Use your own data (1 minute)

On **Home** press **Your own order** (or **Enter your own order** when the app is empty). Type a
buyer, choose what you sell, add your mills and press **Create the order and Jira tasks**. **Fill
in an example** fills the form for you. The mills, the product, the request and the Jira tasks are
made together, and with the two optional factory figures you see your own number at once.

To play the mill, put your own email address on it, open the request, press **Ask the supplier**
and then **Email the form to the mill**. The email opens ready to send with the private link.

## 8. Small things to notice

- **Numbers / Chart** on Home and on a request shows the same figures as bars.
- **Download report (PDF)** on a request gives the buyer's report in one press.
- **Ask AI** is at the top of every page and knows which request you are looking at.
- When a mill attaches a PDF, the app searches its text for the figure they typed and shows the
  line it found. This is a text search, not AI. A photo or a scan cannot be read, and it says so.
- **How it works** lists where every kind of data is stored. All of it stays in Atlassian.

## 9. Clean up

**Settings > Remove the sample data** deletes the sample from the app. The sample work items
stay in Jira and can be deleted there.

## Things worth trying

| Try | What should happen |
| --- | --- |
| Products > Add product, CN `7318 15`, "What does the EU assume?" | It asks for the exact code and offers the choices as buttons |
| The same with `7318 15 00` (a national export code) | It says this is not an EU code and offers the EU codes with the same first six digits |
| A request for 1,000 tonnes typed as `1,000` | Refused: "could mean two things", write 1000 |
| A product whose inputs add up to 0.2 tonnes per tonne | Refused: the mass balance is wrong |
| Supplier form: emissions `99`, or a `.exe` renamed to `.pdf` | Refused with a plain message |
| Open the app as a user who cannot see the project | "You do not have access to the carbon work" |
| Open the app as a user who can only browse the project | Numbers are visible; no buttons that change anything |

## If something goes wrong

- "Jira did not allow this": the signed-in user cannot create work in the chosen project.
- The Rovo agent is not listed: Rovo must be enabled on the site.
- Anything else: the sources, method and limits are on the **How it works** tab and in `docs/`.
