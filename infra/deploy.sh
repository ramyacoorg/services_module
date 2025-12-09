#!/usr/bin/env bash
set -euo pipefail

# Usage: ./infra/deploy.sh <env> <git_sha> "<allowed_origins_comma_separated>"
ENV=${1:-"qa"}
GIT_SHA=${2:-$(date +%s)}
ALLOWED_ORIGINS=${3:-""}
WORKDIR="/home/deploy/deployments/app"
IMAGE_TAG="app:${ENV}-${GIT_SHA}"
NEW_CONTAINER="app_new_${ENV}_${GIT_SHA}"
OLD_CONTAINER="app_service"
NGINX_WHITELIST_FILE="${WORKDIR}/infra/nginx_whitelist.conf"
HEALTH_TIMEOUT=${HEALTH_TIMEOUT:-60}  # seconds

echo "Deploy starting: env=${ENV} git=${GIT_SHA} allowed_origins=${ALLOWED_ORIGINS}"
cd "${WORKDIR}"

# 1) overwrite whitelist file
echo "Writing whitelist file..."
if [ -z "${ALLOWED_ORIGINS}" ]; then
  cat > "${NGINX_WHITELIST_FILE}" <<'EOF'
map $http_origin $allowed_origin {
    default 1;
    "" 1;
}
EOF
else
  echo "map \$http_origin \$allowed_origin {" > "${NGINX_WHITELIST_FILE}"
  echo "    default 0;" >> "${NGINX_WHITELIST_FILE}"
  echo "    \"\" 0;" >> "${NGINX_WHITELIST_FILE}"
  IFS=',' read -ra ORIGINS <<< "${ALLOWED_ORIGINS}"
  for o in "${ORIGINS[@]}"; do
    o_trimmed=$(echo "${o}" | xargs)
    if [ -n "${o_trimmed}" ]; then
      echo "    \"${o_trimmed}\" 1;" >> "${NGINX_WHITELIST_FILE}"
    fi
  done
  echo "}" >> "${NGINX_WHITELIST_FILE}"
fi
echo "Whitelist written to ${NGINX_WHITELIST_FILE}"

# 2) build the docker image
echo "Building Docker image ${IMAGE_TAG} ..."
docker build -t "${IMAGE_TAG}" .

# 3) run new container mapping host ephemeral port to container 10001
HOST_PORT=$(shuf -i 20000-40000 -n 1)
echo "Starting new container ${NEW_CONTAINER} -> host:${HOST_PORT}"
docker run -d --name "${NEW_CONTAINER}" -e NODE_ENV=production -p ${HOST_PORT}:10001 --env-file .env "${IMAGE_TAG}"

# 4) Poll container health (docker inspect .State.Health.Status or try http)
echo "Waiting up to ${HEALTH_TIMEOUT}s for container to become healthy..."
elapsed=0
interval=3
while [ ${elapsed} -lt ${HEALTH_TIMEOUT} ]; do
  sleep ${interval}
  elapsed=$((elapsed + interval))
  # check docker health
  status=$(docker inspect --format='{{.State.Health.Status}}' "${NEW_CONTAINER}" 2>/dev/null || echo "unknown")
  echo "Health status: ${status}"
  if [ "${status}" = "healthy" ]; then
    echo "Container healthy!"
    break
  fi
done

if [ "${status}" != "healthy" ]; then
  echo "New container failed healthcheck. Collect logs and rollback."
  echo "---- logs ----"
  docker logs --tail 200 "${NEW_CONTAINER}" || true
  docker rm -f "${NEW_CONTAINER}" || true
  exit 2
fi

# 5) Swap: stop old container and rename new container to app_service, map 10001 to host 127.0.0.1:10001
# To ensure nginx upstream continues to target 127.0.0.1:10001, we will stop old and start a small socat to forward the container port
# Simpler approach: run new container mapping to host 10001 (replace existing). But to avoid port conflict, do:
# stop old container (if any) and then re-run new container mapping host:10001 (rename)
if docker ps -a --format '{{.Names}}' | grep -q "^${OLD_CONTAINER}$"; then
  echo "Stopping old container ${OLD_CONTAINER} ..."
  docker stop "${OLD_CONTAINER}" || true
  docker rm -f "${OLD_CONTAINER}" || true
fi

# Stop new container and restart mapping to :10001 (so nginx upstream 127.0.0.1:10001 works)
echo "Recreating container to listen on 127.0.0.1:10001"
docker rm -f "${NEW_CONTAINER}" || true
docker run -d --name "${OLD_CONTAINER}" -e NODE_ENV=production -p 127.0.0.1:10001:10001 --env-file .env "${IMAGE_TAG}"

# 6) reload nginx
if docker ps --format '{{.Names}}' | grep -q "^nginx_proxy$"; then
  echo "Reloading nginx config..."
  docker exec nginx_proxy nginx -s reload || true
else
  echo "Starting nginx via docker-compose..."
  docker compose up -d nginx || true
fi

# 7) cleanup older images older than 24 hours (optional)
docker image prune -f --filter "until=24h" || true

echo "Deploy finished successfully: ${IMAGE_TAG}"
exit 0
