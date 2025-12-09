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
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO- --no-check-certificate http://localhost:10001/health || exit 1

CMD ["node", "src/server.js"]
