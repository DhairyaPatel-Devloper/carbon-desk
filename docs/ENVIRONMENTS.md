# Environments and deploys

The app is deployed by the **Forge** workflow (`.github/workflows/forge.yml`). Nobody needs a
laptop with the Forge CLI, and the Atlassian token never leaves GitHub's secret store.

## Secrets (repo Settings > Secrets and variables > Actions)

| Name | Value |
| --- | --- |
| `FORGE_EMAIL` | The Atlassian account email of the app owner |
| `FORGE_API_TOKEN` | An API token from id.atlassian.com/manage-profile/security/api-tokens |

## What runs when

| Trigger | What happens |
| --- | --- |
| Push to `main` that touches `app/` | tests, `forge lint`, `forge deploy -e development`, upgrade the demo-site install |
| Comment `/forge whoami` on the CI log issue | shows which Atlassian account the secrets belong to |
| Comment `/forge register` | one time: creates the app under that account and prints the new app id |
| Comment `/forge site` | provisions (or shows) the Forge demo site, which includes Rovo |
| Comment `/forge install` | installs the app on the demo site for Jira |
| Comment `/forge logs` | prints the last 30 minutes of app logs |
| Comment `/forge deploy production` | deploys the production environment |

Only comments from the repository owner on the CI log issue are accepted. Each run posts its
result back to that issue with the secrets and any email address scrubbed.

## Sites

| Environment | Site | Notes |
| --- | --- | --- |
| development | (filled in after `/forge site`) | Forge demo site: Jira, Confluence, JSM and Rovo |
| production | same site, production install | What judges install through the sharing link |

## Registration record

- App name: Carbon Desk
- App id: `ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c`
- Registered on 21 Dec 2026 through `/forge register`, under Dhairya's Atlassian account
- Developer space: "Carbon Desk" (created by the same run; Dhairya is its admin and billing admin)
- Environments created by Forge: development, staging, production

The app uses no paid Forge features (no Forge LLM calls), so the developer space has nothing to bill.
