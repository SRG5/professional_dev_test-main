FROM node:20-slim
WORKDIR /app

# Install deps first for better caching
COPY package*.json ./
# Prefer npm ci if lockfile exists; fallback to npm install
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

COPY consumer.js .

ENV NODE_ENV=production
CMD ["node", "consumer.js"]
