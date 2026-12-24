import { describe, expect, it } from 'vitest';

import { isAuthorized, parseAllowedIds, stripBotMention } from './inbound';

describe('parseAllowedIds', () => {
  it('returns an empty list when unset or blank', () => {
    expect(parseAllowedIds(undefined)).toEqual([]);
    expect(parseAllowedIds('')).toEqual([]);
    expect(parseAllowedIds(' , ')).toEqual([]);
  });

  it('splits on commas, semicolons and spaces', () => {
    expect(parseAllowedIds('a,b')).toEqual(['a', 'b']);
    expect(parseAllowedIds('a;b')).toEqual(['a', 'b']);
    expect(parseAllowedIds(' a , b ')).toEqual(['a', 'b']);
  });
});

describe('isAuthorized', () => {
  it('denies everyone when the list is empty', () => {
    expect(isAuthorized('user-1', [], 'client')).toBe(false);
  });

  it('allows only listed users', () => {
    expect(isAuthorized('user-1', ['user-1'], 'client')).toBe(true);
    expect(isAuthorized('user-2', ['user-1'], 'client')).toBe(false);
  });

  it('denies listed users when CLIENT_ID is missing, because the SDK then skips token validation', () => {
    expect(isAuthorized('user-1', ['user-1'], undefined)).toBe(false);
    expect(isAuthorized('user-1', ['user-1'], '')).toBe(false);
  });
});

describe('stripBotMention', () => {
  const bot = { type: 'mention', text: '<at>nanoclaw</at>', mentioned: { id: 'bot' } };
  const ana = { type: 'mention', text: '<at>Ana</at>', mentioned: { id: 'ana' } };

  it('leaves the confirmation word when the bot is mentioned', () => {
    expect(stripBotMention('<at>nanoclaw</at> sí', [bot], 'bot')).toBe('sí');
  });

  it('keeps mentions of other people', () => {
    expect(stripBotMention('<at>nanoclaw</at> escribile a <at>Ana</at>', [bot, ana], 'bot')).toBe(
      'escribile a <at>Ana</at>',
    );
  });

  it('handles messages without entities', () => {
    expect(stripBotMention(' hola ', undefined, 'bot')).toBe('hola');
  });
});
