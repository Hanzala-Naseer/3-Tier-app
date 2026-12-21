#!/usr/bin/env bash
# Triggers the Jenkins pipeline from the EC2 server using the admin password file (never printed).
set -euo pipefail
JOB="${1:-task-manager-pipeline}"
PASS=$(sudo cat /etc/devsecops/secrets/jenkins-admin-password)
JAR=$(mktemp)
CRUMB=$(curl -s -c "$JAR" -u "admin:$PASS" http://localhost:8080/crumbIssuer/api/json | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d["crumbRequestField"]+":"+d["crumb"])')
code=$(curl -s -o /dev/null -w "%{http_code}" -b "$JAR" -u "admin:$PASS" -H "$CRUMB" -X POST "http://localhost:8080/job/$JOB/build")
rm -f "$JAR"; unset PASS
echo "Trigger $JOB -> HTTP $code (201 = queued)"
