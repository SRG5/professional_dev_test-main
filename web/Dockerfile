# Web Dockerfile (Nginx static site + reverse proxy to API)
# Serves index.html and proxies /api, /auth, /health to the 'api' service.
FROM nginx:1.27-alpine

# Nginx vhost config (reverse proxy rules)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static client (single file is enough for this assignment)
COPY index.html /usr/share/nginx/html/index.html

EXPOSE 80