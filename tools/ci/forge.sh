#!/usr/bin/env bash
# Runs one Forge command for the "Forge" workflow.
# Usage: tools/ci/forge.sh <command> [environment]
# Commands: whoami | register | deploy | site | install | logs | smoke
# Needs FORGE_EMAIL and FORGE_API_TOKEN in the environment (GitHub Actions secrets).
set -uo pipefail

CMD="${1:-deploy}"
ENVIRONMENT="${2:-development}"
APP_DIR="$(cd "$(dirname "$0")/../../app" && pwd)"
PLACEHOLDER="00000000-0000-0000-0000-000000000000"
cd "$APP_DIR"

case "$ENVIRONMENT" in
  development|staging|production) ;;
  *) echo "Unknown environment: $ENVIRONMENT"; exit 64 ;;
esac

app_id() { grep -E '^\s+id:\s+ari:cloud:ecosystem::app/' manifest.yml | sed -E 's#.*app/##' | tr -d '[:space:]'; }
registered() { [ "$(app_id)" != "$PLACEHOLDER" ] && [ -n "$(app_id)" ]; }
need_registered() {
  if ! registered; then
    echo "The app is not registered yet (manifest.yml still has the placeholder id)."
    echo "Run '/forge register' first, then put the new id into app/manifest.yml through a pull request."
    exit 3
  fi
}

forge settings set usage-analytics false >/dev/null 2>&1 || true

case "$CMD" in
  whoami)
    forge whoami --non-interactive
    ;;

  register)
    if registered; then
      echo "Already registered: app id $(app_id). Refusing to register a second app."
      exit 0
    fi
    echo "== Developer spaces"
    SPACES_JSON="$(forge developer-spaces list --json --non-interactive 2>/dev/null || echo '[]')"
    echo "$SPACES_JSON" | head -c 2000; echo
    SPACE_ID="$(echo "$SPACES_JSON" | node -e '
      let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
        try{const j=JSON.parse(s);const a=Array.isArray(j)?j:(j.developerSpaces||j.spaces||j.items||[]);
          const f=a[0]||{};process.stdout.write(String(f.id||f.developerSpaceId||""));}catch(e){}});')"
    if [ -z "$SPACE_ID" ]; then
      echo "== No developer space found; creating one"
      CREATED="$(forge developer-spaces create "Carbon Desk" --json --non-interactive 2>&1)"
      echo "$CREATED" | head -c 2000; echo
      SPACE_ID="$(echo "$CREATED" | node -e '
        let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
          const m=s.match(/"(?:id|developerSpaceId)"\s*:\s*"([^"]+)"/);process.stdout.write(m?m[1]:"");});')"
    fi
    echo "== Registering the app (developer space: ${SPACE_ID:-none, using --personal})"
    if [ -n "$SPACE_ID" ]; then
      forge register "Carbon Desk" --accept-terms --developer-space-id "$SPACE_ID" --non-interactive
    else
      forge register "Carbon Desk" --accept-terms --personal --non-interactive
    fi
    STATUS=$?
    echo "== Result"
    echo "NEW_APP_ID=$(app_id)"
    exit $STATUS
    ;;

  deploy)
    need_registered
    # The supplier form is a web trigger that returns a page, so the app cannot carry the
    # "Runs on Atlassian" badge, and adding it counts as a major version. That is a known,
    # accepted trade-off (see docs/ENVIRONMENTS.md), so this one rule is approved here.
    echo "== build the screens"
    npm run build || exit $?
    echo "== forge lint"
    forge lint --non-interactive -e "$ENVIRONMENT" --approve MAJOR_VERSION_RULE || exit $?
    echo "== forge deploy ($ENVIRONMENT)"
    forge deploy --non-interactive -e "$ENVIRONMENT" --approve MAJOR_VERSION_RULE || exit $?
    echo "== upgrade the installation on the demo site (ignored if not installed yet)"
    forge install --upgrade --demo-site --product jira -e "$ENVIRONMENT" --confirm-scopes --non-interactive \
      || echo "(no installation to upgrade yet; run '/forge install')"
    ;;

  site)
    echo "== forge site provision"
    forge site provision --non-interactive
    ;;

  install)
    need_registered
    echo "== forge install on the demo site ($ENVIRONMENT)"
    forge install --demo-site --product jira -e "$ENVIRONMENT" --confirm-scopes --non-interactive \
      || forge install --upgrade --demo-site --product jira -e "$ENVIRONMENT" --confirm-scopes --non-interactive
    ;;

  logs)
    need_registered
    forge logs -e "$ENVIRONMENT" --since 30m --limit 120 --non-interactive
    ;;

  smoke)
    need_registered
    exec "$APP_DIR/../tools/ci/smoke.sh"
    ;;

  *)
    echo "Unknown command: $CMD"
    echo "Use one of: whoami, register, deploy, site, install, logs, smoke"
    exit 64
    ;;
esac
