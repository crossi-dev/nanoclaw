// Unit tests for the confirmation-gate classifier used before executing any
// write tool (send_mail / create_event). This gate is security-relevant: the
// user's Teams message is the ONLY source of confirmation, so the classifier
// must not accidentally treat unrelated text as "yes".

import { describe, expect, it } from 'vitest';

import { isAffirmative, isNegative, normalize } from './nanoclaw';

describe('normalize', () => {
  it('trims surrounding whitespace', () => {
    expect(normalize('  hola  ')).toBe('hola');
  });

  it('lowercases mixed-case input', () => {
    expect(normalize('SI')).toBe('si');
    expect(normalize('Dale')).toBe('dale');
  });

  it('strips diacritics (accented vowels become plain)', () => {
    expect(normalize('sí')).toBe('si');
    expect(normalize('enviá')).toBe('envia');
    expect(normalize('pará')).toBe('para');
  });

  it('returns an empty string for empty input', () => {
    expect(normalize('')).toBe('');
  });

  it('returns an empty string for whitespace-only input', () => {
    expect(normalize('   ')).toBe('');
  });
});

describe('isAffirmative', () => {
  it('accepts known affirmative words regardless of case', () => {
    expect(isAffirmative('si')).toBe(true);
    expect(isAffirmative('SI')).toBe(true);
    expect(isAffirmative('Sí')).toBe(true);
    expect(isAffirmative('yes')).toBe(true);
    expect(isAffirmative('dale')).toBe(true);
    expect(isAffirmative('confirmo')).toBe(true);
  });

  it('accepts affirmative words with surrounding whitespace', () => {
    expect(isAffirmative('  dale  ')).toBe(true);
  });

  it('accepts multi-word affirmatives exactly', () => {
    expect(isAffirmative('send it')).toBe(true);
  });

  it('rejects negative words', () => {
    expect(isAffirmative('no')).toBe(false);
    expect(isAffirmative('cancel')).toBe(false);
  });

  it('rejects unrelated text', () => {
    expect(isAffirmative('mandame el mail de ayer')).toBe(false);
    expect(isAffirmative('quiero que hagas algo distinto')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isAffirmative('')).toBe(false);
  });

  it('does not match a word merely containing an affirmative as a substring', () => {
    // Injection-style probe: an untrusted string that embeds "si" should not
    // be treated as a confirmation since the check is exact-match, not substring.
    expect(isAffirmative('siempre')).toBe(false);
    expect(isAffirmative('si por favor')).toBe(false);
  });
});

describe('isNegative', () => {
  it('accepts known negative words regardless of case', () => {
    expect(isNegative('no')).toBe(true);
    expect(isNegative('NO')).toBe(true);
    expect(isNegative('cancel')).toBe(true);
    expect(isNegative('cancelar')).toBe(true);
  });

  it('accepts accented negatives via normalization', () => {
    expect(isNegative('pará')).toBe(true);
  });

  it('rejects affirmative words', () => {
    expect(isNegative('si')).toBe(false);
    expect(isNegative('yes')).toBe(false);
  });

  it('rejects unrelated text', () => {
    expect(isNegative('no se todavia, dejame pensar')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isNegative('')).toBe(false);
  });
});
