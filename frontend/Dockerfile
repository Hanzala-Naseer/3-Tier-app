# ---- Stage 1: build static assets with Vite ----
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# ---- Stage 2: serve with unprivileged NGINX (runs as non-root on port 8080) ----
FROM nginxinc/nginx-unprivileged:stable-alpine
LABEL org.opencontainers.image.source="https://github.com/Hanzala-Naseer/3-Tier-app" \
      org.opencontainers.image.description="Task Manager frontend (React + Vite static build)"
# Pull patched OS packages on top of the base image (needs root briefly), then drop back to uid 101
USER root
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# nginx-unprivileged already runs as uid 101; declared explicitly so it is enforced and visible to scanners
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/nginx-health || exit 1
