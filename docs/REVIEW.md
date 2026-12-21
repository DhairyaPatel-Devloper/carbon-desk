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
