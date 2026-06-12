# Hardening: move plaintext secrets from Cloud Run env vars into GCP Secret
# Manager, then reference them as secrets (encrypted, access-controlled).
# Set GCP_PROJECT and GCP_COMPUTE_SA before running.
$ErrorActionPreference = "Continue"

$proj = $env:GCP_PROJECT
$sa   = $env:GCP_COMPUTE_SA   # e.g. "<project-number>-compute@developer.gserviceaccount.com"

if (-not $proj) { throw "Set GCP_PROJECT env var first." }
if (-not $sa)   { throw "Set GCP_COMPUTE_SA env var first." }

$envs = @{}
Get-Content .env | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { $envs[$matches[1]] = $matches[2] } }

function Ensure-Secret($name, $value) {
  $null = gcloud secrets describe $name --project $proj 2>$null
  if ($LASTEXITCODE -ne 0) {
    gcloud secrets create $name --project $proj --replication-policy=automatic
  }
  $value | gcloud secrets versions add $name --project $proj --data-file=-
  gcloud secrets add-iam-policy-binding $name --project $proj --member="serviceAccount:$sa" --role="roles/secretmanager.secretAccessor" | Out-Null
}

# OLK_KEYRING_PASSWORD must be in .env (gitignored); generate a strong random
# value locally and add it there if absent — never commit a default.
if (-not $envs.ContainsKey('OLK_KEYRING_PASSWORD')) {
  $rnd = [System.Web.Security.Membership]::GeneratePassword(32, 8)
  Add-Content .env "`nOLK_KEYRING_PASSWORD=$rnd"
  $envs['OLK_KEYRING_PASSWORD'] = $rnd
  Write-Host "Generated OLK_KEYRING_PASSWORD and appended to .env (gitignored)."
}

Ensure-Secret "nanoclaw-client-secret" $envs['CLIENT_SECRET']
Ensure-Secret "nanoclaw-anthropic-key" $envs['ANTHROPIC_API_KEY']
Ensure-Secret "nanoclaw-olk-keyring"   $envs['OLK_KEYRING_PASSWORD']

gcloud run services update nanoclaw --region us-central1 --project $proj `
  --remove-env-vars "CLIENT_SECRET,ANTHROPIC_API_KEY,OLK_KEYRING_PASSWORD" `
  --update-secrets "CLIENT_SECRET=nanoclaw-client-secret:latest,ANTHROPIC_API_KEY=nanoclaw-anthropic-key:latest,OLK_KEYRING_PASSWORD=nanoclaw-olk-keyring:latest"
