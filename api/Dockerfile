# API Dockerfile (Node.js app)
# This image builds and runs the Express server with TiDB + Kafka integration.
FROM node:20-slim

WORKDIR /app

# Install dependencies first to leverage Docker layer caching.
# We prefer reproducible installs with 'npm ci' when a lockfile exists.
COPY package*.json ./
RUN if [ -f package-lock.json ]; then \
      echo "Using npm ci"; npm ci --omit=dev; \
    else \
      echo "No lockfile found, using npm install"; npm install --omit=dev; \
    fi

# Copy the application source
COPY src ./src
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000
CMD ["node", "src/server.js"]