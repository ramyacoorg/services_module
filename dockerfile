# Dockerfile
FROM node:20-alpine AS builder
WORKDIR /usr/src/app

# install deps
COPY package*.json ./
RUN npm ci --qa

# copy source
COPY . .

# default to production env (can be overridden)
ENV NODE_ENV=qa
EXPOSE 10001

# healthcheck: ensure your app exposes /health and returns 200
# Install curl if not already present
RUN apk add --no-cache curl

# Healthcheck
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://0.0.0.0:10001/health || exit 1



CMD ["node", "src/server.js"]
