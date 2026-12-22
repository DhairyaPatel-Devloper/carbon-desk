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
| development | `one-atlas-m3x2c.atlassian.net` | Forge demo site: Jira, Confluence, JSM and Rovo |
| production | same site, production install | What judges install through the sharing link |

## Registration record

- App name: Carbon Desk
- App id: `ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c`
- Registered on 21 Dec 2026 through `/forge register`, under Dhairya's Atlassian account
- Developer space: "Carbon Desk" (created by the same run; Dhairya is its admin and billing admin)
- Environments created by Forge: development, staging, production

The app uses no paid Forge features (no Forge LLM calls), so the developer space has nothing to bill.

## Runs on Atlassian badge

The supplier form is a Forge web trigger that returns a page to a person outside Jira. Forge
calls this a dynamic web trigger, and apps with one cannot carry the "Runs on Atlassian" badge.
The app still uses only Atlassian compute and storage and calls no outside service; the only
data that leaves is what a supplier sees on their own private link. Adding the form counts as a
major version, so the pipeline approves the `MAJOR_VERSION_RULE` check when it deploys.

## Demo site

- Site: `one-atlas-m3x2c.atlassian.net` (Forge demo site, includes Rovo, expires 2027-03-21)
- The development environment is installed there in Jira (shown as "Carbon Desk (DEVELOPMENT)").
  The smoke check uses it and leaves work items named "SELF-TEST (safe to delete)" in the first project.
- The production environment is installed there too, since 22 December 2026 (shown as "Carbon Desk").
  Use this one for the demo video.

## Production

- Version in production: 2.2.0, deployed on 22 December 2026 from commit `7c27af6`.
- `/forge deploy production` deploys the current `main` to production. Deploys to production are
  never automatic.
- `/forge install production` installs or upgrades it on the demo site.
- The installation link for other sites is made by hand in the developer console:
  developer.atlassian.com/console > Carbon Desk > Distribution > Sharing. It needs the
  production deploy above.

## Smoke check

`/forge smoke` (a comment on the CI log issue) sets a one-time key, deploys to development and
runs the self-test inside Forge: storage, Jira calls made as the app, the public supplier form
with a file upload, acceptance and clean-up. It only exists in the development environment and
stores its data under a separate `selftest:` prefix.
