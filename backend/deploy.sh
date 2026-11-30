#!/bin/bash

# ==============================================================================
# LoomiFlow EC2 Deployment Script
# ==============================================================================
# Usage: ./deploy.sh
#
# Prerequisites:
#   1. EC2 instance running at the host below with Docker installed.
#   2. SSH key in this directory (or set EC2_KEY_PATH).
#   3. Override any variable by creating a .env.deploy file next to this script.
# ==============================================================================

set -e

# --- Load overrides ---
if [ -f "$(dirname "$0")/.env.deploy" ]; then
  source "$(dirname "$0")/.env.deploy"
fi

# --- Defaults (overridden by .env.deploy) ---
EC2_HOST="${EC2_HOST:-16.176.133.150}"
EC2_USER="${EC2_USER:-ec2-user}"
EC2_KEY_PATH="${EC2_KEY_PATH:-loomiflow.pem}"
REMOTE_DIR="${REMOTE_DIR:-~/loomiflow}"

# Resolve key path relative to this script's directory
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
KEY="${SCRIPT_DIR}/${EC2_KEY_PATH}"

echo "🚀 Starting LoomiFlow Deployment to EC2 ($EC2_HOST)..."
echo "   User : $EC2_USER"
echo "   Key  : $KEY"
echo "   Dir  : $REMOTE_DIR"

# 1. Sync project files (exclude heavy/secret files)
echo ""
echo "📦 Syncing project files to EC2..."
rsync -avz \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude 'dist' \
  --exclude '.next' \
  --exclude '*.pem' \
  --exclude '.env' --exclude '.env.*' --exclude '.env.deploy' \
  -e "ssh -i $KEY -o StrictHostKeyChecking=no" \
  "$SCRIPT_DIR/../" \
  "$EC2_USER@$EC2_HOST:$REMOTE_DIR/"

# 2. Build and restart backend on EC2
echo ""
echo "⚙️  Building and restarting Docker containers on EC2..."
ssh -i "$KEY" -o StrictHostKeyChecking=no "$EC2_USER@$EC2_HOST" bash << EOF
  set -e
  cd $REMOTE_DIR

  echo "→ Rebuilding backend image..."
  docker-compose -f docker-compose.prod.yml build backend

  echo "→ Restarting backend container..."
  docker-compose -f docker-compose.prod.yml up -d --force-recreate backend

  echo "→ Waiting for backend to start..."
  sleep 8

  echo "→ Health check..."
  curl -sf http://localhost:8000/api/v1/health && echo "" || echo "⚠️  Health check failed — check logs: docker logs loomiflow-backend"

  echo "→ Cleaning up dangling images..."
  docker image prune -f

  echo "✅ Deployment complete!"
EOF

echo ""
echo "🎉 Done! Backend is live at https://whatsappapi.lfvs.in"
