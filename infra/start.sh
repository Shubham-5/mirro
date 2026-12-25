#!/usr/bin/env bash
# Starts all services. When one stops, all stop, so that the host restarts the container.
set -euo pipefail

export REDIS_URL=redis://127.0.0.1:6379
export SYNC_INTERNAL_URLS=http://127.0.0.1:4001
# Only used between the services in this container.
INTERNAL_SECRET=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
export INTERNAL_SECRET
# On a small CPU, connecting to the database can take longer than Node's usual 250 ms per address.
export NODE_OPTIONS='--max-old-space-size=128 --network-family-autoselection-attempt-timeout=5000'

node server/migrate.mjs

# Holds nothing that must survive a restart. Boards are in Postgres.
redis-server --bind 127.0.0.1 --save '' --appendonly no --loglevel warning &

services=()
node server/sync.mjs & services+=($!)
node server/api.mjs & services+=($!)
node server/worker.mjs & services+=($!)
caddy run --config Caddyfile & services+=($!)

stop() {
  kill "${services[@]}" 2>/dev/null || true
  wait "${services[@]}" 2>/dev/null || true
}
trap 'stop; exit 0' TERM INT

wait -n || true
stop
exit 1
