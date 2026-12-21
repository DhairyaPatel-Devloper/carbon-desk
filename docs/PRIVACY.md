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

The app calls no outside service. It does not use an AI model to read or write anything; the Rovo agent, where installed, is Atlassian's own and works inside the site.

## The supplier link

- The link holds a random 256-bit token. Only its SHA-256 hash is stored, so a copy of the storage does not reveal working links.
- A link opens one task of one request and nothing else. It stops working after 21 days, when a new link is made for the same task, when the answer is accepted, or when the request is removed.
- A wrong, old or replaced link always gets the same "not valid" page, with no hint about what exists.
- Everything a supplier sends is checked again on the server: numbers must be in range, the country and production route must be from the official lists, and a file is accepted only if its bytes are a real PDF, JPEG or PNG under 3 MB.
- The page allows no outside scripts, images or frames (strict Content-Security-Policy), is never cached and sends no referrer.
- A figure a supplier calls "verified" does not count until a proof file is attached and someone on the team accepts it.

## Who can do what

The app follows Jira's own permissions in the project chosen in Settings.

| In Jira you can | In Carbon Desk you can |
| --- | --- |
| Browse the project | See requests, numbers, suppliers and products |
| Create work in the project | Start requests, enter data, accept or return supplier answers, edit suppliers and products, attach data sheets |
| Administer the project or the site | Change settings, load or remove the sample, remove requests |

Screens act as the signed-in user, so Jira also refuses anything that user may not do there. Two things act as the app, because no user is signed in: storing a supplier's answer (comment, proof file, status) and the daily reminder comment.

## Permissions the app asks for

| Scope | Why |
| --- | --- |
| `storage:app` | Keep the data listed above |
| `read:jira-work` | List projects and work types, read a work item's workflow, check the user's permissions |
| `write:jira-work` | Create work items and tasks, add comments, attach files, move a task to in progress or done |
| `read:jira-user` | Show the name of the person who entered or accepted a figure |

## Deleting data

- Removing a request in Carbon Desk deletes it, its tasks and its links from the app's storage. The Jira work items stay as the team's record and can be deleted in Jira.
- Uninstalling the app deletes its storage, as Forge does for every app. Jira work items, comments and attachments belong to Jira and stay.

## Runs on Atlassian

The app uses only Atlassian compute and storage. It still cannot carry the "Runs on Atlassian" badge, because the supplier page is served by a Forge web trigger, and Forge excludes apps with such a page from the badge. This is a deliberate trade-off: suppliers of small exporters do not have Jira accounts.

## Not legal advice

Carbon Desk helps prepare numbers. It does not replace an accredited verifier or the importer's CBAM declarant, and it files nothing with any authority.
