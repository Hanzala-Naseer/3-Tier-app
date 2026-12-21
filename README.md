# Task Management System — Three-Tier DevSecOps Project

An original, intentionally simple **three-tier Task Management System** built to demonstrate a complete
DevSecOps workflow on AWS for the course **DevOps for Cloud Computing**
(BS Software Engineering, COMSATS University Islamabad, Wah Campus).

| Tier | Technology | Folder |
|------|------------|--------|
| Presentation | React 19 + Vite (JavaScript/JSX, plain CSS) | `frontend/` |
| Application | Node.js + Express 5 REST API, Mongoose, prom-client | `backend/` |
| Data | MongoDB with persistent storage | `kubernetes/` |

## Features
- Create, view, edit and delete tasks (title, description, status, priority, timestamps)
- Mark tasks completed / pending, filter by status
- Total / completed / pending counters
- Client- and server-side validation with clear error messages; loading and empty states
- Health (`/healthz`), readiness (`/readyz`) and Prometheus metrics (`/metrics`) endpoints

## REST API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tasks?status=all\|pending\|completed` | List tasks (newest first) |
| GET | `/api/tasks/stats` | `{ total, completed, pending }` |
| GET | `/api/tasks/:id` | Get one task |
| POST | `/api/tasks` | Create task (`title` required, 3–100 chars) |
| PUT | `/api/tasks/:id` | Update any of `title`, `description`, `status`, `priority` |
| DELETE | `/api/tasks/:id` | Delete task (204) |

## Local development
```bash
# backend (needs a MongoDB; see .env.example)
cd backend && npm install && MONGO_URI=mongodb://localhost:27017/taskdb npm run dev
# frontend (proxies /api to http://localhost:5000)
cd frontend && npm install && npm run dev
# backend API tests with node:test + Supertest (CRUD suite runs when MONGO_URI is set)
cd backend && npm test
```

## DevSecOps implementation
The DevSecOps toolchain (Terraform, Ansible, Docker, K3s, Jenkins, SonarQube, Trivy, Selenium,
GHCR, Prometheus, Grafana on AWS EC2) is added in subsequent commits and documented below as it is implemented.

## Authorship
Application code written from scratch for this project (AI-assisted development with Claude Code,
directed by Hanzala Naseer). No third-party application code was reused.
