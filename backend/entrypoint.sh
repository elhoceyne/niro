#!/bin/sh

set -e

cd /app

mkdir -p \
  /app/storage/framework/sessions \
  /app/storage/framework/views \
  /app/storage/framework/cache/data \
  /app/storage/logs \
  /app/storage/app/public \
  /app/bootstrap/cache

chmod -R 775 /app/storage /app/bootstrap/cache

if [ -z "$APP_KEY" ]; then
  php artisan key:generate --force
fi

php artisan migrate --force
php artisan db:seed --force || true

if [ ! -f /app/storage/oauth-private.key ] || [ ! -f /app/storage/oauth-public.key ]; then
  php artisan passport:keys --force
fi
chmod 600 /app/storage/oauth-private.key /app/storage/oauth-public.key || true

HAS_PAT=$(php -r 'require "/app/vendor/autoload.php"; $app = require "/app/bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo \Illuminate\Support\Facades\DB::table("oauth_clients")->where("personal_access_client", true)->where("revoked", false)->count();' 2>/dev/null || echo 0)
if [ "${HAS_PAT:-0}" = "0" ]; then
  php artisan passport:client --personal --name="Niro Personal Access Client" --provider=users --no-interaction || true
fi

php artisan storage:link --relative || true
php artisan optimize:clear
php artisan optimize

exec frankenphp run --config /etc/caddy/Caddyfile --adapter caddyfile
