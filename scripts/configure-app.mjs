// Configures the nanoclaw app registration WITHOUT the Entra portal:
// device-code sign-in (no authenticator) -> Graph token -> PATCH the app to
// add our localhost redirect URI + allow public client flows.
//
//   node -r dotenv/config scripts/configure-app.mjs
//
// Reads CLIENT_ID, TENANT_ID, OAUTH_REDIRECT_URI from .env.

const TENANT = process.env.TENANT_ID;
const APP_CLIENT_ID = process.env.CLIENT_ID; // our nanoclaw app to configure
const REDIRECT = process.env.OAUTH_REDIRECT_URI || 'http://localhost:3979/auth/callback';
// Microsoft Graph Command Line Tools — a first-party PUBLIC client that supports
// device code and can be granted Application.ReadWrite.All by a tenant admin.
const CLI_CLIENT = '14d82eec-204b-4c2f-b7e8-296a70dab67e';
const AUTHORITY = `https://login.microsoftonline.com/${TENANT}`;
const SCOPE = 'https://graph.microsoft.com/Application.ReadWrite.All offline_access';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function deviceCodeToken() {
  const dc = await (
    await fetch(`${AUTHORITY}/oauth2/v2.0/devicecode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLI_CLIENT, scope: SCOPE }),
    })
  ).json();

  console.log('\n================ PEGÁ ESTO ================');
  console.log(`1) Abrí: ${dc.verification_uri}`);
  console.log(`2) Código: ${dc.user_code}`);
  console.log('3) Iniciá sesión con tu cuenta Microsoft 365 y aceptá.');
  console.log('===========================================\n');

  const deadline = Date.now() + (dc.expires_in || 900) * 1000;
  let interval = (dc.interval || 5) * 1000;
  while (Date.now() < deadline) {
    await sleep(interval);
    const res = await fetch(`${AUTHORITY}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        client_id: CLI_CLIENT,
        device_code: dc.device_code,
      }),
    });
    const j = await res.json();
    if (res.ok) return j.access_token;
    if (j.error === 'authorization_pending') continue;
    if (j.error === 'slow_down') { interval += 5000; continue; }
    throw new Error(`device code failed: ${j.error} - ${j.error_description}`);
  }
  throw new Error('device code expired');
}

async function main() {
  if (!TENANT || !APP_CLIENT_ID) throw new Error('Faltan TENANT_ID o CLIENT_ID en .env');
  const token = await deviceCodeToken();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Find the app object id from its appId (client id).
  const found = await (
    await fetch(
      `https://graph.microsoft.com/v1.0/applications?$filter=appId eq '${APP_CLIENT_ID}'&$select=id,web,isFallbackPublicClient`,
      { headers },
    )
  ).json();
  const app = found.value?.[0];
  if (!app) throw new Error('No encontré la app por appId; ¿el usuario es dueño/admin?');

  const existing = app.web?.redirectUris || [];
  const redirectUris = existing.includes(REDIRECT) ? existing : [...existing, REDIRECT];

  const patch = await fetch(`https://graph.microsoft.com/v1.0/applications/${app.id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ web: { redirectUris }, isFallbackPublicClient: true }),
  });
  if (!patch.ok) throw new Error(`PATCH falló: ${patch.status} ${await patch.text()}`);

  console.log('OK ✅ App configurada: redirect URI agregado + public client habilitado.');
  console.log('redirectUris:', redirectUris.join(', '));
}

main().catch((e) => {
  console.error('ERROR:', e.message);
  process.exit(1);
});
