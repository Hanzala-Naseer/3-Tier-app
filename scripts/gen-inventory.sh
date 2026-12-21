#!/usr/bin/env bash
# Generates ansible/inventory.ini and an SSH config entry from Terraform outputs.
set -euo pipefail
cd "$(dirname "$0")/.."
IP=$(terraform -chdir=terraform output -raw public_ip)
cat > ansible/inventory.ini <<INV
[devsecops]
devsecops-server ansible_host=${IP} ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/haha.pem
INV
mkdir -p ~/.ssh && touch ~/.ssh/config && chmod 600 ~/.ssh/config
sed -i '/^# BEGIN devsecops/,/^# END devsecops/d' ~/.ssh/config
cat >> ~/.ssh/config <<CFG
# BEGIN devsecops
Host devsecops
  HostName ${IP}
  User ubuntu
  IdentityFile ~/.ssh/haha.pem
  IdentitiesOnly yes
  StrictHostKeyChecking accept-new
  ServerAliveInterval 30
# Admin dashboards are only reachable through this tunnel (not exposed in the security group)
Host devsecops-tunnel
  HostName ${IP}
  User ubuntu
  IdentityFile ~/.ssh/haha.pem
  IdentitiesOnly yes
  StrictHostKeyChecking accept-new
  ServerAliveInterval 30
  ExitOnForwardFailure yes
  LocalForward 18080 127.0.0.1:8080
  LocalForward 19000 127.0.0.1:9000
  LocalForward 13000 127.0.0.1:30300
  LocalForward 19090 127.0.0.1:30090
# END devsecops
CFG
echo "inventory.ini and ~/.ssh/config (Host devsecops, devsecops-tunnel) generated for ${IP}"
