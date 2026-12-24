# Deploys nanoclaw to Cloud Run.
# Set GCP_PROJECT, GCS_BUCKET, and ALLOWED_USER_IDS before running.
$ErrorActionPreference = "Stop"

$project = $env:GCP_PROJECT   # e.g. "my-gcp-project-id"
$bucket  = $env:GCS_BUCKET    # e.g. "nanoclaw-data-my-project"
# Comma-separated Teams AAD object IDs. Sent with semicolons because gcloud splits
# --update-env-vars on commas; the bot accepts both.
$allowed = $env:ALLOWED_USER_IDS -replace '[,\s]+', ';'

if (-not $project) { throw "Set GCP_PROJECT env var first." }
if (-not $bucket)  { throw "Set GCS_BUCKET env var first." }
if (-not $allowed) { Write-Warning "ALLOWED_USER_IDS is empty - bot will deny all users." }

# Non-secret env vars only. ANTHROPIC_API_KEY, OLK_KEYRING_PASSWORD and
# CLIENT_SECRET are Secret-Manager-backed (see harden.ps1) — touching them here
# as literals fails with a type conflict. --update-env-vars merges, leaving the
# secret-backed vars and CLIENT_ID/TENANT_ID intact.
$vars = "DATA_DIR=/data,OLK_BIN=olk,OLK_CONFIG_DIR=/data/olk,ANTHROPIC_MODEL=claude-haiku-4-5-20251001,ALLOWED_USER_IDS=$allowed"

gcloud run deploy nanoclaw `
  --source . `
  --region us-central1 `
  --project $project `
  --allow-unauthenticated `
  --add-volume "name=data,type=cloud-storage,bucket=$bucket" `
  --add-volume-mount "volume=data,mount-path=/data" `
  --update-env-vars $vars `
  --memory 512Mi `
  --timeout 300
