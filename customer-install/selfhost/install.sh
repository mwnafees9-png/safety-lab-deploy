#!/usr/bin/env bash
# ============================================================================
# Safety Lab Aero — everything on your own server, one script.
#
# Puts the database, the sign-in service, the API, the live-update channel AND the AI
# service on this machine, inside Docker. Nothing here contacts Safety Lab. The only
# outside address the finished install talks to is the AI provider, for drafting only.
#
# Needs: Docker (Docker Desktop on Windows or Mac, Docker Engine on Linux). On Ubuntu 22.04 or later
# the script installs Docker itself if it is missing. Nothing else.
#
# Run it with no arguments and answer the questions:
#   ./install.sh
# Your answers are kept in answers.env next to this script (the AI key is NOT kept there;
# it goes only into stack/ai-proxy.env). Run the script again any time: it reuses the
# answers, updates the stack in place, and never rebuilds a database that already exists.
# ============================================================================
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KIT_DB="$HERE/../db"
STACK="$HERE/stack"
ANSWERS="$HERE/answers.env"
bold(){ printf '\n\033[1m%s\033[0m\n' "$*"; }
die(){ printf '\nSTOP: %s\n' "$*"; exit 1; }
# 22 Oct 2026: the running-install and fresh-code checks (kit_checks.sh says why)
. "$HERE/kit_checks.sh"

# ---------------------------------------------------------------- 0. checks
bold "Checking this machine"
# 5 Oct 2026: on a fresh Ubuntu server or virtual machine the script installs Docker itself, from
# Ubuntu's own packages (docker.io and docker-compose-v2: free, no extra package source, no
# signing key to fetch), so the customer's IT never has to set Docker up. Anywhere else (Windows,
# Mac, another Linux) it says what to install instead.
_ubuntu_ok()( [ "$(uname -s)" = Linux ] && ! grep -qi microsoft /proc/version 2>/dev/null && [ -r /etc/os-release ] && . /etc/os-release && [ "${ID:-}" = ubuntu ] && [ "${VERSION_ID%%.*}" -ge 22 ] 2>/dev/null )
if ! command -v docker >/dev/null 2>&1; then
  if _ubuntu_ok && command -v apt-get >/dev/null 2>&1; then
    bold "Docker is not on this machine yet. Installing it from Ubuntu's own packages (a few minutes)"
    SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
    if [ -n "$SUDO" ]; then echo "   This needs administrator rights once; type your password if asked."; fi
    $SUDO apt-get update -q >/dev/null || die "Could not reach Ubuntu's package servers. Ask IT to allow this machine to reach them, then run this again."
    $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -q docker.io docker-compose-v2 openssl >/dev/null \
      || die "Installing Docker failed. Run this again; if it fails again, send the output above to Safety Lab."
    $SUDO systemctl enable --now docker >/dev/null 2>&1 || $SUDO service docker start >/dev/null 2>&1 || true
    if [ -n "$SUDO" ]; then
      # Let this user run Docker, and carry on in a shell that already has that right (no log out).
      $SUDO usermod -aG docker "$(id -un)"
      echo "   Docker installed. Continuing."
      exec sg docker -c "bash '$HERE/install.sh'"
    fi
    echo "   Docker installed. Continuing."
  else
    die "Docker is not installed. On Windows or Mac install Docker Desktop (docker.com) and open it once; on Linux install Docker Engine and its compose plugin. Then run this again."
  fi
fi
if ! docker info >/dev/null 2>&1; then
  if docker info 2>&1 | grep -qi "permission denied"; then
    die "Docker is here but this user may not use it. Run:  sudo usermod -aG docker $(id -un)   then log out and back in, and run this again."
  fi
  die "Docker is installed but not running. Open Docker Desktop (or on Linux run: sudo systemctl start docker), wait for it to say it is running, then run this again."
fi
docker compose version >/dev/null 2>&1 || die "Docker Compose is missing. Docker Desktop includes it; on Linux install the docker-compose-plugin package."
[ -d "$KIT_DB" ] || die "The database files are missing (expected $KIT_DB). Unzip the whole package, not just this folder."
command -v openssl >/dev/null 2>&1 || die "openssl is missing. On Windows run this script from the Ubuntu terminal; on Linux install the openssl package."
echo "   Docker is running."
# 22 Oct 2026: Safety Lab already installed on this machine from another folder? Stop now, before any
# question, naming that folder (kit_checks.sh).
slab_kit_check_early "$STACK" "$(cd "$HERE/.." && pwd)"

# ---------------------------------------------------------------- 1. answers
if [ -f "$ANSWERS" ]; then
  # shellcheck disable=SC1090
  . "$ANSWERS"
  bold "Using your earlier answers from answers.env (server: $SERVER_NAME)"
else
  bold "A few questions. Type the answer and press Enter after each."
  echo
  echo "1) The name or IP address your users will reach this computer on."
  echo "   Examples: safetylab.yourcompany.local   or   10.20.30.40"
  echo "   An IP address must be fixed (static, or reserved by IT): the license and every user's"
  echo "   setup file are tied to it."
  read -r -p "   Server name or IP address: " SERVER_NAME
  [ -n "$SERVER_NAME" ] || die "The server name or IP address cannot be empty."
  echo
  echo "2) Optional. A certificate for that name from your IT certificate authority (two files)."
  echo "   Most installs just press Enter twice: the script makes its own certificate and the"
  echo "   desktop app trusts it for this server automatically through the setup file."
  read -r -p "   Certificate file (.crt or .pem), full path: " CERT_FILE
  read -r -p "   Private key file (.key or .pem), full path:  " KEY_FILE
  if [ -n "$CERT_FILE" ]; then
    [ -f "$CERT_FILE" ] || die "Certificate file not found: $CERT_FILE"
    [ -f "$KEY_FILE" ]  || die "Private key file not found: $KEY_FILE"
  fi
  echo
  echo "3) Your Anthropic API key, created INSIDE a Workspace at console.anthropic.com."
  echo "   It is not shown while you type. It is stored only in stack/ai-proxy.env on this machine."
  read -r -s -p "   Anthropic API key: " ANTHROPIC_API_KEY; echo
  # 21 Oct 2026: AI can be left for later. Type "later" and the administrator adds the key in the app
  # after signing in (AI Assistant, Settings, Server AI key); the server holds it either way.
  [ -n "$ANTHROPIC_API_KEY" ] || die "The API key cannot be empty. Type later to add it in the app after signing in (AI Assistant, Settings, Server AI key)."
  echo
  echo "4) Optional. The Workspace id for that key (starts with wrkspc_), shown on the workspace page at"
  echo "   console.anthropic.com. Needed only for an organization-level key; press Enter to skip."
  read -r -p "   Workspace id: " ANTHROPIC_WORKSPACE_ID
  printf 'SERVER_NAME=%q\nCERT_FILE=%q\nKEY_FILE=%q\n' "$SERVER_NAME" "${CERT_FILE:-}" "${KEY_FILE:-}" > "$ANSWERS"
  chmod 600 "$ANSWERS"
fi

# Questions 5 and 6 (3 Oct 2026). Asked once; an install made before they existed is asked them on
# its next run. Without a mail server the sign-in service cannot check that a person owns the
# address they type, and the app trusts that address (invitations, the administrator role,
# sign-off records). So: with a mail server every new account confirms its address by email;
# without one, open sign-up is off and accounts are made by the administrator (add-user.sh).
if [ -z "${ADMIN_EMAIL:-}" ]; then
  echo
  echo "5) The administrator's email address (yours, if you run this server). This script creates"
  echo "   that account itself and makes it the administrator, so nobody can claim it first."
  read -r -p "   Administrator email: " ADMIN_EMAIL
  [[ "$ADMIN_EMAIL" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "That is not an email address: $ADMIN_EMAIL"
  echo
  echo "6) Optional. Your company's mail server, so new users can confirm their own email address."
  echo "   Press Enter to skip: then only the administrator creates accounts (./add-user.sh)."
  read -r -p "   Mail server name (e.g. smtp.yourcompany.com): " SMTP_HOST_ANS
  SMTP_PORT_ANS=""; SMTP_USER_ANS=""; SMTP_FROM_ANS=""
  if [ -n "$SMTP_HOST_ANS" ]; then
    read -r -p "   Port [587]: " SMTP_PORT_ANS; SMTP_PORT_ANS="${SMTP_PORT_ANS:-587}"
    read -r -p "   User name for the mail server: " SMTP_USER_ANS
    read -r -s -p "   Password for the mail server (not shown, kept only in stack/.env): " SMTP_PASS_NEW; echo
    case "$SMTP_PASS_NEW" in *"'"*) die "The mail password contains a single quote ('), which this script cannot store safely. Use a different password or app password.";; esac
    read -r -p "   Send emails from (e.g. safetylab@yourcompany.com): " SMTP_FROM_ANS
    [[ "$SMTP_FROM_ANS" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "That is not an email address: $SMTP_FROM_ANS"
  fi
  printf 'ADMIN_EMAIL=%q\nSMTP_HOST_ANS=%q\nSMTP_PORT_ANS=%q\nSMTP_USER_ANS=%q\nSMTP_FROM_ANS=%q\n' \
    "$ADMIN_EMAIL" "$SMTP_HOST_ANS" "$SMTP_PORT_ANS" "$SMTP_USER_ANS" "$SMTP_FROM_ANS" >> "$ANSWERS"
  chmod 600 "$ANSWERS"
fi

# ---------------------------------------------------------------- 1b. name or IP address
# 5 Oct 2026: a customer without an internal DNS name (Radia) addresses the server by IP. Every
# place the server's identity is written (certificate, its name limit, the front-door check,
# the web server's certificate choice) needs to know which of the two it is. IPv4 only: an IPv6
# address needs brackets in every address the app uses, and nobody has asked for it.
SERVER_NAME="$(printf '%s' "$SERVER_NAME" | tr 'A-Z' 'a-z' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
SERVER_KIND=""
if [[ "$SERVER_NAME" =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]]; then
  for o in "${BASH_REMATCH[@]:1}"; do
    [ "$((10#$o))" -le 255 ] && [ "$o" = "$((10#$o))" ] || die "$SERVER_NAME is not a valid IP address (each of the four numbers is 0 to 255, no leading zeros)."
  done
  case "$SERVER_NAME" in
    0.*|127.*|169.254.*|255.*|2[2-3][0-9].*) die "$SERVER_NAME cannot be reached by other computers. Use the address IT gave this machine on your network." ;;
  esac
  SERVER_KIND=ip
elif [[ "$SERVER_NAME" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$ ]] && [ "${#SERVER_NAME}" -le 253 ]; then
  [ "$SERVER_NAME" != localhost ] || die "localhost cannot be reached by other computers. Use this machine's name or IP address on your network."
  SERVER_KIND=dns
else
  die "\"$SERVER_NAME\" is neither a server name (letters, digits, dots, hyphens) nor an IPv4 address."
fi
# What the certificate says the server is, and the one name its root may vouch for.
if [ "$SERVER_KIND" = ip ]; then SAN="IP:$SERVER_NAME"; NAME_LIMIT="IP:$SERVER_NAME/255.255.255.255"
else SAN="DNS:$SERVER_NAME"; NAME_LIMIT="DNS:$SERVER_NAME"; fi

# ---------------------------------------------------------------- 2. stack files
if [ ! -f "$STACK/docker-compose.yml" ]; then
  bold "Copying the stack files into $STACK"
  mkdir -p "$STACK" && cp -r "$HERE/stack-src/." "$STACK/"
fi
cp -r "$HERE/ai-proxy" "$STACK/"
cp "$HERE/docker-compose.safetylab.yml" "$STACK/docker-compose.safetylab.yml"
# 22 Oct 2026: if Safety Lab already runs on this machine, it must be from THIS folder (else stop and
# say which folder to update; nothing running is touched).
slab_kit_check_running "$STACK" "$(cd "$HERE/.." && pwd)"

# ---------------------------------------------------------------- 3. secrets and settings
cd "$STACK"
if [ ! -f .env ]; then
  bold "Generating this installation's secrets (stack/.env, keep it private: it is the keys to your database)"
  cp .env.example .env
  sh utils/generate-keys.sh --update-env >/dev/null
  sh utils/add-new-auth-keys.sh --update-env >/dev/null
fi
setenv(){ if grep -q "^$1=" .env; then sed -i.bak "s|^$1=.*|$1=$2|" .env && rm -f .env.bak; else echo "$1=$2" >> .env; fi; }
setenv SUPABASE_PUBLIC_URL "https://$SERVER_NAME"
setenv API_EXTERNAL_URL   "https://$SERVER_NAME/auth/v1"
setenv SITE_URL           "https://$SERVER_NAME"
setenv PROXY_DOMAIN       "$SERVER_NAME"
# Sign-up (3 Oct 2026, see questions 5 and 6). An address is never trusted unconfirmed.
setenv ENABLE_EMAIL_AUTOCONFIRM false
if [ -n "${SMTP_HOST_ANS:-}" ]; then
  setenv DISABLE_SIGNUP false
  setenv SMTP_HOST "$SMTP_HOST_ANS"
  setenv SMTP_PORT "$SMTP_PORT_ANS"
  setenv SMTP_USER "$SMTP_USER_ANS"
  setenv SMTP_ADMIN_EMAIL "$SMTP_FROM_ANS"
  setenv SMTP_SENDER_NAME "Safety Lab Aero"
  # The password goes in single quotes so Docker reads it literally (a $ in it is not a variable).
  if [ -n "${SMTP_PASS_NEW:-}" ]; then
    grep -v '^SMTP_PASS=' .env > .env.tmp && printf "SMTP_PASS='%s'\n" "$SMTP_PASS_NEW" >> .env.tmp && mv .env.tmp .env
  fi
  SIGNUP_MODE=mail
else
  setenv DISABLE_SIGNUP true
  SIGNUP_MODE=admin
fi
unset SMTP_PASS_NEW
setenv ENABLE_PHONE_SIGNUP false
setenv ENABLE_PHONE_AUTOCONFIRM false
setenv COMPOSE_FILE "docker-compose.yml:docker-compose.caddy.yml:docker-compose.safetylab.yml"
setenv STUDIO_DEFAULT_ORGANIZATION "Safety Lab Aero on-premises"
setenv STUDIO_DEFAULT_PROJECT "Safety Lab Aero"
# 3 Oct 2026 (security review, batch 3): stack/.env holds the database password, the JWT secret
# and the service key. It was left readable by every user of this machine. Owner-only, every run.
chmod 600 .env

# 21 Oct 2026: the administrator's own line (BRIDGE_INTERNAL_HOSTS) survives a rewrite of this file.
KEEP_BIH_LINE=$(grep '^BRIDGE_INTERNAL_HOSTS=' ai-proxy.env 2>/dev/null | tail -1 || true)
if [ ! -f ai-proxy.env ] || [ -n "${ANTHROPIC_API_KEY:-}" ]; then
  bold "Writing the AI service settings (stack/ai-proxy.env, keep it private: it holds your AI key)"
  sed -e "s|__ANTHROPIC_API_KEY__|${ANTHROPIC_API_KEY:-}|" \
      -e "s|__ANTHROPIC_WORKSPACE_ID__|${ANTHROPIC_WORKSPACE_ID:-}|" \
      -e "s|__SERVER__|$SERVER_NAME|" "$HERE/ai-proxy.env.template" > ai-proxy.env
  if [ -n "$KEEP_BIH_LINE" ]; then printf '%s\n' "$KEEP_BIH_LINE" >> ai-proxy.env; fi
  chmod 600 ai-proxy.env
fi
unset ANTHROPIC_API_KEY
# The AI service checks that a license is for THIS server (3 Oct 2026). Its own name is written on
# every run, so an install made before this line, or a changed server name, is brought up to date
# without asking for the AI key again.
if grep -q '^LICENSE_BACKEND_HOST=' ai-proxy.env; then
  sed -i.bak "s|^LICENSE_BACKEND_HOST=.*|LICENSE_BACKEND_HOST=$SERVER_NAME|" ai-proxy.env && rm -f ai-proxy.env.bak
else
  echo "LICENSE_BACKEND_HOST=$SERVER_NAME" >> ai-proxy.env
fi
chmod 600 ai-proxy.env
# Floating seats (6 Oct 2026): the AI service asks this server's own sign-in service who is calling,
# through the internal gateway, with the publishable key (the same one every app carries). Written
# on every run, so an install made before seats existed is brought up to date by running this again.
SEAT_KEY=$(grep '^SUPABASE_PUBLISHABLE_KEY=' .env | cut -d= -f2-)
for kv in "SEAT_AUTH_URL=http://api-gw:8000" "SEAT_AUTH_KEY=$SEAT_KEY"; do
  k="${kv%%=*}"
  if grep -q "^$k=" ai-proxy.env; then grep -v "^$k=" ai-proxy.env > ai-proxy.env.tmp && mv ai-proxy.env.tmp ai-proxy.env; fi
  echo "$kv" >> ai-proxy.env
done
chmod 600 ai-proxy.env
# 28 Nov 2026 (Waqas: "customer servers turn the API on"): the AI service also gets this server's own
# database, through the same internal gateway, with the service key. That is what turns on, for this
# server's web users: the tool connections (each user's saved credentials are read on the server, never
# sent by the browser), the Safety Lab API and MCP server, and the audit ledger of AI calls. The key
# never leaves this machine: it is copied from stack/.env into stack/ai-proxy.env (owner-only), and the
# AI service is not reachable from outside except through Caddy. Written on every run, like the seat
# settings above, so running this again brings an older install up to date.
SVC_KEY=$(grep '^SERVICE_ROLE_KEY=' .env | cut -d= -f2- || true)
if [ -z "$SVC_KEY" ]; then die "stack/.env has no SERVICE_ROLE_KEY. The database stack is not set up the way this script expects. Tell Safety Lab."; fi
for kv in "SUPABASE_URL=http://api-gw:8000" "SUPABASE_SERVICE_ROLE_KEY=$SVC_KEY"; do
  k="${kv%%=*}"
  if grep -q "^$k=" ai-proxy.env; then grep -v "^$k=" ai-proxy.env > ai-proxy.env.tmp && mv ai-proxy.env.tmp ai-proxy.env; fi
  echo "$kv" >> ai-proxy.env
done
unset SVC_KEY
chmod 600 ai-proxy.env
# The server's license lives in stack/license/server.lic (loaded from the maintenance menu, or a
# .lic file Safety Lab sent placed next to this script). The seat records live in ai-proxy-data.
mkdir -p license ai-proxy-data
# 24 Oct 2026: a NEWER license placed next to this script replaces the one the server has (it used to be read
# only when the server had none, so a renewed license could only be loaded in each user's app). "Newer" is the
# license's own issue time (issuedAt, inside the signed payload); the one it replaces is kept beside it, never
# deleted. The signature is checked where it is used (the AI service and every app), not here.
_lic_issued() {
  local p; p=$(tr -d '\r\n' < "$1" | cut -d. -f1 | tr '_-' '/+')
  while [ $(( ${#p} % 4 )) -ne 0 ]; do p="$p="; done
  printf '%s' "$p" | base64 -d 2>/dev/null | tr -d '\n' | sed -n 's/.*"issuedAt"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
}
NEW_LIC=""; NEW_AT=""
for f in "$HERE"/*.lic; do
  [ -s "$f" ] || continue
  at=$(_lic_issued "$f")
  if [ -z "$NEW_LIC" ] || [[ "$at" > "$NEW_AT" ]]; then NEW_LIC="$f"; NEW_AT="$at"; fi
done
if [ -n "$NEW_LIC" ]; then
  if [ ! -s license/server.lic ]; then
    tr -d '\r\n' < "$NEW_LIC" > license/server.lic
    echo "   License: loaded $(basename "$NEW_LIC")${NEW_AT:+ (issued $NEW_AT)}."
  elif ! cmp -s <(tr -d '\r\n' < "$NEW_LIC") <(tr -d '\r\n' < license/server.lic); then
    OLD_AT=$(_lic_issued license/server.lic)
    if [ -z "$OLD_AT" ] || { [ -n "$NEW_AT" ] && [[ "$NEW_AT" > "$OLD_AT" ]]; }; then
      KEEP="license/server.lic.replaced-$(date +%Y%m%d-%H%M%S)"
      cp license/server.lic "$KEEP"
      tr -d '\r\n' < "$NEW_LIC" > license/server.lic
      echo "   License: replaced with $(basename "$NEW_LIC") (issued ${NEW_AT:-unknown}); the previous one is kept as $KEEP."
    else
      echo "   License: kept the server's license (issued $OLD_AT). $(basename "$NEW_LIC") next to this script was issued ${NEW_AT:-at an unknown time}, which is not newer."
    fi
  fi
fi
[ -f license/server.lic ] && chmod 644 license/server.lic

# ---------------------------------------------------------------- 4. https
bold "Setting up https for $SERVER_NAME"
mkdir -p volumes/proxy/certs; chmod 700 volumes/proxy/certs
mkdir -p volumes/proxy/setup   # made here, by this user, before Docker would create it as root
if [ -n "${CERT_FILE:-}" ]; then
  cp "$CERT_FILE" volumes/proxy/certs/server.crt; cp "$KEY_FILE" volumes/proxy/certs/server.key
  SELF_SIGNED=0
else
  # No IT certificate: make our own, once. A root (10 years) and a server certificate for this
  # name signed by it (5 years). Caddy's built-in authority was not used on purpose: it rotates
  # its intermediate weekly and does not present its root, so nothing about it can be pinned.
  # The desktop app trusts this exact root and this exact server certificate for this server
  # name only, through the fingerprints the setup file carries. Users install nothing.
  SELF_SIGNED=1
  C=volumes/proxy/certs
  # 5 Oct 2026: a certificate made for a different name or address (the answer changed, say IT
  # reassigned the IP before go-live) is made again, root and all: the root may vouch only for
  # the identity it was made for. The setup file is rewritten below with the new pin.
  if [ -f "$C/server.leaf.crt" ] && ! openssl x509 -in "$C/server.leaf.crt" -noout -ext subjectAltName 2>/dev/null | grep -qx "[[:space:]]*${SAN/IP:/IP Address:}"; then
    echo "   The certificate here is for a different server name or address; making a new one for $SERVER_NAME."
    rm -f "$C/root.crt" "$C/root.key" "$C/root.srl" "$C/server.crt" "$C/server.key" "$C/server.leaf.crt"
  fi
  if [ ! -f "$C/root.crt" ] || [ ! -f "$C/server.crt" ]; then
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout "$C/root.key" -out "$C/root.crt" -days 3650 \
      -subj "/CN=Safety Lab Aero local root for $SERVER_NAME" -addext "basicConstraints=critical,CA:TRUE,pathlen:0" -addext "keyUsage=critical,keyCertSign,cRLSign" \
      -addext "nameConstraints=critical,permitted;$NAME_LIMIT" >/dev/null 2>&1
    # 3 Oct 2026: the root may only ever vouch for this one server name (nameConstraints) and may not
    # create further authorities (pathlen:0). Some administrators still trust it by hand for the
    # dashboard; if its key ever leaked, it could not be used to impersonate any other site.
    openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout "$C/server.key" -out "$C/server.csr" -subj "/CN=$SERVER_NAME" >/dev/null 2>&1
    printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\n' "$SAN" > "$C/server.ext"
    openssl x509 -req -in "$C/server.csr" -CA "$C/root.crt" -CAkey "$C/root.key" -CAcreateserial -out "$C/server.leaf.crt" -days 1825 -extfile "$C/server.ext" >/dev/null 2>&1
    cat "$C/server.leaf.crt" "$C/root.crt" > "$C/server.crt"     # Caddy presents leaf + root
    rm -f "$C/server.csr" "$C/server.ext"; chmod 600 "$C"/*.key
  fi
  cp "$C/root.crt" "$HERE/trust-this-on-every-user-computer.crt"; chmod 644 "$HERE/trust-this-on-every-user-computer.crt"
fi
TLS_LINE="tls /etc/caddy/certs/server.crt /etc/caddy/certs/server.key"
# A connection to an IP address carries no server name (browsers and the desktop send none for an
# IP), so the web server is told which certificate to answer with (5 Oct 2026).
{ if [ "$SERVER_KIND" = ip ]; then printf '{\n    default_sni %s\n}\n\n' "$SERVER_NAME"; fi
  sed "s|__TLS_LINE__|$TLS_LINE|" "$HERE/Caddyfile.template"; } > volumes/proxy/caddy/Caddyfile

# ---------------------------------------------------------------- 5. start
bold "Starting the services (the first time downloads about 9 GB; this can take 10 to 20 minutes)"
# SLAB_OFFLINE=1 (5 Oct 2026): every image is already on this machine (the VMware appliance carries
# them all), so nothing is downloaded and an install behind a closed firewall comes up the same.
if [ "${SLAB_OFFLINE:-0}" = 1 ]; then
  echo "   Everything needed is already on this machine; nothing to download."
else
  docker compose pull -q --ignore-pull-failures 2>/dev/null || echo "   (download was interrupted or rate-limited; using what is already here, the rest is fetched on start)"
fi
docker compose up -d --wait --wait-timeout 600 || {
  echo; echo "A service did not come up. This is what Docker reports:"; docker compose ps
  die "Send the output above to Safety Lab, or run 'docker compose logs <service>' in $STACK to see why."; }

# 22 Oct 2026: "up" does not restart the AI service when only its code changed (its container
# settings did not), so a re-run left the old code running. Recreate it, wait for it, and check the
# running code is this version.
slab_ai_proxy_refresh "$STACK"

# Caddy reads its configuration and certificate at start. A re-run that changed either (new
# certificate, new server name) must restart it, or it keeps serving the old one.
docker compose restart caddy >/dev/null 2>&1 || true
sleep 2

# ---------------------------------------------------------------- 6. the Safety Lab database
PGX(){ docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
# Which database files this server has (6 Oct 2026). A fresh server gets every file; a server that
# already has the database gets only the files it has not had yet, in order, so an update that
# carries a new numbered file applies it and nothing else. Recorded in private.kit_migrations.
# Every database built before that record existed was built from the files up to 21, so those are
# recorded as applied the first time (KIT_BASELINE); nothing after 21 is assumed.
KIT_BASELINE="00 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21"
HAS_DB="$(PGX -Atc "select count(*) from pg_tables where schemaname='public' and tablename='projects'")"
PGX -c "create schema if not exists private; create table if not exists private.kit_migrations(name text primary key, applied_at timestamptz not null default now()); revoke all on private.kit_migrations from public;" >/dev/null
if [ "$HAS_DB" = "1" ] && [ "$(PGX -Atc "select count(*) from private.kit_migrations")" = "0" ]; then
  for f in $(ls "$KIT_DB"/[0-9]*.sql | sort); do
    b=$(basename "$f"); case " $KIT_BASELINE " in *" ${b%%_*} "*) PGX -c "insert into private.kit_migrations(name) values ('$b') on conflict do nothing" >/dev/null ;; esac
  done
fi
if [ "$HAS_DB" = "1" ]; then bold "Safety Lab database already present; applying any new database steps"; else bold "Building the Safety Lab database"; fi
NEW_STEPS=0
for f in $(ls "$KIT_DB"/[0-9]*.sql | sort); do
  b=$(basename "$f")
  [ "$(PGX -Atc "select count(*) from private.kit_migrations where name='$b'")" = "1" ] && continue
  echo "   $b"
  # A step that fails stops here, with nothing recorded for it, so the next run tries it again.
  OUT="$(PGX < "$f" 2>&1)" || { printf '%s\n' "$OUT"; die "The database step $b failed. Nothing after it was applied. Send the output above to Safety Lab."; }
  printf '%s\n' "$OUT" | grep -v "^NOTICE\|already exists, skipping\|^ run_chain\|^---\|^ *$\|^(1 row)" || true
  PGX -c "insert into private.kit_migrations(name) values ('$b')" >/dev/null
  NEW_STEPS=$((NEW_STEPS + 1))
done
[ "$HAS_DB" = "1" ] && [ "$NEW_STEPS" = 0 ] && echo "   Nothing new."

# ---------------------------------------------------------------- 6b. the administrator's account
# Made here, by the script, before anyone is told the server exists, so nobody can register the
# administrator's address first (3 Oct 2026). Then made administrator by that exact address.
# shellcheck disable=SC1091
. "$HERE/accounts.sh"
SLAB_SERVICE_KEY="$(grep '^SERVICE_ROLE_KEY=' .env | cut -d= -f2-)"; export SLAB_SERVICE_KEY
ADMIN_PW=""
ADMIN_SQL_EMAIL="$(printf '%s' "$ADMIN_EMAIL" | tr 'A-Z' 'a-z')"
if [ "$(PGX -Atc "select count(*) from private.platform_admins where lower(email) = '$ADMIN_SQL_EMAIL'")" = "1" ]; then
  bold "Administrator account already set up ($ADMIN_EMAIL)"
else
  bold "Creating the administrator account ($ADMIN_EMAIL)"
  sleep 2
  set +e; ADMIN_PW="$(slab_create_account "$ADMIN_EMAIL")"; rc=$?; set -e
  if [ $rc -eq 2 ]; then
    die "An account for $ADMIN_EMAIL already exists on this server but is not the administrator: someone created it before this script did. Do not make it administrator. Tell Safety Lab."
  fi
  [ $rc -eq 0 ] || die "Could not create the administrator account. Run this script again; if it fails again, send the output above to Safety Lab."
  PGX -c "insert into private.platform_admins(email) values ('$ADMIN_SQL_EMAIL') on conflict do nothing" >/dev/null
  echo "   Created and made administrator."
fi

# ---------------------------------------------------------------- 7. check the front door
sleep 3
PUB=$(grep '^SUPABASE_PUBLISHABLE_KEY=' .env | cut -d= -f2-)
CA_ARGS=()
if [ "$SELF_SIGNED" = 1 ]; then
  CA_ARGS=(--cacert "$HERE/trust-this-on-every-user-computer.crt")
fi
probe(){ docker run --rm --network supabase_default -v "$HERE:/pkg:ro" curlimages/curl:8.10.1 -s -o /dev/null -w '%{http_code}' --connect-to "$SERVER_NAME:443:$(docker inspect supabase-caddy --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'):443" ${CA_ARGS:+--cacert /pkg/trust-this-on-every-user-computer.crt} "$@" 2>/dev/null || true; }
bold "Checking the front door from inside Docker"
SIGNIN=$(probe "https://$SERVER_NAME/auth/v1/health" -H "apikey: $PUB")
AI=$(probe "https://$SERVER_NAME/v1/ai/health")
echo "   sign-in service over https: $SIGNIN (want 200)"
echo "   AI service over https:      $AI (want 200)"
[ "$SIGNIN" = 200 ] && [ "$AI" = 200 ] || echo "   One of these is not 200. The install may still be fine if your certificate is for a different name; tell Safety Lab the two numbers."

# ---------------------------------------------------------------- 8. the setup file and the sheet for users
# The setup file is what every user opens in the desktop app: one click, nothing to type. It carries
# ONLY what a browser bundle already carries in the open (the server address, the PUBLISHABLE key,
# the AI endpoint) plus the signed license if Safety Lab's .lic file sits next to this script.
# Never the AI key, never a password: the app refuses a setup file that carries a secret.
# The license on this server (stack/license/server.lic) goes in the setup file, so a user never
# handles a license file. Older installs kept it as a .lic next to this script; that still works.
if [ -s "$STACK/license/server.lic" ]; then LIC_FILE="$STACK/license/server.lic"; else LIC_FILE=$(ls "$HERE"/*.lic 2>/dev/null | head -1 || true); fi
SETUP="$HERE/$SERVER_NAME.safetylab-setup"
# In self-signed mode the setup file also carries the SHA-256 fingerprint of the server certificate
# this install made. The desktop app then trusts that one certificate for this one server name, so
# no user installs anything by hand. With an IT-issued certificate the users' machines already
# trust the CA and no pin is written. If the server certificate is ever re-made, run this script
# again and hand out the new setup file.
fp(){ openssl x509 -in "$1" -outform DER 2>/dev/null | openssl dgst -sha256 -hex 2>/dev/null | sed 's/^.*= *//' | tr -d ' \n'; }
PIN=""
if [ "$SELF_SIGNED" = 1 ]; then
  # Only the server certificate itself is pinned: it is the one the server proves it holds the
  # key for. The root is deliberately NOT in the list; a pin list containing the root would let
  # a fake server that appends our public root pass (review finding, 3 Oct 2026).
  LP=$(fp volumes/proxy/certs/server.leaf.crt)
  if [ ${#LP} -eq 64 ]; then PIN="$LP"; fi
fi
# 21 Oct 2026: a Jama (or other ALM tool) that runs inside your own network. The live connector
# refuses private addresses unless your administrator lists them. List them in stack/ai-proxy.env:
#     BRIDGE_INTERNAL_HOSTS=jama.yourcompany.local,10.20.30.40:8443
# then run this script again. The server's AI service reads it (web users), and the setup file
# carries it to the desktop app (desktop users). Exact names only; host:port to allow a port.
BIH=$(grep '^BRIDGE_INTERNAL_HOSTS=' ai-proxy.env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '\r" ' | tr 'A-Z' 'a-z' || true)
if [ -n "$BIH" ] && ! printf '%s' "$BIH" | grep -Eq '^[a-z0-9.:,-]+$'; then
  echo "   BRIDGE_INTERNAL_HOSTS in stack/ai-proxy.env has characters a host name cannot have; it is left out of the setup file."; BIH=""
fi
{
  echo '{'
  echo '  "format": "safetylab-setup/1",'
  echo '  "note": "Safety Lab Aero setup file for '"$SERVER_NAME"'. Open it in the desktop app (Choose setup file). It carries no secrets.",'
  echo '  "backend": "own",'
  echo '  "backendUrl": "https://'"$SERVER_NAME"'",'
  echo '  "backendKey": "'"$PUB"'",'
  echo '  "ai": "own",'
  echo '  "aiEndpoint": "https://'"$SERVER_NAME"'/v1/ai",'
  if [ -n "$PIN" ]; then echo '  "backendPin": "'"$PIN"'",'; fi
  if [ -n "$BIH" ]; then echo '  "bridgeInternalHosts": "'"$BIH"'",'; fi
  if [ -n "$LIC_FILE" ]; then
    printf '  "license": "%s",\n' "$(tr -d '\r\n' < "$LIC_FILE" | sed 's/\\/\\\\/g; s/"/\\"/g')"
  fi
  echo '  "webAppUrl": ""'
  echo '}'
} > "$SETUP"
chmod 644 "$SETUP"
# 5 Oct 2026: the same file is offered at https://<server>/safetylab-setup, so whoever hands it out
# downloads it from a browser on the network instead of copying it off this machine. It carries no
# secret (the app refuses a setup file that does).
mkdir -p "$STACK/volumes/proxy/setup"
cp "$SETUP" "$STACK/volumes/proxy/setup/setup.safetylab-setup"; chmod 644 "$STACK/volumes/proxy/setup/setup.safetylab-setup"
DASH_U=$(grep '^DASHBOARD_USERNAME=' .env | cut -d= -f2-)
cat > "$HERE/WHAT-TO-TYPE-IN-THE-APP.txt" <<EOF
Safety Lab Aero on your own server: getting every user started
==============================================================
Give every user the file:   $SETUP
$( [ -n "$LIC_FILE" ] && echo "It carries your license, so it is the only file they need." || echo "It carries no license yet. Put the .lic file Safety Lab sends you next to install.sh, run
bash install.sh again, and the setup file is rewritten with the license inside. Until then,
users load the .lic file separately in the app." )

The user: install the Safety Lab Aero desktop app from https://safetylabaero.com, open it, click
"Choose setup file..." and pick that file (or drop the file on the window). Done. Then accept the
agreement and sign in.
$( [ "$SIGNUP_MODE" = mail ] && echo "New users choose Create account, use their work email, and click the link in the email they get." || echo "Accounts: this server has no mail server, so users cannot create their own account. The administrator
creates each one:   cd \"$HERE\" && ./add-user.sh person@yourcompany.com
and gives the person the temporary password it prints. They change it under Account, Change password." )

If you would rather type the values by hand, they are:

  Choose:            My organization's server
  Server address:    https://$SERVER_NAME
  Server key:        $PUB

Under "AI":

  Choose:            My organization's AI endpoint
  AI endpoint:       https://$SERVER_NAME/v1/ai

Then load the license file Safety Lab sent you, and sign in.
$( [ "$SELF_SIGNED" = 1 ] && [ -n "$PIN" ] && echo "
This install made its own certificate. The setup file carries its fingerprint, so the desktop app
trusts this server automatically; users install nothing. Only a web browser opening
https://$SERVER_NAME (the admin dashboard, say) will warn; for that one case the root is here:
  $HERE/trust-this-on-every-user-computer.crt" )
$( [ "$SELF_SIGNED" = 1 ] && [ -z "$PIN" ] && echo "
WARNING: this install made its own certificate but its fingerprint could not be read, so every
user's computer must trust $HERE/trust-this-on-every-user-computer.crt by hand
(Windows: double-click, Install Certificate, Local Machine, Trusted Root Certification Authorities;
 Mac: double-click, Keychain Access, set Trust to Always Trust). Tell Safety Lab." )

For the administrator only
--------------------------
Admin dashboard:   https://$SERVER_NAME/project/   user: $DASH_U   password: DASHBOARD_PASSWORD in $STACK/.env
Administrator:     $ADMIN_EMAIL (made by this script; it is already the platform administrator)
Add a user:        cd "$HERE" && ./add-user.sh person@yourcompany.com
Is it running?     cd "$STACK" && docker compose ps
Stop / start:      cd "$STACK" && docker compose stop      /     docker compose start
Back up:           copy $STACK/volumes/db/data (the database) and $STACK/.env and $STACK/ai-proxy.env (the keys) somewhere safe
EOF
bold "Done."
cat "$HERE/WHAT-TO-TYPE-IN-THE-APP.txt"
if [ -n "$ADMIN_PW" ]; then
  # Shown once, here only; never written to a file.
  printf '\n\033[1mYour administrator sign-in\033[0m\n  email:     %s\n  password:  %s\nSign in with it in the app, then change it under Account, Change password.\n' "$ADMIN_EMAIL" "$ADMIN_PW"
fi
