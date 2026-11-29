#!/bin/sh
set -eu

: "${DATABASE_URL:?Set DATABASE_URL to a PostgreSQL connection URL}"
sed -i "s/^Listen 80$/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# PostgreSQL may need a few seconds to become available on a fresh deployment.
attempt=1
until psql "$DATABASE_URL" -q -1 -v ON_ERROR_STOP=1 -f /app/schema.sql -f /app/seed.sql; do
    if [ "$attempt" -ge 12 ]; then
        echo "Could not initialize MovieMatch's database." >&2
        exit 1
    fi
    attempt=$((attempt + 1))
    sleep 3
done

exec docker-php-entrypoint "$@"
