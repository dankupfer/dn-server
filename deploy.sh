#!/bin/bash

# Exit on first error
set -e

echo "Building Docker image..."
docker build -t dn-server .

echo "Tagging image..."
docker tag dn-server gcr.io/dankupfer-dn-server/dn-server

echo "Pushing image to GCR..."
docker push gcr.io/dankupfer-dn-server/dn-server

echo "Deploying to Google Cloud Run..."
# --max-instances=1 is load-bearing: flag-control keeps its state in memory, so a
# second instance would serve a different variant to the phone than the control page shows.
# --project is explicit on purpose: without it gcloud uses whatever project the CLI
# is currently pointed at (e.g. lv-notas), which cannot pull this image from
# dankupfer-dn-server's registry and fails with a 403.
gcloud run deploy dn-server \
  --image gcr.io/dankupfer-dn-server/dn-server \
  --project dankupfer-dn-server \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --max-instances=1 \
  --set-secrets=CLAUDE_API_KEY=claude-api-key:latest,GEMINI_API_KEY=gemini-api-key:latest \
  --env-vars-file env.yaml

echo "Deployment completed successfully!"