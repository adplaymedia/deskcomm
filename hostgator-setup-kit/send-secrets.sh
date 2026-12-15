#!/usr/bin/env bash
#
# Runs on the LAPTOP (macOS, Linux, or Git Bash on Windows), not on the VPS.
#
# Asks for the CRM owner password and the Supabase access token without showing
# them, checks both BEFORE anything is installed, and sends them straight to the
# VPS over SSH. They never pass through the chat with the coding assistant.
#
# Why the token is checked here: Supabase's "Generate new token" dialog defaults
# to Resource access = "Project", and a token like that cannot create the CRM's
# database project. The installer used to find out 10 seconds in, with a
# misleading "no organization" error. Now the person is told exactly what to
# change in the dialog, and asked again, before the installer ever starts.
#
# USAGE (from the repo folder on the laptop)
#   bash hostgator-setup-kit/send-secrets.sh            # reads .env.deskcomm-local
#   bash hostgator-setup-kit/send-secrets.sh root@1.2.3.4 [path/to/ssh_key]
#
# What it leaves on the VPS:
#   /root/deskcomm/.env   OWNER_PASSWORD=… (the file the installer reads)
#   /root/.sb-token       the token (chmod 600); the installer deletes it on first read
#   /root/.sb-org         the Supabase organization id (not secret)
#
# It needs only bash, curl and ssh. It must run in a real terminal: the chat box
# of a coding assistant cannot type into a hidden prompt.

set -uo pipefail

API="https://api.supabase.com/v1"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

red() { printf '\033[31m%s\033[0m\n' "$*"; }
grn() { printf '\033[32m%s\033[0m\n' "$*"; }
ylw() { printf '\033[33m%s\033[0m\n' "$*"; }
dim() { printf '\033[2m%s\033[0m\n' "$*"; }

[ -t 0 ] || { red "Run this in a real terminal window (it needs your keyboard)."; exit 1; }
command -v curl >/dev/null || { red "curl is missing."; exit 1; }

# ── Where the VPS is ────────────────────────────────────────────────────────
TARGET="${1:-}"; KEY="${2:-}"
if [ -z "$TARGET" ] && [ -f "$REPO_DIR/.env.deskcomm-local" ]; then
  VPS_IP="$(sed -n 's/^VPS_IP=//p' "$REPO_DIR/.env.deskcomm-local" | head -1)"
  KEY="$(sed -n 's/^SSH_KEY=//p' "$REPO_DIR/.env.deskcomm-local" | head -1)"
  [ -n "$VPS_IP" ] && TARGET="root@$VPS_IP"
fi
[ -n "$TARGET" ] || { red "Which VPS? Usage: bash hostgator-setup-kit/send-secrets.sh root@<VPS_IP> [ssh_key]"; exit 1; }
KEY="${KEY/#\~/$HOME}"
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=15)
[ -n "$KEY" ] && SSH+=(-i "$KEY")

"${SSH[@]}" "$TARGET" 'test -f /root/deskcomm/.env' 2>/dev/null \
  || { red "Can't reach $TARGET over SSH, or /root/deskcomm/.env is not there yet."; exit 1; }

# ── 1. CRM owner password ───────────────────────────────────────────────────
echo
echo "Step 1 of 2: the password you will use to log in to the CRM"
dim "  At least 8 characters. No spaces, quotes (\" ') or backslashes. Nothing shows while you type."
while :; do
  read -rs -p "  CRM password: " P; echo
  if [ "${#P}" -lt 8 ]; then red "  Too short (${#P} characters). Try again."; continue; fi
  case "$P" in *[[:space:]\"\'\\\`\$]*) red "  No spaces, quotes, backslashes, \` or \$, please. Try again."; continue;; esac
  case "$P" in sbp_*) red "  That looks like the Supabase token. The password comes first; the token is next."; continue;; esac
  read -rs -p "  Type it again: " P2; echo
  [ "$P" = "$P2" ] && break
  red "  The two didn't match. Try again."
done
unset P2
grn "  ✓ password OK"

# ── 2. Supabase access token ────────────────────────────────────────────────
como_criar() {
  ylw "  Make a token the installer can use:"
  dim "    1. Open https://supabase.com/dashboard/account/tokens > Generate new token"
  dim "    2. Name: crm-whatsapp · Expires in: Never"
  dim "    3. Resource access: Organization (NOT 'Project'), then pick your organization"
  dim "    4. Permission preset: Full access > Generate token, and copy it (starts with sbp_)"
}

ORG=""
echo
echo "Step 2 of 2: your Supabase access token"
como_criar
while :; do
  read -rs -p "  Paste the token: " T; echo
  T="$(printf '%s' "$T" | tr -d '[:space:]')"
  case "$T" in sbp_*) ;; *) red "  That doesn't start with sbp_. Copy the token itself and paste it again."; continue;; esac

  # Can it see an organization?
  orgs="$(curl -sS -m 20 "$API/organizations" -H "Authorization: Bearer $T" 2>/dev/null)"
  if grep -qE '"message"[[:space:]]*:[[:space:]]*"(Unauthorized|Invalid access token)' <<<"$orgs"; then
    red "  Supabase doesn't recognise this token (deleted, expired, or not copied fully)."; como_criar; continue
  fi
  n_orgs="$(grep -o '"id"[[:space:]]*:[[:space:]]*"[^"]*"' <<<"$orgs" | wc -l | tr -d ' ')"
  ORG="$(grep -o '"id"[[:space:]]*:[[:space:]]*"[^"]*"' <<<"$orgs" | head -1 | sed 's/.*"\([^"]*\)"$/\1/')"
  if [ -z "$ORG" ]; then
    projs="$(curl -sS -m 20 "$API/projects" -H "Authorization: Bearer $T" 2>/dev/null)"
    ORG="$(grep -o '"organization_id"[[:space:]]*:[[:space:]]*"[^"]*"' <<<"$projs" | sed 's/.*"\([^"]*\)"$/\1/' | sort -u)"
    [ "$(printf '%s\n' "$ORG" | grep -c .)" = 1 ] || ORG=""
  fi
  if [ "${n_orgs:-0}" -gt 1 ]; then
    ylw "  This token reaches ${n_orgs} organizations; the CRM will go in the first one ($ORG)."
    dim "  To choose another, make the token for that one organization only."
  fi
  if [ -z "$ORG" ]; then
    red "  This token can't see your organization."; como_criar; continue
  fi

  # Can it create a project? The body names the organization (an
  # organization-scoped token is only allowed to act inside its organization, so
  # without it Supabase answers a bare 403) but has no name, region or database
  # password, so nothing can be created: a token that may create projects gets a
  # validation error (400/422), one that may not gets 403 with the missing
  # permission named.
  resp="$(curl -sS -m 20 -w '\n%{http_code}' -X POST "$API/projects" \
    -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
    -d "{\"organization_id\":\"$ORG\"}" 2>/dev/null)"
  code="${resp##*$'\n'}"; body="${resp%$'\n'*}"
  if [ "$code" = 401 ] || [ "$code" = 403 ]; then
    falta="$(grep -o '"missing_permissions"[[:space:]]*:[[:space:]]*\[[^]]*\]' <<<"$body" | sed 's/.*\[//; s/\]//; s/"//g')"
    red "  This token can't create projects${falta:+ (missing: $falta)}."
    dim "  Supabase said ($code): $(printf '%s' "$body" | head -c 200)"
    dim "  Most often 'Resource access' was left on 'Project'. It must be 'Organization'."
    como_criar; continue
  fi
  case "$code" in 2*) red "  Unexpected: Supabase accepted the test request ($code). Check your dashboard."; exit 1;; esac
  break
done
grn "  ✓ token OK (organization $ORG)"

# ── 3. Send to the VPS ──────────────────────────────────────────────────────
printf '%s\n' "$P" | "${SSH[@]}" "$TARGET" \
  'IFS= read -r p; cd /root/deskcomm && sed -i "/^OWNER_PASSWORD=/d" .env && printf "OWNER_PASSWORD=%s\n" "$p" >> .env && chmod 600 .env' \
  || { red "Couldn't save the password on the VPS."; exit 1; }
printf '%s' "$T" | "${SSH[@]}" "$TARGET" 'umask 077; cat > /root/.sb-token' \
  || { red "Couldn't save the token on the VPS."; exit 1; }
printf '%s' "$ORG" | "${SSH[@]}" "$TARGET" 'umask 077; cat > /root/.sb-org' || true
unset P T
echo
grn "Sent. Go back to your coding assistant and tell it: sent"
