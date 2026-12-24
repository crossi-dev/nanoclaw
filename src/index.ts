import { App } from '@microsoft/teams.apps';

import { isAuthorized, parseAllowedIds, stripBotMention } from './inbound';
import { DEFAULT_QUESTION, runNanoclaw } from './nanoclaw';
import { load, save } from './store';

const app = new App();

// Conversation memory per user and chat, persisted to disk so it survives restarts.
type Turn = { role: 'user' | 'assistant'; content: string };
const conversations = load<Record<string, Turn[]>>('conversations.json', {});

// Fail-closed gate.
// ALLOWED_USER_IDS lists the Teams AAD object IDs permitted to use nanoclaw.
// An empty/unset list, or a missing CLIENT_ID, denies everyone by design —
// set it via Cloud Run env var before deploying (Secret Manager is not
// needed — user IDs are not secrets, but restricting access is mandatory
// because olk authenticates one shared Outlook account).
const ALLOWED = parseAllowedIds(process.env.ALLOWED_USER_IDS);

// Outlook access is handled by the olk CLI (its own auth), so the bot needs no
// per-user sign-in: every message goes straight to the agent.
app.on('message', async ({ activity, send, log }) => {
  const userId = activity.from?.aadObjectId ?? activity.from?.id;
  if (!userId) {
    await send('No pude identificarte. Probá de nuevo.');
    return;
  }

  if (!isAuthorized(userId, ALLOWED, process.env.CLIENT_ID)) {
    await send('No estás autorizado para usar nanoclaw.');
    return;
  }

  await send('Dame un segundo... 🤔');
  try {
    // Never store an empty turn: the Claude API rejects empty user messages, so
    // one image-only message would break every later request in this chat.
    const text = stripBotMention(activity.text ?? '', activity.entities, activity.recipient.id) || DEFAULT_QUESTION;
    // Keyed by chat as well as user: a draft can only be confirmed in the chat
    // that showed it, and private history does not leak into group chats.
    const sessionKey = `${activity.conversation.id}:${userId}`;
    const history = conversations[sessionKey] ?? [];
    const answer = await runNanoclaw(text, '', history, sessionKey);
    history.push({ role: 'user', content: text }, { role: 'assistant', content: answer });
    conversations[sessionKey] = history.slice(-40); // keep the last 20 exchanges
    save('conversations.json', conversations);
    await send(answer);
  } catch (err) {
    log.error(err);
    await send('Tuve un problema procesando eso. ¿Probás de nuevo en un toque?');
  }
});

app.start(process.env.PORT || 3978).catch(console.error);
