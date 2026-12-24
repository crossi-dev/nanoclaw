// Pure checks applied to every inbound Teams message before it reaches the
// agent. Kept free of SDK imports so they can be unit-tested directly.

// Commas, semicolons and whitespace all separate IDs. `gcloud --update-env-vars`
// splits on commas, so deploy.ps1 sends the list with semicolons.
export function parseAllowedIds(raw: string | undefined): string[] {
  return (raw ?? '').split(/[,;\s]+/).filter(Boolean);
}

// The Teams SDK validates the Bot Framework token only when it has a CLIENT_ID.
// Without one it accepts unauthenticated requests, and the sender's AAD ID is
// then whatever the caller wrote in the body. The allow-list means nothing in
// that state, so deny everyone.
export function isAuthorized(userId: string, allowed: string[], clientId: string | undefined): boolean {
  return Boolean(clientId) && allowed.includes(userId);
}

interface MentionLike {
  type: string;
  text?: string | null;
  mentioned?: { id?: string };
}

// In group chats and channels Teams sends "<at>nanoclaw</at> sí". Remove the
// bot's own mention so the confirmation check sees "sí"; keep other mentions.
export function stripBotMention(text: string, entities: readonly unknown[] | undefined, botId: string): string {
  let out = text;
  for (const entity of (entities ?? []) as MentionLike[]) {
    if (entity.type === 'mention' && entity.mentioned?.id === botId && entity.text) {
      out = out.replace(entity.text, '');
    }
  }
  return out.trim();
}
