# Judge guide: test Carbon Desk in five minutes

**What you are testing.** A factory sells steel bolts to a buyer in Europe. The buyer will owe the EU
for the CO2 released when the steel was made. With no proof, the EU assumes a high amount and the bill is
big. Carbon Desk collects the proof from the mills and shows the bill fall. You play the factory.

**Short on time, or no Jira site?** The [browser demo](https://carbon-desk.bydhairya.cv/demo/) runs the
same screens and calculation on the same sample. Jira, the mill's form and the Rovo agent need the
installed app.

**You need**

- A Jira Cloud site where you are a site administrator.
- One Jira project of any kind in which you can create work.
- Rovo turned on, for step 6 only. Everything else works without it.

| Step | What you do | Time |
| --- | --- | --- |
| 1 | Install and set up | 1 min |
| 2 | Load the sample | 15 sec |
| 3 | Accept a mill's proof and watch the bill fall | 45 sec |
| 4 | Answer as a mill | 1 min |
| 5 | Make a Jira task and take the report | 1 min |
| 6 | Ask the agent, or use the path without Rovo | 1 min |

After that: [your own order](#7-make-your-own-order), [MCP](#8-connect-another-ai-tool-mcp),
[things to try to break](#10-try-to-break-it) and [troubleshooting](#if-something-goes-wrong).

## 1. Install and set up

1. Open the installation link from the Devpost submission, choose your Jira site and install.
2. In Jira open **Apps > Carbon Desk**. You see "Welcome. Two minutes to set up."
3. Fill in the form and press **Save and start**:

| Field | Enter |
| --- | --- |
| Company name | Anything, for example `Harbor Fasteners` |
| Country where the goods are made | `India` (the figures below assume it; any country works) |
| Jira project for the carbon work | Any project you can create work in |
| Reporting year | `2026` |
| Certificate price | Leave empty. The latest published price, EUR 82.32, is used |

**You should see:** the Home tab with a card "How Carbon Desk works" and three buttons.

## 2. Load the sample

Press **Load the sample exporter**. It takes a few seconds, because it creates real Jira work items.

**You should see:** the order from **Nordbolt GmbH**, 100 t Hex bolts M12, open on the screen. The
sample also adds a second order, two mills and two products. All carry a "Sample" tag, and "(sample)"
in Jira.

If you leave this screen, go to **Home** and press **Check now** under **Do this next** to come back.

## 3. Watch the bill fall

At the top, under **What your buyer pays for the carbon**:

| Label | Value | Meaning |
| --- | --- | --- |
| With no data (EU default) | EUR 40,848 | Nobody proves anything |
| With your data (estimate) | EUR 29,781 | The factory's own fuel use is known |
| If supplier figures are verified | EUR 14,067 | Mill A's figure would count too |

Under **Data tasks**, "Wire rod from Mill A, scrap-based" is already open and marked **Waiting for
your check**. Mill A sent 0.25 t CO2e per tonne and a PDF. The app found that figure in the PDF and
shows the line: "0.25 is in their PDF, page 1".

1. Optional: press the **Jira task** link. The answer is a comment and the PDF is an attachment. The
   PDF says plainly that it is a sample.
2. Press **Accept this figure**.

**You should see:** "With your data (estimate)" falls to **EUR 14,067**, which is EUR 26,781 below the
EU default. The task turns to **Done**, in Jira too. The yellow box still says the buyer pays
EUR 40,848 today, because the factory's own figures are not verified yet.

**Make it count today (optional).** On "Fuel burned in your factory" press **View**. Tick "An accredited
verifier has checked these figures…", type any verifier name and report number, and press **Save
changes**. The label changes to **Declarable today (verified)**. The Jira task records who said so.

**See the sum (optional).** Open **How the number is made** near the bottom. **Chart**, at the top
right of the card, shows the same figures as bars.

## 4. Answer as a mill

1. On "Wire rod from Mill B, blast furnace" press **Ask the supplier**.
2. Press **Make a new private link**, then **Open the supplier form**. It opens in a new tab and needs
   no Jira account. You can also open the link on a phone.
3. Fill in the form and press **Send answer**:

| Question | Answer |
| --- | --- |
| Do you have the emissions figure for this material? | Yes, I have the figure |
| Embedded emissions per tonne of this material | `0.3` |
| How was the metal made? | Carbon steel, scrap / electric arc furnace |
| Which year does the figure cover? | 2026 |
| Name and town of the plant, country | Any name, `India` |
| Has an accredited verifier checked this figure? | No |
| Your name, your phone or email | Anything |

4. Go back to Carbon Desk and press **Refresh** at the top of the order.

**You should see:** Mill B is **Waiting for your check**. The estimate has **not** moved from
EUR 14,067, because Mill B has no verifier's report. A third figure, **If supplier figures are
verified**, shows what its proof would be worth: EUR 2,467.

**The email way (optional).** Before the mill has answered, type your own address under "Email of
Mill B", choose Gmail, Outlook or your mail program under **Open it in**, and press **Email the form to
the mill**. The email opens ready to send with a private link. The app itself sends nothing.

## 5. Make a Jira task and take the report

1. Under **What would cut the cost most**, press **Create a Jira task for this** on any action.
   **You should see** a link to a new Jira task with the euro amount and the proof needed.
2. Press **Download report (PDF)** at the top. **You should see** a PDF for the buyer. A box at the top
   says whether it is an estimate.
3. Press **Attach the data sheet to the work item**, near the bottom. Then press the **Jira work item**
   link under the buyer's name. **You should see** a PDF and a CSV attached in Jira.
4. On that Jira work item, press **Carbon Desk** under the title (or in the Apps menu there).
   **You should see** a panel with where the order stands.

## 6. Ask the agent

Open the **AI assistant** tab and press a question. Rovo chat opens on the Carbon Desk agent with the
question filled in. The **Ask AI** line on every page and **Ask AI to explain this** on an order do the
same.

| Ask | What should come back |
| --- | --- |
| Which carbon requests are due soon, and what is missing? | Both sample orders with due dates and missing data |
| Explain the carbon number for Nordbolt. | EUR 40,848 on the EU default, your current estimate, and what to do first |
| What does the EU assume for CN 7318 15 88 with no data? | 5.72 t CO2e per tonne plus 10%, EUR 408.48 per tonne of bolts from India |
| What if Mill B gave us 0.3 from a scrap furnace, with a verification report? | EUR 2,467 if you accepted Mill A, EUR 18,181 if you did not. Nothing is saved |
| Create a Jira task for the top action. | It asks for a yes. Then it gives the Jira key |
| Add a mill: Test Steel, in Türkiye. | It repeats the details and asks for a yes, and Rovo shows a card where you press **Confirm selected**. Then the mill is on the **Suppliers** tab |

The wording differs each time, because Rovo writes it. The figures come from the app and should match
the screens. The first time, Rovo may ask you to allow an action.

### No Rovo on your site?

The app says so when you press a question, and nothing else is blocked. You can do the same by hand:

| Instead of asking | Do this |
| --- | --- |
| What is due and missing | **Home**, under **Do this next** |
| Explain the number | Open the order, then **How the number is made** |
| What the EU assumes | **Products > Add product**, type `7318 15 88`, press **What does the EU assume?** |
| Create a task | Open the order, then **Create a Jira task for this** |
| Add a mill | **Suppliers > Add supplier**, then **Save supplier** |

## 7. Make your own order

1. On **Home** press **Your own order**. If the app is empty the button is **Enter your own order**.
2. Press **Fill in an example**, or type your own buyer, product, tonnes and up to three mills.
3. To play the mill, put your own email address on it.
4. Press **Create the order and Jira tasks**.

**You should see:** a new order with its Jira tasks. With the example and `India`, the bill is
EUR 24,509 with no data and EUR 17,649 with your data. The example mill, Northgate Steel, is waiting to
be asked: press **Ask the supplier** and answer as in step 4.

Leave the two factory figures empty if you like. The order is still made, and the screen lists what is
missing.

## 8. Connect another AI tool (MCP)

The same six tools are open to AI tools outside Jira.

1. As a site administrator, open Atlassian Administration: Apps, Sites, your site, Connected apps,
   Carbon Desk, View app details, Tools. Turn the tools on.
2. Add this address to your MCP client and sign in with your Atlassian account. It is also on the **AI
   assistant** tab, with a **Copy address** button.

```
https://mcp.atlassian.com/forge/ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c
```

3. Ask one of the questions from step 6. If a tool says consent is needed, run it once in Rovo chat.

## 9. Clean up

**Settings > Remove the sample data** removes the sample from the app. Its Jira work items stay, and you
can delete them in Jira.

## 10. Try to break it

| Try | What should happen |
| --- | --- |
| **Products > Add product**, code `7318 15`, **What does the EU assume?** | It asks for the full code and offers the choices as buttons |
| The same with `7318 15 00`, a national export code | It says this is not an EU code and offers the matching EU codes |
| **Requests > New request** with `1,000` tonnes | Refused: it "could mean two things" |
| A product whose metal adds up to 0.2 tonnes per tonne | Refused: it should be close to 1 |
| The mill's form with `99` as the figure, or a `.exe` renamed to `.pdf` | Refused, with a plain message |
| The mill's form with `0.3` and the blast furnace route | The reviewer is warned that it is very low for that route |
| A changed link, or the old link after making a new one | "This link is not valid any more" |
| The app as a user who cannot see the project | "You do not have access to the carbon work" |
| The app as a user who can only browse the project | Figures are visible; no buttons that change data |
| A narrow window, or Jira on a phone | Every screen becomes one column |

## If something goes wrong

| You see | What to do |
| --- | --- |
| Carbon Desk is not under **Apps** | Reload Jira. Check that the app was installed on this site and for Jira |
| "Carbon Desk is not set up yet" | The first set-up needs a site administrator |
| No **Load the sample exporter** button | It needs an administrator, and **Home** shows it only while there are no orders. If **Settings** has a **Sample data** card, load it there. If not, remove your orders first with **Remove this request** |
| "Jira did not allow this" | You cannot create work in the chosen project. Pick another one in **Settings** |
| Figures differ from this guide | Check **Settings**: country `India`, year `2026`, price empty |
| "Rovo is not available on this site" | Turn Rovo on in Atlassian Administration, or use the path without Rovo in step 6 |
| Mill B's answer does not show | Press **Refresh** at the top of the order |
| "This link is not valid any more" | A newer link replaced it, or it is older than 21 days. Make a new one |
| The email does not open | Allow pop-ups for Jira, or use **Copy message** |

The method, sources and limits are on the **How it works** tab and in [METHOD.md](METHOD.md).
