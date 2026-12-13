FROM dunglas/frankenphp:php8.4

WORKDIR /app

RUN install-php-extensions pdo_mysql pdo_pgsql gd intl zip opcache mbstring bcmath exif pcntl
RUN { \
      echo "memory_limit=512M"; \
      echo "upload_max_filesize=50M"; \
      echo "post_max_size=55M"; \
    } > /usr/local/etc/php/conf.d/niro.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

COPY backend/ /app
COPY .env /app/.env

RUN composer install --no-dev --optimize-autoloader --no-interaction

RUN mkdir -p \
      /app/storage/framework/sessions \
      /app/storage/framework/views \
      /app/storage/framework/cache/data \
      /app/storage/logs \
      /app/storage/app/public \
      /app/bootstrap/cache \
    && chmod -R 775 /app/storage /app/bootstrap/cache

COPY backend/Caddyfile.frankenphp /etc/caddy/Caddyfile
COPY backend/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

CMD ["/entrypoint.sh"]
