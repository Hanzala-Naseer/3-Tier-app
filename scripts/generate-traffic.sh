#!/usr/bin/env bash
# Generates real HTTP traffic against the deployed app so Prometheus/Grafana have data to show.
# Usage: scripts/generate-traffic.sh [base_url] [iterations]
set -uo pipefail
BASE="${1:-http://localhost}"
N="${2:-60}"
for i in $(seq 1 "$N"); do
  id=$(curl -s -X POST "$BASE/api/tasks" -H 'Content-Type: application/json' \
       -d "{\"title\":\"TRAFFIC-$i load test\",\"priority\":\"low\"}" | sed -n 's/.*"_id":"\([a-f0-9]*\)".*/\1/p')
  curl -s -o /dev/null "$BASE/api/tasks"
  curl -s -o /dev/null "$BASE/api/tasks/stats"
  curl -s -o /dev/null "$BASE/api/tasks?status=pending"
  [ -n "$id" ] && curl -s -o /dev/null -X PUT "$BASE/api/tasks/$id" -H 'Content-Type: application/json' -d '{"status":"completed"}'
  curl -s -o /dev/null -X POST "$BASE/api/tasks" -H 'Content-Type: application/json' -d '{"title":"x"}'   # 400 validation error
  curl -s -o /dev/null "$BASE/api/tasks/000000000000000000000000"                                         # 404
  [ -n "$id" ] && curl -s -o /dev/null -X DELETE "$BASE/api/tasks/$id"
  sleep 0.5
done
echo "Generated traffic: $N iterations against $BASE"
