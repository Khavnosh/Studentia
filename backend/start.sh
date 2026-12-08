#!/bin/sh
set -e

# Start Next.js standalone server on internal port 3000
node server.js &

# Configure Nginx to listen on the Render-assigned PORT (default 10000)
LISTEN_PORT="${PORT:-10000}"
sed "s/LISTEN_PORT/${LISTEN_PORT}/g" /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf

# Start Nginx in foreground (proxies to Next.js)
exec nginx -g 'daemon off;'
