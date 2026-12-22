# Privacy and data handling

Plain answers to what a customer's administrator, a supplier or a reviewer will ask.

## What the app stores

| Data | Where | Who can see it |
| --- | --- | --- |
| Company settings (name, country, Jira project, year, certificate price) | Forge key-value storage for this app on this Jira site | People who can browse the chosen Jira project |
| Suppliers (name, country, contact person, phone, email) | same | same |
| Products and the metal that goes into them | same | same |
| Requests, fuel and production figures, supplier answers | same | same |
| Proof files sent by suppliers, and the data sheets for buyers | Attachments on the Jira work items | Whoever can see those work items in Jira |
| Comments about progress | Comments on the Jira work items | same |

Nothing is stored outside Atlassian. The app has no server of its own, no database of its own and no analytics.

## What leaves Jira

Only one thing: the page a supplier sees when they open their private link. It shows the name of the company asking, the material and its customs code, the year, the due date and, if they answered before, their own earlier answer. It never shows other suppliers, prices, buyers or any other request.

The app calls no outside service and does not call an AI model itself.

Two Atlassian features can carry the app's figures further, both under the asking person's own Jira permissions:

- **The Rovo agent** (Atlassian's own, inside the site) reads the answers of the app's six tools: request lists, numbers, supplier names and what each supplier reported. File names typed by suppliers are not passed on, only how many files there are.
- **The MCP server** (`rovo:mcp`) offers the same six tools to an outside MCP client. It is off until a site administrator turns the tools on (Atlassian Administration, Connected apps). After that, the answers go to whichever client a user connects. Four of the six tools only read. One creates a Jira task and one adds a supplier, each only after a clear yes.

## The supplier link

- The link holds a random 256-bit token. Only its SHA-256 hash is stored, so a copy of the storage does not reveal working links.
- A link opens one task of one request and nothing else. It stops working after 21 days, when a new link is made for the same task, when the answer is accepted, or when the request is removed.
- A wrong, old or replaced link always gets the same "not valid" page, with no hint about what exists.
- Everything a supplier sends is checked again on the server: numbers must be in range, and the country and production route must be from the official lists.
- A file is accepted only if it begins and ends like a PDF, JPEG or PNG and is under 3 MB. This shows it is a complete file of that kind, not what it says: a person has to read it before accepting.
- The text of a PDF is read inside Forge when it arrives, to tell the reviewer whether the typed figure is in it. One line of it (up to 200 characters) is kept with the task. It is a text search, not AI, and it never changes the answer.
- Emails to suppliers are written in the user's own mail program or webmail. The app sends no email.
- The page allows no outside scripts, images or frames (strict Content-Security-Policy), is never cached and sends no referrer.
- Nothing a supplier types changes the declarable number by itself. A figure counts only when the supplier calls it verified, a proof file for that very answer is attached, and someone on the team accepts it. Until then the EU default applies, for the country the exporter registered for that supplier.
- Accepting applies to the answer the person was looking at. If the supplier sends a new one in the meantime, the acceptance is refused and the new answer is shown. A proof file sent with an earlier or returned answer no longer counts.
- A link takes at most 20 answers, counted before any file is stored, so a flood of answers cannot fill Jira. A new link starts the count again.
- The supplier's name, phone or email and note are written into a comment on the Jira task, marked "as typed by the supplier". They are not shown again to whoever opens the link next (a supplier may pass the link on to their mill).

## Who can do what

The app follows Jira's own permissions in the project chosen in Settings.

| In Jira you can | In Carbon Desk you can |
| --- | --- |
| Browse the project | See requests, numbers, suppliers and products |
| Create work in the project | Start requests, enter data, accept or return supplier answers, edit suppliers and products, attach data sheets |
| Administer the project or the site | Change settings, load or remove the sample, remove requests |
| Administer the site | Do the first set-up (choose the project) |

Screens act as the signed-in user, so Jira also refuses anything that user may not do there. Two things act as the app, because no user is signed in: storing a supplier's answer (comment, proof file, status) and the daily reminder comment.

## Permissions the app asks for

| Scope | Why |
| --- | --- |
| `storage:app` | Keep the data listed above |
| `read:jira-work` | List projects and work types, read a work item's workflow, check the user's permissions |
| `write:jira-work` | Create work items and tasks, add comments, attach files, move a task to in progress or done |
| `read:jira-user` | Show the name of the person who entered or accepted a figure |

## Deleting data

- Removing a request in Carbon Desk deletes it, its tasks and its links from the app's storage. The Jira work items stay as the team's record, with their comments (including what suppliers typed) and proof files, and can be deleted in Jira.
- Uninstalling the app deletes its storage, as Forge does for every app. Jira work items, comments and attachments belong to Jira and stay.

## Two writers at once

Records are changed inside a short lock (read, change, write back), so a supplier's upload, a colleague's acceptance and the daily reminder cannot undo each other.

## The self-test endpoint

The pipeline's smoke check uses a second web trigger. It answers "Not found" unless the app runs in the development environment and the caller sends a one-time key that the pipeline sets and removes. It keeps its data under a separate `selftest:` prefix and never reads the real data.

## Runs on Atlassian

The app uses only Atlassian compute and storage. It still cannot carry the "Runs on Atlassian" badge, because the supplier page is served by a Forge web trigger, and Forge excludes apps with such a page from the badge. This is a deliberate trade-off: suppliers of small exporters do not have Jira accounts.

## Not legal advice

Carbon Desk helps prepare numbers. It does not replace an accredited verifier or the importer's CBAM declarant, and it files nothing with any authority.
