# cdc-consumer Dockerfile
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi
COPY index.js ./
ENV NODE_ENV=production
CMD ["node", "index.js"]