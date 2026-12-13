#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

DOMAIN="niro.kodotiq.com"
FRONTEND_DOMAIN_OVERRIDE=""
BACKEND_DOMAIN_OVERRIDE=""
REVERB_DOMAIN_OVERRIDE=""
PROJECT_NAME="niro"
OUTPUT_FILE="$ROOT_DIR/.env.production.local"
LOAD_FROM=""
ROTATE=0
CHECK_ONLY=0

usage() {
  cat <<'EOF'
Usage: scripts/generate-env.sh [options]

Securely generate and load production .env secrets for Niro (Dokploy Compose).
Output files are always created with chmod 600 and never print raw secrets.

Options:
  --domain <domain>           Base frontend domain (default: niro.kodotiq.com)
  --frontend-domain <host>    Explicit frontend hostname (default: niro.kodotiq.com)
  --backend-domain <host>     Explicit backend API hostname (default: niro.api.kodotiq.com)
  --reverb-domain <host>      Explicit Reverb WS hostname (default: ws.niro.level-up-org.com)
  --project <name>            Compose PROJECT_NAME (default: niro)
  --output <path>             Target env file (default: .env.production.local)
  --load-from <path>          Optional additional env file to pull external secrets from
  --rotate                    Force-regenerate APP_KEY, DB_PASSWORD, and REVERB_* secrets
  --check                     Validate an existing env file without modifying it
  -h, --help                  Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      DOMAIN="${2:?Missing value for --domain}"
      shift 2
      ;;
    --frontend-domain)
      FRONTEND_DOMAIN_OVERRIDE="${2:?Missing value for --frontend-domain}"
      shift 2
      ;;
    --backend-domain)
      BACKEND_DOMAIN_OVERRIDE="${2:?Missing value for --backend-domain}"
      shift 2
      ;;
    --reverb-domain)
      REVERB_DOMAIN_OVERRIDE="${2:?Missing value for --reverb-domain}"
      shift 2
      ;;
    --project)
      PROJECT_NAME="${2:?Missing value for --project}"
      shift 2
      ;;
    --output)
      OUTPUT_FILE="${2:?Missing value for --output}"
      shift 2
      ;;
    --load-from)
      LOAD_FROM="${2:?Missing value for --load-from}"
      shift 2
      ;;
    --rotate)
      ROTATE=1
      shift
      ;;
    --check)
      CHECK_ONLY=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

# Resolve relative --output against ROOT_DIR unless already anchored or relative with ./
case "$OUTPUT_FILE" in
  /*) ;;
  *) OUTPUT_FILE="$ROOT_DIR/$OUTPUT_FILE" ;;
esac

if [[ -n "$LOAD_FROM" && "$LOAD_FROM" != /* ]]; then
  LOAD_FROM="$ROOT_DIR/$LOAD_FROM"
fi

# Read a KEY=VALUE line cleanly from a dotenv file (strips surrounding quotes and CR)
read_env_key() {
  local file="$1"
  local key="$2"
  [[ -f "$file" ]] || return 0
  local line
  line="$(grep -E "^${key}=" "$file" | tail -n 1 || true)"
  [[ -n "$line" ]] || return 0
  local val="${line#*=}"
  val="${val%$'\r'}"
  if [[ "$val" == \"*\" && "$val" == *\" ]]; then
    val="${val:1:${#val}-2}"
  elif [[ "$val" == \'*\' && "$val" == *\' ]]; then
    val="${val:1:${#val}-2}"
  fi
  printf '%s' "$val"
}

is_placeholder() {
  local val="${1:-}"
  [[ -z "$val" || "$val" == "null" || "$val" == your-* || "$val" == REPLACE_* || "$val" == CHANGE_ME* ]]
}

# Pick the first non-placeholder value across candidate env files
resolve_from_sources() {
  local key="$1"
  shift
  local f val
  for f in "$@"; do
    [[ -n "$f" && -f "$f" ]] || continue
    val="$(read_env_key "$f" "$key")"
    if ! is_placeholder "$val"; then
      printf '%s' "$val"
      return 0
    fi
  done
  return 0
}

rand_base64_32() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 32
  else
    php -r 'echo base64_encode(random_bytes(32));'
  fi
}

rand_hex() {
  local bytes="$1"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$bytes"
  else
    php -r "echo bin2hex(random_bytes($bytes));"
  fi
}

rand_alnum() {
  local len="$1"
  php -r '
    $chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    $out = "";
    for ($i = 0; $i < (int)$argv[1]; $i++) {
      $out .= $chars[random_int(0, strlen($chars) - 1)];
    }
    echo $out;
  ' "$len"
}

rand_digits() {
  local len="$1"
  php -r '
    $out = (string)random_int(1, 9);
    for ($i = 1; $i < (int)$argv[1]; $i++) {
      $out .= (string)random_int(0, 9);
    }
    echo $out;
  ' "$len"
}

check_env_file() {
  local file="$1"
  if [[ ! -f "$file" ]]; then
    echo "ERROR: Env file not found: $file" >&2
    exit 1
  fi

  local required_keys=(
    PROJECT_NAME FRONTEND_DOMAIN BACKEND_DOMAIN REVERB_DOMAIN
    APP_NAME APP_ENV APP_KEY APP_URL APP_FRONTEND_URL
    DB_DATABASE DB_PASSWORD MYSQL_ROOT_PASSWORD
    REVERB_APP_ID REVERB_APP_KEY REVERB_APP_SECRET REVERB_HOST REVERB_SCHEME
    FIREBASE_PROJECT_ID GOOGLE_GEMINI_API_KEY GOOGLE_GEMINI_PROJECT
    VITE_URL VITE_API_URL VITE_REVERB_APP_KEY VITE_REVERB_HOST VITE_REVERB_SCHEME
  )

  local missing=0
  local k val
  echo "Checking $file (permissions: $(stat -f '%Lp' "$file" 2>/dev/null || stat -c '%a' "$file" 2>/dev/null || echo unknown))"
  for k in "${required_keys[@]}"; do
    val="$(read_env_key "$file" "$k")"
    if is_placeholder "$val"; then
      echo "  [MISSING/PLACEHOLDER] $k"
      missing=1
    else
      if [[ "$k" == *KEY* || "$k" == *PASSWORD* || "$k" == *SECRET* ]]; then
        echo "  [OK] $k=<REDACTED len=${#val}>"
      else
        echo "  [OK] $k=$val"
      fi
    fi
  done

  if [[ "$missing" -ne 0 ]]; then
    echo "FAILED: One or more required keys are missing or placeholder values." >&2
    exit 1
  fi
  echo "PASSED: All required production keys are populated."
}

if [[ "$CHECK_ONLY" -eq 1 ]]; then
  check_env_file "$OUTPUT_FILE"
  exit 0
fi

SOURCES=()
if [[ "$ROTATE" -eq 0 && -f "$OUTPUT_FILE" ]]; then
  SOURCES+=("$OUTPUT_FILE")
fi
if [[ "$ROTATE" -eq 0 && -f "$ROOT_DIR/.env.production.local" ]]; then
  SOURCES+=("$ROOT_DIR/.env.production.local")
fi

EXTERNAL_SOURCES=()
if [[ -n "$LOAD_FROM" ]]; then
  EXTERNAL_SOURCES+=("$LOAD_FROM")
fi
[[ -f "$OUTPUT_FILE" ]] && EXTERNAL_SOURCES+=("$OUTPUT_FILE")
EXTERNAL_SOURCES+=(
  "$ROOT_DIR/.env.production.local"
  "$ROOT_DIR/backend/.env"
  "$ROOT_DIR/web/.env"
)

FRONTEND_DOMAIN="${FRONTEND_DOMAIN_OVERRIDE:-$DOMAIN}"
if [[ -n "$BACKEND_DOMAIN_OVERRIDE" ]]; then
  BACKEND_DOMAIN="$BACKEND_DOMAIN_OVERRIDE"
elif [[ "$DOMAIN" == "niro.kodotiq.com" ]]; then
  BACKEND_DOMAIN="niro.api.kodotiq.com"
else
  BACKEND_DOMAIN="api.${DOMAIN}"
fi

if [[ -n "$REVERB_DOMAIN_OVERRIDE" ]]; then
  REVERB_DOMAIN="$REVERB_DOMAIN_OVERRIDE"
elif [[ "$DOMAIN" == "niro.kodotiq.com" ]]; then
  REVERB_DOMAIN="ws.niro.level-up-org.com"
else
  REVERB_DOMAIN="ws.${DOMAIN}"
fi

EXTERNAL_SECRETS_SOURCES=()
if [[ -n "$LOAD_FROM" ]]; then
  EXTERNAL_SECRETS_SOURCES+=("$LOAD_FROM")
fi
[[ -f "$OUTPUT_FILE" ]] && EXTERNAL_SECRETS_SOURCES+=("$OUTPUT_FILE")
[[ -f "$ROOT_DIR/.env.production.local" ]] && EXTERNAL_SECRETS_SOURCES+=("$ROOT_DIR/.env.production.local")

SMTP_SOURCES=()
if [[ -n "$LOAD_FROM" ]]; then
  SMTP_SOURCES+=("$LOAD_FROM")
fi
[[ -f "$OUTPUT_FILE" ]] && SMTP_SOURCES+=("$OUTPUT_FILE")
[[ -f "$ROOT_DIR/.env.production.local" ]] && SMTP_SOURCES+=("$ROOT_DIR/.env.production.local")

APP_KEY="$(resolve_from_sources APP_KEY ${SOURCES[@]+"${SOURCES[@]}"} || true)"
if [[ "$ROTATE" -eq 1 || -z "$APP_KEY" ]]; then
  APP_KEY="base64:$(rand_base64_32)"
fi

DB_PASSWORD="$(resolve_from_sources DB_PASSWORD ${SOURCES[@]+"${SOURCES[@]}"} || true)"
if [[ "$ROTATE" -eq 1 || -z "$DB_PASSWORD" ]]; then
  DB_PASSWORD="$(rand_alnum 32)"
fi

REVERB_APP_ID="$(resolve_from_sources REVERB_APP_ID ${SOURCES[@]+"${SOURCES[@]}"} || true)"
if [[ "$ROTATE" -eq 1 || -z "$REVERB_APP_ID" ]]; then
  REVERB_APP_ID="$(rand_digits 6)"
fi

REVERB_APP_KEY="$(resolve_from_sources REVERB_APP_KEY ${SOURCES[@]+"${SOURCES[@]}"} || true)"
if [[ "$ROTATE" -eq 1 || -z "$REVERB_APP_KEY" ]]; then
  REVERB_APP_KEY="$(rand_hex 16)"
fi

REVERB_APP_SECRET="$(resolve_from_sources REVERB_APP_SECRET ${SOURCES[@]+"${SOURCES[@]}"} || true)"
if [[ "$ROTATE" -eq 1 || -z "$REVERB_APP_SECRET" ]]; then
  REVERB_APP_SECRET="$(rand_hex 32)"
fi

MAIL_MAILER="$(resolve_from_sources MAIL_MAILER ${SMTP_SOURCES[@]+"${SMTP_SOURCES[@]}"} || true)"
[[ -z "$MAIL_MAILER" ]] && MAIL_MAILER="log"
MAIL_HOST="$(resolve_from_sources MAIL_HOST ${SMTP_SOURCES[@]+"${SMTP_SOURCES[@]}"} || true)"
[[ -z "$MAIL_HOST" ]] && MAIL_HOST="127.0.0.1"
MAIL_PORT="$(resolve_from_sources MAIL_PORT ${SMTP_SOURCES[@]+"${SMTP_SOURCES[@]}"} || true)"
[[ -z "$MAIL_PORT" ]] && MAIL_PORT="2525"
MAIL_USERNAME="$(resolve_from_sources MAIL_USERNAME ${SMTP_SOURCES[@]+"${SMTP_SOURCES[@]}"} || true)"
[[ -z "$MAIL_USERNAME" ]] && MAIL_USERNAME="null"
MAIL_PASSWORD="$(resolve_from_sources MAIL_PASSWORD ${SMTP_SOURCES[@]+"${SMTP_SOURCES[@]}"} || true)"
[[ -z "$MAIL_PASSWORD" ]] && MAIL_PASSWORD="null"
MAIL_FROM_ADDRESS="noreply@${FRONTEND_DOMAIN}"

FIREBASE_PROJECT_ID="$(resolve_from_sources FIREBASE_PROJECT_ID "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$FIREBASE_PROJECT_ID" ]] && FIREBASE_PROJECT_ID="niro-f374d"

GOOGLE_GEMINI_API_KEY="$(resolve_from_sources GOOGLE_GEMINI_API_KEY "${EXTERNAL_SOURCES[@]}" || true)"
GOOGLE_GEMINI_PROJECT="$(resolve_from_sources GOOGLE_GEMINI_PROJECT "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$GOOGLE_GEMINI_PROJECT" ]] && GOOGLE_GEMINI_PROJECT="31768522049"
GOOGLE_GEMINI_MODEL="$(resolve_from_sources GOOGLE_GEMINI_MODEL "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$GOOGLE_GEMINI_MODEL" ]] && GOOGLE_GEMINI_MODEL="gemini-3.5-flash-lite"
GOOGLE_GEMINI_ROUTER_MODEL="$(resolve_from_sources GOOGLE_GEMINI_ROUTER_MODEL "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$GOOGLE_GEMINI_ROUTER_MODEL" ]] && GOOGLE_GEMINI_ROUTER_MODEL="gemini-3.5-flash-lite"
GOOGLE_GEMINI_KILL_SWITCH="$(resolve_from_sources GOOGLE_GEMINI_KILL_SWITCH "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$GOOGLE_GEMINI_KILL_SWITCH" ]] && GOOGLE_GEMINI_KILL_SWITCH="false"

VITE_FULLCALENDAR_LICENSE_KEY="$(resolve_from_sources VITE_FULLCALENDAR_LICENSE_KEY "${EXTERNAL_SOURCES[@]}" || true)"
[[ -z "$VITE_FULLCALENDAR_LICENSE_KEY" ]] && VITE_FULLCALENDAR_LICENSE_KEY="CC-Attribution-NonCommercial-NoDerivatives"

VITE_FIREBASE_API_KEY="$(resolve_from_sources VITE_FIREBASE_API_KEY "${EXTERNAL_SOURCES[@]}" || true)"

mkdir -p "$(dirname "$OUTPUT_FILE")"
TMP_FILE="${OUTPUT_FILE}.tmp.$$"

cat > "$TMP_FILE" <<EOF
# Auto-generated by scripts/generate-env.sh (chmod 600). Do NOT commit.
PROJECT_NAME=${PROJECT_NAME}
FRONTEND_DOMAIN=${FRONTEND_DOMAIN}
BACKEND_DOMAIN=${BACKEND_DOMAIN}
REVERB_DOMAIN=${REVERB_DOMAIN}

APP_NAME=Niro
APP_ENV=production
APP_KEY=${APP_KEY}
APP_DEBUG=false
APP_URL=https://${BACKEND_DOMAIN}
APP_FRONTEND_URL=https://${FRONTEND_DOMAIN}

APP_LOCALE=en
APP_FALLBACK_LOCALE=en
APP_FAKER_LOCALE=en_US
APP_MAINTENANCE_DRIVER=file
BCRYPT_ROUNDS=12

LOG_CHANNEL=stderr
LOG_STACK=single
LOG_DEPRECATIONS_CHANNEL=null
LOG_LEVEL=warning

DB_CONNECTION=mysql
DB_HOST=mysql
DB_PORT=3306
DB_DATABASE=niro
DB_USERNAME=root
DB_PASSWORD=${DB_PASSWORD}
MYSQL_ROOT_PASSWORD=${DB_PASSWORD}

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
SESSION_PATH=/
SESSION_DOMAIN=null

BROADCAST_CONNECTION=reverb
FILESYSTEM_DISK=local
QUEUE_CONNECTION=database
CACHE_STORE=database

MAIL_MAILER=${MAIL_MAILER}
MAIL_SCHEME=null
MAIL_HOST=${MAIL_HOST}
MAIL_PORT=${MAIL_PORT}
MAIL_USERNAME=${MAIL_USERNAME}
MAIL_PASSWORD=${MAIL_PASSWORD}
MAIL_FROM_ADDRESS=${MAIL_FROM_ADDRESS}
MAIL_FROM_NAME=Niro

REVERB_APP_ID=${REVERB_APP_ID}
REVERB_APP_KEY=${REVERB_APP_KEY}
REVERB_APP_SECRET=${REVERB_APP_SECRET}
REVERB_HOST=${REVERB_DOMAIN}
REVERB_PORT=443
REVERB_SCHEME=https
REVERB_SERVER_HOST=0.0.0.0
REVERB_SERVER_PORT=8080

FIREBASE_PROJECT_ID=${FIREBASE_PROJECT_ID}
VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY}
VITE_FIREBASE_AUTH_DOMAIN=niro-f374d.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=niro-f374d
VITE_FIREBASE_STORAGE_BUCKET=niro-f374d.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=261131459851
VITE_FIREBASE_APP_ID=1:261131459851:web:d3a77e05e800e5a4c7d60e
VITE_FIREBASE_MEASUREMENT_ID=G-55179DR1C2

GOOGLE_GEMINI_API_KEY=${GOOGLE_GEMINI_API_KEY}
GOOGLE_GEMINI_PROJECT=${GOOGLE_GEMINI_PROJECT}
GOOGLE_GEMINI_MODEL=${GOOGLE_GEMINI_MODEL}
GOOGLE_GEMINI_ROUTER_MODEL=${GOOGLE_GEMINI_ROUTER_MODEL}
GOOGLE_GEMINI_KILL_SWITCH=${GOOGLE_GEMINI_KILL_SWITCH}

VITE_APP_NAME=Niro
VITE_URL=https://${FRONTEND_DOMAIN}
VITE_API_URL=https://${BACKEND_DOMAIN}/api
VITE_FULLCALENDAR_LICENSE_KEY=${VITE_FULLCALENDAR_LICENSE_KEY}
VITE_REVERB_APP_KEY=${REVERB_APP_KEY}
VITE_REVERB_HOST=${REVERB_DOMAIN}
VITE_REVERB_PORT=443
VITE_REVERB_SCHEME=https
EOF

chmod 600 "$TMP_FILE"
mv -f "$TMP_FILE" "$OUTPUT_FILE"
chmod 600 "$OUTPUT_FILE"

echo "Generated $OUTPUT_FILE (chmod 600)."
echo "  FRONTEND_DOMAIN=$FRONTEND_DOMAIN"
echo "  BACKEND_DOMAIN=$BACKEND_DOMAIN"
echo "  REVERB_DOMAIN=$REVERB_DOMAIN"
echo "  APP_KEY=<generated len=${#APP_KEY}>"
echo "  DB_PASSWORD=<generated len=${#DB_PASSWORD}>"
echo "  REVERB_APP_KEY=<generated len=${#REVERB_APP_KEY}>"
if [[ -z "$GOOGLE_GEMINI_API_KEY" ]]; then
  echo "WARNING: GOOGLE_GEMINI_API_KEY is empty. Add it to $OUTPUT_FILE or backend/.env and rerun." >&2
else
  echo "  GOOGLE_GEMINI_API_KEY=<loaded len=${#GOOGLE_GEMINI_API_KEY}>"
fi
