#!/usr/bin/env bash
# Starts Prismora with free open models instead of fal.ai: database, site and model server.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"; DATA="$ROOT/.local-data"; PORT="${PORT:-8000}"; SITE_PORT="${SITE_PORT:-3000}"; PG_PORT="${PG_PORT:-5455}"
if curl -sf -o /dev/null "http://127.0.0.1:$PORT/login"; then
  echo "Prismora tourne déjà (port $PORT). E-mail : test@prismora.local, mot de passe : $(sed -n 1p "$DATA/account.txt")"
  exit 0
fi
[ -f "$DATA/venv/.ready" ] && [ -f .output/server/index.mjs ] || bash local/setup.sh
mkdir -p "$DATA"

# --- database (Postgres refuses to run as root)
PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
PGDATA="$DATA/pg"; AS=()
if [ "$(id -u)" = 0 ]; then
  PGDATA=/var/lib/postgresql/prismora-local; AS=(runuser -u postgres --)
fi
"${AS[@]}" test -f "$PGDATA/PG_VERSION" || "${AS[@]}" "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth=trust -E UTF8 >/dev/null
if ! "${AS[@]}" "$PGBIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1; then
  "${AS[@]}" "$PGBIN/pg_ctl" -D "$PGDATA" -w -o "-p $PG_PORT -c listen_addresses=127.0.0.1 -k /tmp" -l "$PGDATA/log" start >/dev/null
fi
SQL=(psql -q -h 127.0.0.1 -p "$PG_PORT" -U postgres)
"${SQL[@]}" -tAc "select 1 from pg_database where datname='prismora'" | grep -q 1 || "${SQL[@]}" -c "create database prismora"

# --- addresses and secrets of this run
if [ -n "${CODESPACE_NAME:-}" ]; then
  PUBLIC_URL="https://${CODESPACE_NAME}-${PORT}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
fi
export PUBLIC_URL="${PUBLIC_URL:-http://localhost:$PORT}" PORT SITE_PORT
export FAL_KEY="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
export PRISMORA_DATA="$DATA" HF_HOME="$DATA/models" U2NET_HOME="$DATA/models/u2net" HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_XET=1 HF_HUB_OFFLINE=1 PYTHONUNBUFFERED=1

pids=()
stop() { trap - EXIT INT TERM; kill "${pids[@]}" 2>/dev/null || true; "${AS[@]}" "$PGBIN/pg_ctl" -D "$PGDATA" -m fast stop >/dev/null 2>&1 || true; }
trap stop EXIT INT TERM

(cd local && exec "$DATA/venv/bin/python" server.py) & pids+=($!)
DATABASE_URL="postgres://postgres@127.0.0.1:$PG_PORT/prismora" FAL_QUEUE_URL="http://127.0.0.1:$PORT/q" FAL_REST_URL="http://127.0.0.1:$PORT" \
  LOCAL_MEDIA_URL="$PUBLIC_URL/media/" STRIPE_SECRET_KEY="" HOST=127.0.0.1 PORT="$SITE_PORT" node .output/server/index.mjs >"$DATA/site.log" 2>&1 & pids+=($!)

# The first request that carries a session cookie creates the tables.
for _ in $(seq 60); do curl -sf -o /dev/null -H 'Cookie: hv_session=x' "http://127.0.0.1:$PORT/login" && break; sleep 1; done

# --- test account with unlimited credits, kept between runs
if [ ! -f "$DATA/account.txt" ]; then
  python3 - "$DATA/account.txt" <<'PY'
import base64, hashlib, os, secrets, sys
password, salt = secrets.token_urlsafe(9), os.urandom(16)
key = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=64)
open(sys.argv[1], "w").write(f"{password}\nscrypt${base64.b64encode(salt).decode()}${base64.b64encode(key).decode()}\n")
PY
  chmod 600 "$DATA/account.txt"
fi
PASSWORD="$(sed -n 1p "$DATA/account.txt")"
"${SQL[@]}" -d prismora -v hash="$(sed -n 2p "$DATA/account.txt")" <<'SQL'
insert into users (email, name, password_hash, credits, unlimited) values ('test@prismora.local', 'Compte test', :'hash', 30, true)
on conflict (email) do update set password_hash = excluded.password_hash, unlimited = true;
SQL

cat <<TXT

  ──────────────────────────────────────────────────────────
   Prismora est prêt, en mode local et gratuit
   Site          $PUBLIC_URL
   E-mail        test@prismora.local
   Mot de passe  $PASSWORD
   Pour arrêter : Ctrl+C
  ──────────────────────────────────────────────────────────

TXT
wait -n
