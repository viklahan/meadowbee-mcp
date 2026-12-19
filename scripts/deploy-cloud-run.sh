#!/usr/bin/env bash
set -euo pipefail

# Deploy MeadowBee MCP to Google Cloud Run Free Tier in zero-login public mode
# Usage:
#   ./scripts/deploy-cloud-run.sh <GCP_PROJECT_ID> [REGION] [SERVICE_NAME]
#
# Example:
#   ./scripts/deploy-cloud-run.sh my-meadowbee-gcp-project us-central1 meadowbee-mcp

# Always deploy from the repo root (where the Dockerfile lives), no matter where this is run from.
# Without this, running from scripts/ uploads only scripts/ and Buildpacks fails with "no project files found".
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [[ ! -f Dockerfile ]]; then
  echo "ERROR: Dockerfile not found in $(pwd) — expected the meadowbee-mcp repo root." >&2
  exit 1
fi

PROJECT_ID="${1:-${GOOGLE_CLOUD_PROJECT:-}}"
REGION="${2:-us-central1}"
SERVICE_NAME="${3:-meadowbee-mcp}"

if [[ -z "${PROJECT_ID}" ]]; then
  echo "Usage: $0 <GCP_PROJECT_ID> [REGION=us-central1] [SERVICE_NAME=meadowbee-mcp]"
  exit 1
fi

echo "==> Deploying ${SERVICE_NAME} to Google Cloud Run (project=${PROJECT_ID}, region=${REGION})..."
echo "    Free-tier settings: min-instances=0, max-instances=3, memory=256Mi, MCP_PUBLIC_ONLY=true"

gcloud run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --source="." \
  --allow-unauthenticated \
  --min-instances=0 \
  --max-instances=3 \
  --cpu=1 \
  --memory=256Mi \
  --concurrency=40 \
  --timeout=30s \
  --set-env-vars="MCP_TRANSPORT=http,MCP_PUBLIC_ONLY=true,MCP_RATE_LIMIT_MAX=60,MCP_RATE_LIMIT_WINDOW_MS=60000"

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --format='value(status.url)')"

echo "==> Updating PUBLIC_BASE_URL to ${SERVICE_URL}..."
gcloud run services update "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --update-env-vars="PUBLIC_BASE_URL=${SERVICE_URL}" \
  --quiet

echo ""
echo "==> Verifying live endpoints..."
curl -fsS "${SERVICE_URL}/health"
echo ""
echo "Privacy Policy status: $(curl -s -o /dev/null -w '%{http_code}' "${SERVICE_URL}/privacy")"
echo "Connector Icon status: $(curl -s -o /dev/null -w '%{http_code}' "${SERVICE_URL}/icon.png")"
echo ""
echo "Ready for Anthropic Connectors Directory (claude.ai/directory/manage):"
echo "  MCP Server URL:     ${SERVICE_URL}/mcp"
echo "  Privacy Policy URL: ${SERVICE_URL}/privacy"
echo "  Connector Icon URL: ${SERVICE_URL}/icon.png"
