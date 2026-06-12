# Re-adds the bot's Teams credentials (CLIENT_ID/SECRET/TENANT_ID) to the Cloud
# Run service so nanoclaw can authenticate to Bot Framework and reply in Teams.
# (olk handles Outlook; these creds handle Teams messaging — two separate things.)
# Set GCP_PROJECT before running.
$ErrorActionPreference = "Stop"

$project = $env:GCP_PROJECT
if (-not $project) { throw "Set GCP_PROJECT env var first." }

$envs = @{}
Get-Content .env | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { $envs[$matches[1]] = $matches[2] } }

gcloud run services update nanoclaw `
  --region us-central1 --project $project `
  --update-env-vars "CLIENT_ID=$($envs['CLIENT_ID']),TENANT_ID=$($envs['TENANT_ID'])" `
  --update-secrets "CLIENT_SECRET=nanoclaw-client-secret:latest"
