pipeline {
    agent any

    environment {
        REGISTRY   = 'registry.rentflow.local/aksp'
        IMAGE_TAG  = "v1.0.${env.BUILD_NUMBER}"
        KUBE_NS    = 'rentflow'
    }

    stages {
        stage('1. Checkout SCM (Git)') {
            steps {
                checkout scm
            }
        }

        stage('2. Integration Tests (TypeScript / GraphQL)') {
            steps {
                sh 'node --no-warnings --experimental-strip-types --test tests/mvp.test.ts'
            }
        }

        stage('3. Build & Push Docker Images') {
            steps {
                sh """
                    docker build -t ${REGISTRY}/rentflow-gateway:${IMAGE_TAG} .
                    docker push ${REGISTRY}/rentflow-gateway:${IMAGE_TAG}
                """
            }
        }

        stage('4. Deploy to Kubernetes Cluster') {
            steps {
                sh """
                    kubectl apply -f k8s/namespace.yaml
                    kubectl apply -n ${KUBE_NS} -f k8s/mongodb-statefulset.yaml
                    kubectl apply -n ${KUBE_NS} -f k8s/microservices.yaml
                    kubectl apply -n ${KUBE_NS} -f k8s/api-gateway-ingress.yaml
                    kubectl apply -n ${KUBE_NS} -f k8s/hpa.yaml
                    kubectl rollout status -n ${KUBE_NS} deployment/api-gateway --timeout=120s
                """
            }
        }
    }

    post {
        always {
            echo "Jenkins CI/CD pipeline finished with status: ${currentBuild.currentResult}"
        }
    }
}
