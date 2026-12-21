# ---- Stage 1: install production dependencies only ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- Stage 2: minimal runtime image ----
FROM node:22-alpine
LABEL org.opencontainers.image.source="https://github.com/Hanzala-Naseer/3-Tier-app" \
      org.opencontainers.image.description="Task Manager backend (Express REST API)"
ENV NODE_ENV=production \
    PORT=5000
WORKDIR /app
# npm/npx are not needed at runtime: removing them shrinks the image and its attack surface
# Pull patched OS packages (e.g. busybox fixes) on top of the base image
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* /usr/local/bin/yarn*
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:5000/healthz || exit 1
CMD ["node", "src/server.js"]
