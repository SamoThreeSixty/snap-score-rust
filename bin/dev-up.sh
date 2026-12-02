#!/usr/bin/env bash
# Starts a Laravel for Rust app for local development: its database container, the server, the
# queue worker and Vite, each on the first free port from its preferred one. Ctrl+C stops
# everything but the database.
#
# Copy it into any Laravel for Rust project's bin/ folder, or put it on your PATH and run it from
# inside a project. It reads the project's name (APP_NAME) and DATABASE_URL from .env. If a
# compose.yaml has a `db` service, it starts that and points DATABASE_URL at its published port.
#
#   bin/dev-up.sh                       start, then print the addresses to open
#   APP_PORT=9000 bin/dev-up.sh         search for free ports from 9000 (also VITE_PORT, DB_PORT)
#   DB_SERVICE=postgres bin/dev-up.sh   the compose service that runs the database (default: db)
set -euo pipefail

for arg in "$@"; do
    case "$arg" in
        -h | --help) awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; exit 0 ;;
        *) echo "Unknown option: $arg" >&2; exit 1 ;;
    esac
done

# The project is the one this script was copied into, or else the one you're standing in.
project_root() {
    local dir
    for dir in "$(cd "$(dirname "$0")/.." && pwd)" "$PWD"; do
        while [[ "$dir" != / ]]; do
            if [[ -f "$dir/Cargo.toml" ]] && grep -q 'laravel-rust' "$dir/Cargo.toml"; then
                echo "$dir"
                return
            fi
            dir=$(dirname "$dir")
        done
    done
    return 1
}

port_in_use() {
    if command -v ss >/dev/null; then
        [[ -n "$(ss -Hltn "sport = :$1")" ]]
    else
        (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
    fi
}

free_port() {
    local port=$1
    while port_in_use "$port"; do
        port=$((port + 1))
    done
    echo "$port"
}

# A variable's value from the environment, or else from .env, without surrounding quotes.
env_value() {
    local key=$1 value
    if [[ -n "${!key:-}" ]]; then
        echo "${!key}"
        return
    fi
    value=$(sed -n "s/^${key}=//p" .env 2>/dev/null | head -n 1)
    value=${value%\"} value=${value#\"} value=${value%\'} value=${value#\'}
    echo "$value"
}

root=$(project_root) || { echo "No Laravel for Rust project (a Cargo.toml using laravel-rust) found here." >&2; exit 1; }
cd "$root"

[[ -f .env || ! -f .env.example ]] || cp .env.example .env
[[ -n "$(env_value APP_KEY)" ]] || cargo run --quiet -- key:generate
[[ ! -f package.json || -d node_modules ]] || npm ci --audit false

name=$(env_value APP_NAME)
[[ -n "$name" ]] || name=$(sed -n 's/^name *= *"\(.*\)"/\1/p' Cargo.toml | head -n 1)

# Database: scheme://[user[:password]@]host[:port]/database
database_url=$(env_value DATABASE_URL)
db_pattern='^([a-z0-9+]+)://(([^:@/]*)(:([^@/]*))?@)?([^:/]+)(:([0-9]+))?/([^?]*)'
compose_file=$(find . -maxdepth 1 -regextype egrep -regex '\./(docker-)?compose\.ya?ml' | head -n 1)
db_service=${DB_SERVICE:-db}

if [[ "$database_url" =~ $db_pattern ]]; then
    db_scheme=${BASH_REMATCH[1]} db_credentials=${BASH_REMATCH[2]} db_user=${BASH_REMATCH[3]}
    db_password=${BASH_REMATCH[5]} db_host=${BASH_REMATCH[6]} db_port=${BASH_REMATCH[8]}
    db_name=${BASH_REMATCH[9]}
    case "$db_scheme" in
        mysql* | mariadb*) container_port=3306 ;;
        *) container_port=5432 ;;
    esac

    if [[ -n "$compose_file" ]] && command -v docker >/dev/null &&
        docker compose config --services 2>/dev/null | grep -qx "$db_service"; then
        # Reuse the database's port if it's already running, so restarting doesn't recreate it.
        if ! published=$(docker compose port "$db_service" "$container_port" 2>/dev/null) || [[ -z "$published" ]]; then
            DB_PORT=$(free_port "${DB_PORT:-${db_port:-$container_port}}")
            export DB_PORT
            docker compose up -d --wait "$db_service"
            published=$(docker compose port "$db_service" "$container_port")
        fi
        db_port=${published##*:}
        # Process variables take precedence over .env, so this overrides it without editing the file.
        export DATABASE_URL="$db_scheme://$db_credentials$db_host:$db_port/$db_name"
        database_url=$DATABASE_URL
    fi
fi

APP_PORT=$(free_port "${APP_PORT:-8000}")
VITE_PORT=$(free_port "${VITE_PORT:-5173}")
[[ "$VITE_PORT" == "$APP_PORT" ]] && VITE_PORT=$(free_port $((APP_PORT + 1)))

export SERVER_PORT=$APP_PORT
export APP_URL="http://localhost:$APP_PORT"
export VITE_PORT

[[ -z "$database_url" ]] || cargo run --quiet -- migrate

print_summary() {
    local bold=$'\e[1m' green=$'\e[32m' reset=$'\e[0m'
    row() { printf '  %s%-10s%s  %s\n' "$bold" "$1" "$reset" "$2"; }

    printf '\n%s  %s is ready%s\n\n' "$green$bold" "$name" "$reset"
    row App "$APP_URL"
    [[ -z "${vite_url:-}" ]] || row Vite "$vite_url"

    if [[ -n "${db_host:-}" ]]; then
        echo
        row Database "host $db_host   port $db_port"
        row '' "database $db_name   user ${db_user:--}   password ${db_password:--}"
        row '' "$database_url"
    elif [[ -n "$database_url" ]]; then
        echo
        row Database "$database_url"
    fi

    printf '\n  Press Ctrl+C to stop.\n\n'
}

# Vite writes its address to public/hot once it's running. Comparing against this marker ignores a
# stale file left by an earlier run.
started=$(mktemp)
uses_vite=false
compgen -G 'vite.config.*' >/dev/null && uses_vite=true

# Wait until the app and Vite both answer, then report everything at once.
(
    trap 'rm -f "$started"' EXIT
    for _ in $(seq 300); do
        if curl -fs -o /dev/null "$APP_URL/up"; then
            if ! $uses_vite; then
                print_summary
                exit
            elif [[ public/hot -nt "$started" ]]; then
                vite_url=$(cat public/hot)
                print_summary
                exit
            fi
        fi
        sleep 1
    done
    echo "$name didn't answer at $APP_URL/up within 5 minutes; check the server output above." >&2
) &

if [[ -f package.json ]]; then
    exec npm run dev
else
    exec cargo run
fi