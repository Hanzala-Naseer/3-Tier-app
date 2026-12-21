// End-to-end DevSecOps pipeline for the Task Management System (runs on the single EC2 Jenkins node).
pipeline {
    agent any

    options {
        disableConcurrentBuilds()          // single 8 GB node: never run two heavy builds at once
        timestamps()
        timeout(time: 60, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15'))
    }

    triggers {
        pollSCM('H/2 * * * *')             // Jenkins is not exposed to the internet, so GitHub webhooks cannot reach it
    }

    environment {
        REGISTRY       = 'ghcr.io/hanzala-naseer'
        BACKEND_IMAGE  = "${REGISTRY}/task-manager-backend"
        FRONTEND_IMAGE = "${REGISTRY}/task-manager-frontend"
        K8S_NAMESPACE  = 'task-manager'
        NODE_ALPINE    = 'node:22-alpine'
        NODE_SLIM      = 'node:22-slim'
        TRIVY_CACHE_DIR = '/var/lib/jenkins/.cache/trivy'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_SHORT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_SHORT}"
                    env.NODE_IP   = sh(script: "hostname -I | awk '{print \$1}'", returnStdout: true).trim()
                }
                sh 'rm -rf reports && mkdir -p reports && git log -1 --pretty="%h %an %s"'
                echo "Image tag: ${env.IMAGE_TAG}"
            }
        }

        stage('Install Dependencies') {
            steps {
                sh '''
                  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$WORKSPACE:$WORKSPACE" -w "$WORKSPACE/backend" $NODE_ALPINE npm ci --no-audit --no-fund
                  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$WORKSPACE:$WORKSPACE" -w "$WORKSPACE/frontend" $NODE_SLIM npm ci --no-audit --no-fund
                '''
            }
        }

        stage('Unit & API Tests') {
            steps {
                sh '''
                  NET="ci-net-$BUILD_NUMBER"; DB="ci-mongo-$BUILD_NUMBER"
                  docker network create "$NET"
                  docker run -d --name "$DB" --network "$NET" mongo:8.0 --wiredTigerCacheSizeGB 0.25
                  for i in $(seq 1 30); do
                    docker exec "$DB" mongosh --quiet --eval 'db.runCommand({ping:1}).ok' 2>/dev/null | grep -q 1 && break
                    sleep 2
                  done
                  # Backend: node:test + Supertest API tests (validation + CRUD against a real ephemeral MongoDB)
                  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp --network "$NET" \
                    -e NODE_ENV=test -e MONGO_URI="mongodb://$DB:27017/taskdb_test" \
                    -v "$WORKSPACE:$WORKSPACE" -w "$WORKSPACE/backend" $NODE_ALPINE npm test
                  # node:test writes lcov paths relative to backend/; make them absolute for SonarQube
                  sed -i "s#^SF:#SF:$WORKSPACE/backend/#" backend/coverage/lcov.info
                  # Frontend: static analysis + production build
                  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$WORKSPACE:$WORKSPACE" -w "$WORKSPACE/frontend" $NODE_SLIM \
                    sh -c 'npm run lint && npm run build'
                '''
            }
            post {
                always {
                    sh 'docker rm -f "ci-mongo-$BUILD_NUMBER" >/dev/null 2>&1 || true; docker network rm "ci-net-$BUILD_NUMBER" >/dev/null 2>&1 || true'
                    junit allowEmptyResults: false, testResults: 'backend/reports/backend-junit.xml'
                }
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('sonarqube') {
                    sh '''
                      docker run --rm --network host -u "$(id -u):$(id -g)" \
                        -e SONAR_HOST_URL="$SONAR_HOST_URL" -e SONAR_TOKEN="$SONAR_AUTH_TOKEN" \
                        -e SONAR_USER_HOME="$WORKSPACE/.sonar" \
                        -v "$WORKSPACE:$WORKSPACE" -w "$WORKSPACE" sonarsource/sonar-scanner-cli:latest \
                        -Dsonar.projectBaseDir="$WORKSPACE" -Dsonar.projectVersion="$IMAGE_TAG"
                    '''
                }
            }
        }

        stage('Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Trivy Filesystem Scan') {
            steps {
                sh '''
                  # Full reports (all severities) for evidence
                  trivy fs --cache-dir "$TRIVY_CACHE_DIR" --scanners vuln,secret,misconfig --format json -o reports/trivy-fs.json .
                  trivy fs --cache-dir "$TRIVY_CACHE_DIR" --scanners vuln,secret,misconfig --format table -o reports/trivy-fs.txt .
                  trivy config --cache-dir "$TRIVY_CACHE_DIR" --format table -o reports/trivy-config.txt .
                  # Security gate: fail on fixable HIGH/CRITICAL dependency vulnerabilities or any leaked secret
                  trivy fs --cache-dir "$TRIVY_CACHE_DIR" --scanners vuln,secret --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 --skip-dirs .sonar .
                  # Security gate: fail on HIGH/CRITICAL misconfigurations in Dockerfiles, Kubernetes and Terraform
                  trivy config --cache-dir "$TRIVY_CACHE_DIR" --severity HIGH,CRITICAL --exit-code 1 .
                '''
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                  docker build --pull -t "$BACKEND_IMAGE:$IMAGE_TAG" -t "$BACKEND_IMAGE:latest" backend
                  docker build --pull -t "$FRONTEND_IMAGE:$IMAGE_TAG" -t "$FRONTEND_IMAGE:latest" frontend
                  docker images | grep task-manager
                '''
            }
        }

        stage('Trivy Image Scan') {
            steps {
                sh '''
                  for IMG in "$BACKEND_IMAGE:$IMAGE_TAG" "$FRONTEND_IMAGE:$IMAGE_TAG"; do
                    NAME=$(echo "$IMG" | sed 's#.*/##; s#:.*##')
                    trivy image --cache-dir "$TRIVY_CACHE_DIR" --format json -o "reports/trivy-image-$NAME.json" "$IMG"
                    trivy image --cache-dir "$TRIVY_CACHE_DIR" --format table -o "reports/trivy-image-$NAME.txt" "$IMG"
                    # Security gate: block images with fixable HIGH/CRITICAL vulnerabilities
                    trivy image --cache-dir "$TRIVY_CACHE_DIR" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 "$IMG"
                  done
                '''
            }
        }

        stage('Push to GHCR') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'ghcr-creds', usernameVariable: 'GHCR_USER', passwordVariable: 'GHCR_TOKEN')]) {
                    sh '''
                      echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin
                      for IMG in "$BACKEND_IMAGE" "$FRONTEND_IMAGE"; do
                        docker push "$IMG:$IMAGE_TAG"
                        docker push "$IMG:latest"
                      done
                      docker logout ghcr.io
                    '''
                }
            }
        }

        stage('Deploy to Kubernetes (K3s)') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'ghcr-creds', usernameVariable: 'GHCR_USER', passwordVariable: 'GHCR_TOKEN')]) {
                    sh '''
                      kubectl apply -f kubernetes/00-namespace.yaml
                      kubectl -n "$K8S_NAMESPACE" create secret docker-registry ghcr-pull --docker-server=ghcr.io \
                        --docker-username="$GHCR_USER" --docker-password="$GHCR_TOKEN" --dry-run=client -o yaml | kubectl apply -f -
                    '''
                }
                sh '''
                  bash scripts/create-k8s-secrets.sh "$K8S_NAMESPACE"
                  rm -rf rendered && mkdir rendered
                  for f in kubernetes/*.yaml; do sed "s#IMAGE_TAG#$IMAGE_TAG#g" "$f" > "rendered/$(basename "$f")"; done
                  kubectl apply -f rendered/
                '''
            }
        }

        stage('Verify Rollout') {
            steps {
                sh '''
                  kubectl -n "$K8S_NAMESPACE" rollout status deployment/mongodb  --timeout=300s
                  kubectl -n "$K8S_NAMESPACE" rollout status deployment/backend  --timeout=300s
                  kubectl -n "$K8S_NAMESPACE" rollout status deployment/frontend --timeout=300s
                  kubectl -n "$K8S_NAMESPACE" get deploy,pods,svc,ingress,pvc -o wide | tee reports/k8s-status.txt
                  # Application readiness through the Ingress: frontend page and API -> MongoDB round trip
                  for i in $(seq 1 20); do curl -fsS "http://$NODE_IP/api/tasks/stats" && break; sleep 3; done
                  curl -fsS "http://$NODE_IP/" | grep -q "Task Manager"
                  curl -fsS "http://$NODE_IP/api/tasks/stats" | tee reports/api-smoke.json
                '''
            }
        }

        stage('Selenium E2E Tests') {
            steps {
                sh '''
                  BASE_URL="http://$NODE_IP" SCREENSHOT_DIR="reports/selenium-screenshots" \
                  /opt/selenium-venv/bin/pytest selenium-tests -v \
                    --junitxml=reports/selenium-junit.xml --html=reports/selenium-report.html --self-contained-html
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'reports/selenium-junit.xml'
            archiveArtifacts allowEmptyArchive: true, artifacts: 'reports/**, backend/reports/**, backend/coverage/lcov-report/**'
            sh 'docker image prune -f >/dev/null 2>&1 || true'
        }
        success {
            echo "Deployed ${env.IMAGE_TAG} to K3s namespace ${env.K8S_NAMESPACE}: http://<EC2_PUBLIC_IP>/"
        }
    }
}
