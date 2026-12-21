# Task Management System — End-to-End DevSecOps on AWS EC2

An original three-tier **Task Management System** (React → Express → MongoDB) delivered through a complete
DevSecOps workflow on a **single AWS EC2 instance**: Terraform provisions the server, Ansible configures it,
Jenkins builds, tests, scans and deploys every commit to **K3s Kubernetes**, and Prometheus + Grafana monitor
the running system.

> Course project — *DevOps for Cloud Computing*, BS Software Engineering, COMSATS University Islamabad, Wah Campus.
> Student: **Hanzala Naseer**. See [Authorship](#authorship) for how the work was produced.

---

## 1. Architecture

```mermaid
flowchart LR
  dev[Developer\nGit push] --> gh[(GitHub\n3-Tier-app)]
  subgraph EC2["AWS EC2 m7i-flex.large · Ubuntu 24.04 · us-east-1 (provisioned by Terraform, configured by Ansible)"]
    jenkins[Jenkins\nSCM polling] -->|analysis| sonar[SonarQube + PostgreSQL]
    jenkins -->|fs / config / image scans| trivy[Trivy]
    jenkins -->|build| docker[Docker]
    jenkins -->|kubectl apply| k3s
    jenkins -->|E2E| selenium[Selenium + headless Chrome]
    subgraph k3s["K3s cluster"]
      ing[Traefik Ingress :80] --> fe[frontend x2\nnginx + React]
      ing -->|/api| be[backend x2\nExpress API]
      be --> db[(mongodb x1\nPVC 2Gi)]
      prom[Prometheus] -->|/metrics| be
      graf[Grafana] --> prom
    end
  end
  gh -->|poll every 2 min| jenkins
  docker -->|push| ghcr[(GitHub Container Registry)]
  ghcr -->|pull| k3s
  user[Browser] -->|HTTP :80| ing
  admin[Admin] -. SSH tunnel .-> jenkins & sonar & graf & prom
```

| Tier | Technology | Kubernetes object |
|------|------------|-------------------|
| Presentation | React 19 + Vite (JSX), served by NGINX (non-root, Alpine) | `Deployment/frontend` (2 replicas), `Service/frontend` |
| Application | Node.js 22, Express 5, Mongoose 9, prom-client | `Deployment/backend` (2 replicas), `Service/backend`, `ConfigMap`, `Secret` |
| Data | MongoDB 8.0 | `Deployment/mongodb` (Recreate), `PersistentVolumeClaim` (local-path), `NetworkPolicy` |

Only port 80 (application) and 22 (SSH, restricted to the administrator's IP) are open in the security group.
Jenkins, SonarQube, Prometheus and Grafana are reached only through an SSH tunnel.

## 2. Application features

- Create, view, edit and delete tasks (title, description, status, priority, created/updated timestamps).
- Mark tasks completed/pending, filter by status, live counters (total / completed / pending).
- Client- and server-side validation with clear messages; loading and empty states.
- Health (`/healthz`), readiness (`/readyz`, reports the DB connection) and Prometheus metrics (`/metrics`).
- Returns **503** (retryable) instead of 500 while MongoDB is unavailable and reconnects automatically.

### REST API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tasks?status=pending\|completed` | List tasks (newest first) |
| GET | `/api/tasks/stats` | `{ total, completed, pending }` |
| GET | `/api/tasks/:id` | Get one task |
| POST | `/api/tasks` | Create (`title` 3–100 chars required, `description` ≤ 500, `priority` low/medium/high, `status`) |
| PUT | `/api/tasks/:id` | Partial update |
| DELETE | `/api/tasks/:id` | Delete (204) |

## 3. DevSecOps toolchain

| Tool | Role in this project | Where |
|------|---------------------|-------|
| Git / GitHub | Source control; every push is picked up by Jenkins | this repository |
| AWS | One EC2 m7i-flex.large (2 vCPU, 8 GB), 50 GB gp3, default VPC, budget alerts | `terraform/` |
| Terraform | Provisions key pair, security group and EC2 instance (IMDSv2, encrypted disk) | `terraform/*.tf` |
| Ansible | Installs and configures Docker, Java, Jenkins (Configuration-as-Code), K3s, Helm, SonarQube, Trivy, Chrome/Selenium, Prometheus/Grafana | `ansible/setup.yml` |
| Docker | Multi-stage, non-root images for frontend and backend | `*/Dockerfile` |
| GHCR | Private registry for `task-manager-backend` / `task-manager-frontend` | `ghcr.io/hanzala-naseer/...` |
| Kubernetes (K3s) | Runs the three tiers with probes, limits, rolling updates, PVC, NetworkPolicy, Ingress | `kubernetes/` |
| Jenkins | 13-stage declarative pipeline, SCM polling, no concurrent builds | `Jenkinsfile` |
| SonarQube | Static analysis + custom quality gate "DevSecOps Gate" (blocks the pipeline) | `sonar-project.properties` |
| Trivy | Dependency/secret scan, IaC/Dockerfile/K8s config scan, image scans (gate: fixable HIGH/CRITICAL) | `Jenkinsfile`, `.trivyignore` |
| Selenium | 12 headless-Chrome E2E tests against the deployed app | `selenium-tests/` |
| Prometheus | Scrapes backend metrics (ServiceMonitor), node-exporter, kubelet/cAdvisor, kube-state-metrics | `monitoring/`, `kubernetes/07-servicemonitor.yaml` |
| Grafana | 16-panel "Task Manager" dashboard + bundled Kubernetes/node dashboards | `monitoring/grafana-dashboard-task-manager.yaml` |

## 4. CI/CD pipeline (`Jenkinsfile`)

1. **Checkout** – image tag `<build>-<short sha>`.
2. **Install Dependencies** – `npm ci` for backend and frontend (inside `node:22` containers).
3. **Unit & API Tests** – `node:test` + Supertest against a throw-away MongoDB container; JUnit + LCOV coverage; frontend lint and build.
4. **SonarQube Analysis** – sonar-scanner with coverage.
5. **Quality Gate** – `waitForQualityGate abortPipeline: true` (webhook from SonarQube).
6. **Trivy Filesystem Scan** – dependencies + secrets, and IaC/Dockerfile/Kubernetes misconfiguration; fails on HIGH/CRITICAL.
7. **Build Docker Images** – frontend and backend.
8. **Trivy Image Scan** – fails on fixable HIGH/CRITICAL vulnerabilities.
9. **Push to GHCR** – only images that passed every gate.
10. **Deploy to Kubernetes (K3s)** – namespace, pull secret, generated MongoDB secret, manifests with the new tag.
11. **Verify Rollout** – `kubectl rollout status` + HTTP checks through the Ingress.
12. **Selenium E2E Tests** – pytest + HTML/JUnit reports and screenshots.
13. **Post** – archive test, coverage, Trivy and Selenium reports; prune dangling images.

Triggering: **SCM polling every 2 minutes**. A GitHub webhook was not used because Jenkins is deliberately not exposed to the internet (it is only reachable through an SSH tunnel).

### Security and quality gates

| Gate | Condition that fails the build |
|------|--------------------------------|
| Tests | any failing backend test or Selenium test |
| SonarQube "DevSecOps Gate" | new issues > 0, security/reliability rating worse than A, coverage < 70 % (new code < 80 %), duplication > 5 % (new > 3 %), unreviewed hotspots |
| Trivy fs | HIGH/CRITICAL fixable vulnerability or any secret in the source tree |
| Trivy config | HIGH/CRITICAL misconfiguration in Terraform, Dockerfiles or Kubernetes manifests |
| Trivy image | fixable HIGH/CRITICAL vulnerability in either image |

The gates caught real problems during the project (three unhandled-promise bugs, a missing `USER` in a Dockerfile,
a HIGH busybox CVE and four CRITICAL nginx CVEs); each was fixed in code rather than by weakening the gate.
One accepted risk is documented in [`.trivyignore`](.trivyignore): unrestricted **egress** in the security group (AWS-0104),
which the server needs for package, image and vulnerability-database downloads.

## 5. Repository layout

```
backend/            Express API, Mongoose model, middleware, node:test suites, Dockerfile
frontend/           React + Vite UI, nginx config, Dockerfile
kubernetes/         namespace, configmap, mongodb (PVC), backend, frontend, ingress, networkpolicy, servicemonitor
terraform/          EC2 + security group + key pair; iam/ least-privilege policy; budget/ budget definition
ansible/            setup.yml playbook, Jenkins JCasC and SonarQube compose templates
selenium-tests/     pytest + Selenium E2E suite
monitoring/         kube-prometheus-stack values, Grafana dashboard
scripts/            secret creation, inventory generation, traffic generator, build trigger
Jenkinsfile         the CI/CD pipeline
sonar-project.properties, .trivyignore, .env.example
```

## 6. How to reproduce

**Prerequisites (control machine / WSL):** AWS CLI v2 with a restricted IAM profile, Terraform ≥ 1.6, Ansible ≥ 2.16, an SSH key pair.

```bash
# 1. Provision (cost: ~0.106 USD/hour while running)
cd terraform
cp terraform.tfvars.example terraform.tfvars      # set admin_cidr to <your-ip>/32
terraform init && terraform fmt && terraform validate
terraform plan -out tfplan && terraform apply tfplan
terraform output

# 2. Configure the server
cd ..
scripts/gen-inventory.sh                           # writes ansible/inventory.ini + SSH config (incl. tunnel)
cd ansible && ansible all -m ping && ansible-playbook setup.yml

# 3. Give Jenkins a GHCR token (write:packages) without printing it, then re-run the playbook
#    file: /etc/devsecops/secrets/ghcr-token (root:jenkins 0640)

# 4. Open the admin UIs through the tunnel
ssh -fN devsecops-tunnel
#   Jenkins    http://localhost:18080     SonarQube  http://localhost:19000
#   Grafana    http://localhost:13000     Prometheus http://localhost:19090
```

Push a commit to `main` (or run `scripts/trigger-build.sh` on the server): Jenkins builds, scans and deploys it.
The application is then available at `http://<EC2 public IP>/`.

### Local development (optional)

```bash
cp .env.example .env                 # fill in a local MongoDB URI
cd backend && npm ci && npm test     # CRUD suite runs only when MONGO_URI is set
cd ../frontend && npm ci && npm run dev
```

### Monitoring and demo helpers

```bash
scripts/generate-traffic.sh http://localhost 300      # real traffic incl. 400/404 responses
kubectl delete pod -n task-manager -l app=backend --wait=false   # self-healing demo
kubectl get pods -n task-manager -w
```

## 7. Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| `kubectl` permission denied on `/etc/rancher/k3s/k3s.yaml` | use `KUBECONFIG=$HOME/.kube/config` (the playbook sets it for `ubuntu` and `jenkins`) |
| Quality Gate stage waits forever | SonarQube webhook must point to `http://172.17.0.1:8080/sonarqube-webhook/` and that address must be allowed (`sonar.validateWebhooks.allowedAddresses`) |
| Push to GHCR: `Could not find credentials entry 'ghcr-creds'` | token file missing; add it and re-run `ansible-playbook setup.yml` |
| Ingress returns `no available server` | backend pods not Ready — check `/readyz` and MongoDB status |
| Jest tests fail with "Missing required sub-document 'driver'" | the project uses Node's built-in test runner instead of Jest for this reason |
| Admin UI unreachable | restart the tunnel: `ssh -fN devsecops-tunnel` |

## 8. Known limitations

- **Single node**: K3s runs on one EC2 instance, so there is no high availability across servers. Pod replicas protect against pod failure only, and MongoDB is a single replica.
- Jenkins, SonarQube, K3s and the monitoring stack share 8 GB of RAM (Java heaps limited, 4 GB swap); builds run one at a time.
- HTTP only (no domain / TLS certificate) to avoid extra cost.
- SonarQube Community Build does not include injection (taint) analysis.
- Prometheus retention is limited to 3 days / 2 GB.

## Authorship

The application code, infrastructure code, pipeline and documentation in this repository are **original work created for this course project**. No third-party application repository was reused. Hanzala Naseer directed the project, made the design and approval decisions (scope, budget, AWS account, repository), and performed the authentication steps (AWS sign-in, IAM access-key creation, GitHub and GHCR token authorisation). The code was written and the commands executed with the assistance of an AI coding agent (Claude Code); all builds, scans, tests and deployments shown in the evidence were genuinely executed on the project's AWS EC2 instance. Open-source tools are used under their own licences.

## License

[MIT](LICENSE) © 2026 Hanzala Naseer

