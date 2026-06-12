# One-off Cloud Run Job: runs `olk auth login` in the cloud (Linux file-backend),
# writing the encrypted token to the GCS volume at /data/olk.
# Set GCP_PROJECT, GCS_BUCKET, and NANOCLAW_IMAGE before running.
$ErrorActionPreference = "Continue"

$project = $env:GCP_PROJECT
$bucket  = $env:GCS_BUCKET
$image   = $env:NANOCLAW_IMAGE  # full image URI, e.g. us-central1-docker.pkg.dev/<project>/cloud-run-source-deploy/nanoclaw@sha256:<hash>

if (-not $project) { throw "Set GCP_PROJECT env var first." }
if (-not $bucket)  { throw "Set GCS_BUCKET env var first." }
if (-not $image)   { throw "Set NANOCLAW_IMAGE env var to the Cloud Run image URI." }

gcloud run jobs delete nanoclaw-olk-auth --region us-central1 --project $project --quiet 2>$null

gcloud run jobs create nanoclaw-olk-auth `
  --image $image `
  --region us-central1 --project $project `
  --command olk --args "auth,login" `
  --add-volume "name=data,type=cloud-storage,bucket=$bucket" `
  --add-volume-mount "volume=data,mount-path=/data" `
  --set-env-vars "OLK_CONFIG_DIR=/data/olk" `
  --set-secrets "OLK_KEYRING_PASSWORD=nanoclaw-olk-keyring:latest" `
  --task-timeout 600 --max-retries 0

gcloud run jobs execute nanoclaw-olk-auth --region us-central1 --project $project --async
