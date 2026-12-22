#!/usr/bin/env bash
# Checks the deployed development app on the real platform: storage, Jira calls made as the app,
# the public supplier form and file upload. Called by tools/ci/forge.sh smoke.
# Nothing secret is printed: links and keys stay in variables.
set -uo pipefail
cd "$(dirname "$0")/../../app"

KEY="$(openssl rand -hex 24)"
# Whatever happens below, the key is removed again when this script ends.
# Forge applies a variable change only at the next deploy, so the removal is deployed too.
remove_key() {
  forge variables unset SELFTEST_KEY -e development --non-interactive >/dev/null 2>&1 || true
  forge deploy --non-interactive -e development --approve MAJOR_VERSION_RULE >/dev/null 2>&1 || echo "WARN the removal of the self-test key is not deployed yet"
}
trap remove_key EXIT
echo "== set a fresh self-test key (development only) and deploy"
printf '%s' "$KEY" | forge variables set --encrypt --read-secret-value SELFTEST_KEY -e development --non-interactive >/dev/null 2>&1 \
  || forge variables set --encrypt SELFTEST_KEY "$KEY" -e development --non-interactive >/dev/null 2>&1 \
  || { echo "could not set the variable"; exit 1; }
forge deploy --non-interactive -e development --approve MAJOR_VERSION_RULE 2>&1 | tail -3 || exit 1

SITE="$(forge install list -e development --json --non-interactive 2>/dev/null | grep -Eo '[a-z0-9-]+\.atlassian\.net' | head -1)"
[ -n "$SITE" ] || { echo "no installation found"; exit 1; }
echo "site: $SITE"
SELF_URL="$(forge webtrigger create -f selftest -s "$SITE" -p Jira -e development --non-interactive 2>/dev/null | grep -Eo 'https://[^[:space:]]+' | tail -1)"
[ -n "$SELF_URL" ] || { echo "could not get the self-test link"; exit 1; }

show() { node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let j;try{j=JSON.parse(s)}catch(e){console.log("not JSON:",s.slice(0,300));process.exit(1)}
    let bad=0;for(const c of j.checks||[]){if(!c.ok)bad++;console.log((c.ok?"PASS ":"FAIL ")+c.name+(c.detail&&(!c.ok||process.env.VERBOSE)?"  ["+c.detail+"]":""))}
    process.exit(bad?1:0)})'; }
field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s)[process.argv[1]]||""))}catch(e){}})' "$1"; }

FAILED=0
echo "== step 1: inside Forge (storage, Jira as the app, request, own data)"
START="$(curl -sS -m 150 -H "x-selftest-key: $KEY" "$SELF_URL?step=start")"
echo "$START" | VERBOSE=1 show || FAILED=1
FORM_URL="$(echo "$START" | field formUrl)"
REQUEST_ID="$(echo "$START" | field requestId)"

if [ -n "$FORM_URL" ]; then
  echo "== step 2: the public supplier form, from outside"
  HEAD_FILE="$(mktemp)"; BODY_FILE="$(mktemp)"
  CODE="$(curl -sS -m 60 -o "$BODY_FILE" -D "$HEAD_FILE" -w '%{http_code}' -H "x-selftest-key: $KEY" "$FORM_URL&selftest=1")"
  echo "GET form: HTTP $CODE, $(wc -c < "$BODY_FILE") bytes"
  grep -qi '^content-security-policy:.*default-src' "$HEAD_FILE" && echo "PASS security headers reach the browser" || { echo "FAIL security headers missing"; FAILED=1; }
  grep -q 'Carbon data request' "$BODY_FILE" && echo "PASS form page shown" || { echo "FAIL form page not shown"; FAILED=1; }
  CODE="$(curl -sS -m 60 -o /dev/null -w '%{http_code}' "${FORM_URL%%\?*}?t=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")"
  [ "$CODE" = "404" ] && echo "PASS a wrong link gets 404" || { echo "FAIL wrong link got $CODE"; FAILED=1; }
  CODE="$(curl -sS -m 60 -o /dev/null -w '%{http_code}' "$FORM_URL")"
  [ "$CODE" = "404" ] && echo "PASS the test link does not open real data without the key" || { echo "FAIL test link without key got $CODE"; FAILED=1; }

  # File sizes: find out what the platform really accepts. The last accepted one stays as the answer.
  for BYTES in 2900000 1500000 300000; do
    P="$(mktemp)"; { printf '%%PDF-1.4\n'; head -c "$BYTES" /dev/urandom; printf '\n%%%%EOF\n'; } | base64 -w0 > "$P"
    CODE="$(curl -sS -m 120 -o "$BODY_FILE" -w '%{http_code}' -H "x-selftest-key: $KEY" \
      --data-urlencode "answer=number" --data-urlencode "see=0.25" --data-urlencode "period=2026" \
      --data-urlencode "installation=Self-test plant" --data-urlencode "country=India" --data-urlencode "route=E" \
      --data-urlencode "verified=yes" --data-urlencode "verifierName=Self-test verifier" --data-urlencode "contactName=Self test" --data-urlencode "contact=selftest" \
      --data-urlencode "proofName=report.pdf" --data-urlencode "proofData@$P" "$FORM_URL&selftest=1")"
    if [ "$CODE" = "200" ] && grep -q 'Thank you' "$BODY_FILE"; then
      echo "PASS answer with a $BYTES byte file accepted"; ACCEPTED=1; break
    else
      echo "INFO answer with a $BYTES byte file: HTTP $CODE $(grep -o '<strong>[^<]*</strong><br>[^<]*' "$BODY_FILE" | head -1 | cut -c1-160)"
    fi
  done
  [ "${ACCEPTED:-0}" = "1" ] || { echo "FAIL no file size was accepted"; FAILED=1; }

  echo "== step 3: inside Forge again (answer arrived, proof attached, accept, clean up)"
  curl -sS -m 150 -H "x-selftest-key: $KEY" "$SELF_URL?step=finish&requestId=$REQUEST_ID" | VERBOSE=1 show || FAILED=1
else
  echo "FAIL no supplier link, steps 2 and 3 skipped"; FAILED=1
fi

[ "$FAILED" = "0" ] && echo "SMOKE: ALL PASS" || echo "SMOKE: FAILED"
exit "$FAILED"
