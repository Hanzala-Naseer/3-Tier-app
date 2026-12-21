#!/usr/bin/env bash
# Creates the MongoDB Secret once with a random alphanumeric password (never stored in Git).
# Idempotent: an existing Secret is left untouched so the database credentials stay stable.
set -euo pipefail
NS="${1:-task-manager}"
kubectl get namespace "$NS" >/dev/null 2>&1 || kubectl create namespace "$NS"
if kubectl -n "$NS" get secret mongodb-secret >/dev/null 2>&1; then
  echo "mongodb-secret already exists in namespace $NS (unchanged)"
else
  PASS="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24 || true)"
  kubectl -n "$NS" create secret generic mongodb-secret \
    --from-literal=MONGO_USERNAME=taskuser \
    --from-literal=MONGO_PASSWORD="$PASS"
  echo "mongodb-secret created in namespace $NS (password not displayed)"
fi
