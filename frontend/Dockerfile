# ---- Stage 1: build static assets with Vite ----
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# ---- Stage 2: serve with Alpine's patched NGINX package, as non-root (uid 100) on port 8080 ----
# (nginx-unprivileged:stable-alpine shipped nginx 1.30.6 with fixable CRITICAL CVEs flagged by Trivy)
FROM alpine:3.25
LABEL org.opencontainers.image.source="https://github.com/Hanzala-Naseer/3-Tier-app" \
      org.opencontainers.image.description="Task Manager frontend (React + Vite static build)"
RUN apk upgrade --no-cache && apk add --no-cache nginx && rm -f /etc/nginx/http.d/default.conf
COPY nginx-main.conf /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/http.d/default.conf
COPY --from=build --chown=100:101 /app/dist /usr/share/nginx/html
USER 100:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/nginx-health || exit 1
CMD ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
