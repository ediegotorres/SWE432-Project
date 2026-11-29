FROM php:8.4-apache

RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq-dev postgresql-client \
 && docker-php-ext-install pdo_pgsql \
 && rm -rf /var/lib/apt/lists/* \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY public/ /var/www/html/
COPY src/ /var/www/src/
COPY schema.sql seed.sql /app/
COPY docker-entrypoint.sh /usr/local/bin/moviematch-entrypoint
RUN chmod +x /usr/local/bin/moviematch-entrypoint

ENV PORT=10000
EXPOSE 10000
ENTRYPOINT ["moviematch-entrypoint"]
CMD ["apache2-foreground"]
