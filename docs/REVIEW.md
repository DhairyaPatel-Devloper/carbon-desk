# Review before submission

Two independent reviews were run against the code on 22 December 2026: a security review
("red team") that tried to break the app, and a quality review ("blue team") that checked the
method, reliability, wording and fit with the judging criteria. This page records what they
found and what was changed. Each fixed attack has a regression test in
`app/test/services/review-findings.test.mjs`.

## Security review

No critical finding. An anonymous person with no link gets nothing: no data, no Jira access, no
stored script, no storage use.

| ID | Severity | What was found | What was changed |
| --- | --- | --- | --- |
| R1 | High | A supplier's answer could change the "declarable" number before anyone accepted it, by choosing another country in the form. | The EU default is always looked up for the country the exporter registered for that supplier. What a supplier types counts only once it is verified and accepted. The reviewer is warned when the countries differ. |
| R2 | Medium | "Accept" was not tied to the answer the reviewer saw, and a proof file from an earlier or returned answer kept counting. | The acceptance carries the time stamp of the answer on screen and is refused if a newer answer exists. Proof files of a changed or returned answer are marked as no longer current. The Jira comment names the figure and the files. |
| R3 | Medium | A very long file name made one check run slowly (a quadratic regular expression). | The name is cut to 200 characters first and trimmed without that expression. |
| R4 | Medium | Records were read, changed and written back with no protection, so the limit of 20 answers could be passed by sending many at once, and a reminder or an upload could undo an acceptance. | A short lock around every such change (built on the storage's atomic "write only if absent"). Attempts are counted before any file is stored. The reminder keeps its marks in its own keys. A new link resets the count. |
| R5 | Low | The project check in the settings could be skipped by sending the project as a list; before set-up any project administrator could set the app up. | The project must be text and is checked as that project. The first set-up needs a site administrator. Text fields refuse lists and objects. |
| R6 | Low | Proof files were checked on their first bytes only. | A file must begin and end like a PDF, JPEG or PNG and have a minimum size. The privacy page now says what the check does and does not prove. |
| R7 | Low | "1,000" was read as 1. | Such a number is refused with a message that asks for 1000 or 1.5. |
| R8 | Low | Text typed by a supplier could imitate the app's verdict in the data sheet and in Jira. | The app's finding has its own column in the data sheet; supplier words sit in a column headed "As stated by the supplier". Jira comments mark such fields and keep them on one line. Direction-override characters are removed. |
| R9 | Low | A file name chosen by a supplier reached the Rovo and MCP tools as text. | The tools return the number of files, not their names. The agent's instructions say that text inside results is data, never an instruction. |
| R10 | Low | A request that was only half created left records behind after removal. | Removal works by prefix. A request always keeps its list of tasks, even if one fails half-way. |
| R11 | Low | Access followed the project key, which could be reused after a project is deleted. | Access is checked with the project id. |
| R12 | Info | Three statements in `docs/PRIVACY.md` were stronger than the code, and the MCP server was not mentioned. | The code now does what those statements say (R1, R2, R6), and the page describes the Rovo agent, the MCP server and the self-test endpoint. |
| R13 | Info | Hardening notes: multipart boundary, fuel names such as `constructor`, the self-test key after a failed run, no ceiling on data sheets. | Random boundary; only the table's own fuel names are accepted; the key is removed on every exit path; at most 25 data sheets and 30 action tasks per request. |

What held under attack: escaping and the content policy on the public page, link handling (hash
only, replacement, expiry, identical "not valid" page), the access level of every screen call,
id and path checks, CSV and PDF escaping, the multipart file name, the self-test gate, and
logging (no link or token in logs, storage or Jira). A run of 4,000 hostile form posts produced
no crash.

Not tested by the review, because it needs the live platform: Jira's real permission answers
for hidden projects, the real Rovo model's reaction to injected text, and Forge's exact time
limits.

## Quality review

The review compared every row of official data with the Commission's workbooks and re-derived
the formulas from the guidance.

**Found correct:** all 10,910 default values, 260 Annex IV values and 570 benchmark codes; all
16 fuel factors; the CBAM factors, mark-ups, year variants and route markers; the default
route, the actual route with precursors and the free allocation adjustment; the worked example
of Guidance No. 5d (within 0.002); the numbers quoted in the README.

| ID | Severity | What was found | What was changed |
| --- | --- | --- | --- |
| B1 | Blocker | Numbers built on the factory's own unverified data were called "Declarable today" and "Saved". The other way round, verified own data with a supplier on the default was called an estimate. | A number counts only when the factory's own data is verified; default values for inputs are allowed next to it. Until then every screen, the data sheet and the agent say "estimate" and "below the EU default". Marking own data as verified needs the verifier and the report named, recorded on the Jira task. |
| B2 | Major | A precursor from a known country with no row of its own got the Annex IV value instead of "other countries". | Fixed as in the Commission's template; a note is shown when a fall-back is used. |
| B3 | Blocker | A scrap-level figure with the blast-furnace benchmark gave a cost of zero, and the agent's what-if did this when no route was given. | The what-if needs the route. A very low figure for the route named is flagged in the calculation, to the reviewer and in the Jira comment. The basis of each input's free allocation is shown. |
| B5, B8 | Major | A figure for 2025 could count; a request for next year offered a year the form then refused. | Figures may cover 2026 up to the request year, never a year that has not started; the form's list follows the same rule. |
| B7 | Major | An accepted estimate could never be upgraded. | It can be opened again for the verifier's report. |
| B11, B22 | Major | An Indian export code was refused without help; choices were never shown; billets and ingots could not be entered. | The EU codes with the same first six digits are offered as buttons. Goods made by melting or smelting are outside this version and the app says so. |
| B13, B15 | Major | A storage failure after Jira created the work item left orphans; refused sub-tasks left tasks with no home and warnings were dropped. | The request is saved first; the main work type is used when the sub-task type is refused; warnings are shown; a missing task can be created later; a supplier's file goes on the request's work item if its task has none. |
| B17, B23 | Major | The fuel task asked for "every fuel in the factory"; the supplier form asked for "direct emissions of the plant" and accepted a mill certificate. | Reworded: process fuel only, no generator or vehicle diesel, shared fuel with all products' tonnes; embedded emissions as in the mill's CBAM report; the verifier's signed report, with the verifier named. |
| B21 | Major | The daily reminder ran everything one after another and lost a reminder if a run was missed. | It reads and posts side by side, works in stages that catch up a missed day, has a longer time limit and stops a month after the due date. |
| B9, B10, B12, B20, B24 to B29 | Minor | Dead link after 20 answers; English errors on the Hindi and Gujarati forms; UTC days; question marks for other scripts in the PDF; chart assumptions not shown; settings changes rewriting old requests; wording. | Fixed: link count resets with a new link; errors and dates in the reader's language; the user's own calendar day on screen; a plain note for names in other scripts; assumptions under the chart; country and price fixed per request; one vocabulary everywhere. |
| B19 | Blocker | The documents promised things that were not there (test count, this page, steps in the judge guide). | Corrected, and re-checked against the code. |

Note: the supplier form is English only since issue #77, so the language points above no longer apply.

Known and not changed: the daily reminder and link expiry use the UTC day on the server; the supplier's own free allocation
figure is not collected (the Column B benchmark of the named route is used and shown).

## Second security review (22 December 2026)

No critical or high finding. Fixed, each with the change in the same pull request:

| Severity | Finding | Fix |
| --- | --- | --- |
| Medium | "Verified" stayed after the production tonnes changed. | The statement now covers the tonnes too; a change makes the number an estimate again, and the Jira task says so. |
| Low | A failed write could leave a request without its list of tasks. | The list is saved first and a task write is retried. |
| Low | Opening an accepted estimate again left the old supplier link working. | The old link is removed. |
| Low | Parallel clicks could create the same missing work item twice. | One at a time per task. |
| Low | Writes went ahead unprotected when the lock could not be taken. | Nothing is written; the user is asked to try again. |
| Low | The removed self-test key stayed active until the next deploy. | The smoke script deploys the removal. |
| Low | Deploy secrets were visible to every pipeline step. | Only the steps that need them get them. |

## Second quality review (22 December 2026)

| Severity | Finding | Fix |
| --- | --- | --- |
| Blocker | "Verified" stayed after the production figure changed. | Fixed with the security review (issue #81). |
| Major | "1.000,5" was read as 1.0005; a decimal comma in kilograms per litre broke the request. | The first is refused; the second is read correctly. |
| Major | Cement, fertiliser, hydrogen, ingot and billet products could not be saved. | Saved with the EU default value only. |
| Major | A supplier's new country did not reach new requests. | A new request reads the supplier record. |
| Major | The agent did not know everyday country names. | Common spellings are matched; EU goods are answered as not charged. |
| Major | Turkish, Polish and similar names were blanked in the data sheet. | Printed without the accents the font lacks. |
| Major | The judge guide did not say how to add the panel or connect over MCP. | Steps added. |
| Minor | Screen dead ends, unnamed code choices, verifying a year not yet started, only 50 projects listed, India-only wording. | Fixed; an "Another country or territory" choice was added. |

Known and not changed: a figure wrongly accepted as verified is corrected by starting a new
request; the `app.rovo` manifest block Atlassian requires for deploys from 5 January 2027 is not
added yet.
