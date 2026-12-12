#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT/infrastructure/compose/compose.dev.yml"
RUN_DIR="$ROOT/.run"
API_PID="$RUN_DIR/api.pid"
WEB_PID="$RUN_DIR/web.pid"
API_LOG="$RUN_DIR/api.log"
WEB_LOG="$RUN_DIR/web.log"
API_URL="http://127.0.0.1:8090"
WEB_URL="http://127.0.0.1:3010"

cd "$ROOT"
mkdir -p "$RUN_DIR"
touch "$API_LOG" "$WEB_LOG"

log() { printf '[helloquez] %s\n' "$*"; }
fail() { printf '[helloquez] ERROR: %s\n' "$*" >&2; exit 1; }

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "Required command not found: $1"
}

ensure_env_files() {
  if [[ ! -f apps/api/.env ]]; then
    cp apps/api/.env.example apps/api/.env
    log "Created apps/api/.env from the development example."
  fi
  if [[ ! -f apps/web/.env.local ]]; then
    cp apps/web/.env.example apps/web/.env.local
    log "Created apps/web/.env.local from the development example."
  fi
}

pid_matches() {
  local pid="$1" expected="$2" cwd cmdline
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  kill -0 "$pid" 2>/dev/null || return 1
  cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
  [[ "$cwd" == "$expected" ]] || return 1
  cmdline="$(tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null || true)"
  case "$expected" in
    "$ROOT/apps/api") [[ "$cmdline" == *"$RUN_DIR/api"* ]] ;;
    "$ROOT/apps/web") [[ "$cmdline" == *"next/dist/bin/next dev"* ]] ;;
    *) return 1 ;;
  esac
}

stop_one() {
  local name="$1" pidfile="$2" expected="$3" pid i
  [[ -f "$pidfile" ]] || { log "$name is not managed by this launcher."; return 0; }
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  if ! pid_matches "$pid" "$expected"; then
    rm -f "$pidfile"
    log "$name was already stopped (removed stale PID file)."
    return 0
  fi

  log "Stopping $name (PID $pid)..."
  kill -TERM "$pid" 2>/dev/null || true
  for i in {1..100}; do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$pidfile"
      log "$name stopped."
      return 0
    fi
    sleep 0.1
  done

  if pid_matches "$pid" "$expected"; then
    log "$name did not stop gracefully; sending SIGKILL."
    kill -KILL "$pid" 2>/dev/null || true
  fi
  rm -f "$pidfile"
}

port_in_use() {
  ss -ltnH "sport = :$1" 2>/dev/null | grep -q .
}

wait_for_url() {
  local url="$1" name="$2" i
  for i in {1..60}; do
    if curl --fail --silent --show-error "$url" >/dev/null 2>&1; then
      log "$name is ready: $url"
      return 0
    fi
    sleep 1
  done
  log "$name failed to become ready. Recent log output:"
  case "$name" in
    "Go API") tail -n 60 "$API_LOG" ;;
    "Web") tail -n 60 "$WEB_LOG" ;;
  esac
  return 1
}

service_up() {
  local name="$1" pidfile="$2" expected="$3" url="$4"
  if [[ -f "$pidfile" ]]; then
    local pid
    pid="$(cat "$pidfile" 2>/dev/null || true)"
    if pid_matches "$pid" "$expected" && curl --fail --silent "$url" >/dev/null 2>&1; then
      log "$name is already running."
      return 0
    fi
    stop_one "$name" "$pidfile" "$expected"
  fi
}

up() {
  require_command docker
  require_command go
  require_command node
  require_command pnpm
  require_command curl
  require_command ss

  [[ -d apps/web/node_modules ]] || fail "Web dependencies are missing. Install them explicitly with 'cd apps/web && pnpm install', then retry."
  ensure_env_files

  service_up "Go API" "$API_PID" "$ROOT/apps/api" "$API_URL/readyz"
  service_up "Web" "$WEB_PID" "$ROOT/apps/web" "$WEB_URL"

  if [[ ! -f "$API_PID" ]] && port_in_use 8090; then
    fail "Port 8090 is already in use by a process not managed by this launcher."
  fi
  if [[ ! -f "$WEB_PID" ]] && port_in_use 3010; then
    fail "Port 3010 is already in use by a process not managed by this launcher."
  fi

  log "Starting PostgreSQL..."
  docker compose -f "$COMPOSE_FILE" up -d --wait --wait-timeout 60 postgres

  if [[ ! -f "$API_PID" ]]; then
    log "Building Go API..."
    (cd apps/api && go build -o "$RUN_DIR/api" ./cmd/api)
    log "Starting Go API on :8090..."
    (
      cd apps/api
      set -a
      # shellcheck disable=SC1091
      source .env
      set +a
      nohup "$RUN_DIR/api" >> "$API_LOG" 2>&1 </dev/null &
      echo $! > "$API_PID"
    )
  fi

  if ! wait_for_url "$API_URL/readyz" "Go API"; then
    stop_one "Go API" "$API_PID" "$ROOT/apps/api"
    docker compose -f "$COMPOSE_FILE" stop postgres >/dev/null 2>&1 || true
    return 1
  fi

  if [[ ! -f "$WEB_PID" ]]; then
    log "Starting Next.js on :3010..."
    (
      cd apps/web
      nohup node ./node_modules/next/dist/bin/next dev -H 0.0.0.0 -p 3010 >> "$WEB_LOG" 2>&1 </dev/null &
      echo $! > "$WEB_PID"
    )
  fi

  if ! wait_for_url "$WEB_URL" "Web"; then
    stop_one "Web" "$WEB_PID" "$ROOT/apps/web"
    stop_one "Go API" "$API_PID" "$ROOT/apps/api"
    docker compose -f "$COMPOSE_FILE" stop postgres >/dev/null 2>&1 || true
    return 1
  fi

  log "HelloQuez development environment is running."
  log "Web: $WEB_URL"
  log "API: $API_URL"
  log "Phone/LAN access: use this machine's LAN IP with port 3010."
}

down() {
  stop_one "Web" "$WEB_PID" "$ROOT/apps/web"
  stop_one "Go API" "$API_PID" "$ROOT/apps/api"
  if command -v docker >/dev/null 2>&1; then
    docker compose -f "$COMPOSE_FILE" stop postgres
  fi
  log "HelloQuez is stopped. PostgreSQL data volume was preserved."
}

show_service_status() {
  local label="$1" pidfile="$2" expected="$3" url="$4" pid
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  if pid_matches "$pid" "$expected"; then
    if curl --fail --silent "$url" >/dev/null 2>&1; then
      printf '  %-8s running (PID %s)\n' "$label" "$pid"
    else
      printf '  %-8s process exists but health check failed (PID %s)\n' "$label" "$pid"
    fi
  else
    printf '  %-8s stopped\n' "$label"
  fi
}

status() {
  show_service_status "Go API" "$API_PID" "$ROOT/apps/api" "$API_URL/readyz"
  show_service_status "Web" "$WEB_PID" "$ROOT/apps/web" "$WEB_URL"
  printf '\nPostgreSQL:\n'
  docker compose -f "$COMPOSE_FILE" ps -a postgres
}

logs() {
  touch "$API_LOG" "$WEB_LOG"
  tail -n 80 -f "$API_LOG" "$WEB_LOG"
}

case "${1:-}" in
  up|start) up ;;
  down|stop) down ;;
  restart) down; up ;;
  status) status ;;
  logs) logs ;;
  *)
    cat <<'USAGE'
HelloQuez development environment

  make up       Start PostgreSQL, Go API and Next.js
  make down     Stop app processes and PostgreSQL (keep database data)
  make restart  Restart everything
  make status   Show service health
  make logs     Follow API and web logs

USAGE
    exit 2
    ;;
esac
