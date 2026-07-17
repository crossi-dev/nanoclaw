import { App } from '@microsoft/teams.apps';

import { runNanoclaw } from './nanoclaw';
import { load, save } from './store';

const app = new App();

// Per-user conversation memory, persisted to disk so it survives restarts.
type Turn = { role: 'user' | 'assistant'; content: string };
const conversations = load<Record<string, Turn[]>>('conversations.json', {});

// Single-user fail-closed gate.
// ALLOWED_USER_IDS is a comma-separated list of Teams AAD object IDs that are
// permitted to use nanoclaw. An empty/unset list denies everyone by design —
// set it via Cloud Run env var before deploying (Secret Manager is not
// needed — user IDs are not secrets, but restricting access is mandatory
// because olk authenticates one shared Outlook account).
const ALLOWED = (process.env.ALLOWED_USER_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// Outlook access is handled by the olk CLI (its own auth), so the bot needs no
// per-user sign-in: every message goes straight to the agent.
app.on('message', async ({ activity, send, log }) => {
  const userId = activity.from?.aadObjectId ?? activity.from?.id;
  if (!userId) {
    await send('No pude identificarte. Probá de nuevo.');
    return;
  }

  if (ALLOWED.length === 0 || !ALLOWED.includes(userId)) {
    await send('No estás autorizado para usar nanoclaw.');
    return;
  }

  await send('Dame un segundo... 🤔');
  try {
    const text = activity.text ?? '';
    const history = conversations[userId] ?? [];
    const answer = await runNanoclaw(text, '', history, userId);
    history.push({ role: 'user', content: text }, { role: 'assistant', content: answer });
    conversations[userId] = history.slice(-40); // keep the last 20 exchanges
    save('conversations.json', conversations);
    await send(answer);
  } catch (err) {
    log.error(err);
    await send('Tuve un problema procesando eso. ¿Probás de nuevo en un toque?');
  }
});

app.start(process.env.PORT || 3978).catch(console.error);
