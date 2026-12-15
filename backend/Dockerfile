FROM dunglas/frankenphp:php8.4

WORKDIR /app

RUN install-php-extensions pdo_mysql pdo_pgsql gd intl zip opcache mbstring bcmath exif pcntl
RUN { \
      echo "memory_limit=256M"; \
      echo "upload_max_filesize=250M"; \
      echo "post_max_size=260M"; \
      echo "opcache.enable=1"; \
      echo "opcache.memory_consumption=64"; \
      echo "opcache.interned_strings_buffer=8"; \
      echo "opcache.max_accelerated_files=8000"; \
      echo "opcache.validate_timestamps=0"; \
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
