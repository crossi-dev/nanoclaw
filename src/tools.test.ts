// Unit tests for the checks applied to a write before it is drafted. They run
// without the `olk` CLI; gate.test.ts covers the calls to it.

import { describe, expect, it } from 'vitest';

import { isValidEmail, prepareWrite, toEventTime, toLocalTime } from './tools';

describe('isValidEmail', () => {
  it('accepts a simple valid address', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
  });

  it('accepts addresses with subdomains and dots in the local part', () => {
    expect(isValidEmail('first.last@mail.example.co')).toBe(true);
  });

  it('rejects an empty string', () => {
    expect(isValidEmail('')).toBe(false);
  });

  it('rejects an address missing the @', () => {
    expect(isValidEmail('userexample.com')).toBe(false);
  });

  it('rejects an address missing the domain', () => {
    expect(isValidEmail('user@')).toBe(false);
  });

  it('rejects an address missing the local part', () => {
    expect(isValidEmail('@example.com')).toBe(false);
  });

  it('rejects an address without a dot in the domain', () => {
    expect(isValidEmail('user@example')).toBe(false);
  });

  it('rejects an address containing whitespace', () => {
    expect(isValidEmail('user @example.com')).toBe(false);
    expect(isValidEmail('user@ example.com')).toBe(false);
    expect(isValidEmail(' user@example.com')).toBe(false);
  });

  it('rejects an address with more than one @', () => {
    expect(isValidEmail('user@@example.com')).toBe(false);
    expect(isValidEmail('user@ex@ample.com')).toBe(false);
  });
});

describe('toEventTime', () => {
  it('adds the Argentina offset when there is none', () => {
    expect(toEventTime('2026-06-10T15:00:00')).toBe('2026-06-10T15:00:00-03:00');
    expect(toEventTime('2026-06-10T15:00')).toBe('2026-06-10T15:00:00-03:00');
  });

  it('keeps an explicit offset', () => {
    expect(toEventTime('2026-06-10T18:00:00Z')).toBe('2026-06-10T18:00:00Z');
    expect(toEventTime('2026-06-10T18:00:00.000+02:00')).toBe('2026-06-10T18:00:00+02:00');
  });

  it('rejects anything that is not a date and time', () => {
    expect(toEventTime('')).toBeNull();
    expect(toEventTime('mañana')).toBeNull();
    expect(toEventTime('2026-06-10')).toBeNull();
    expect(toEventTime('2026-13-10T15:00')).toBeNull();
  });
});

describe('toLocalTime', () => {
  it('converts UTC to Buenos Aires time', () => {
    expect(toLocalTime('2026-06-10T01:30:00Z')).toBe('2026-06-09 22:30');
  });

  it('returns unparseable input unchanged', () => {
    expect(toLocalTime('?')).toBe('?');
  });
});

describe('prepareWrite', () => {
  it('rejects a missing subject or body', () => {
    expect(prepareWrite('send_mail', { to: 'a@example.com', subject: '', body: 'x' })).toHaveProperty('error');
    expect(prepareWrite('send_mail', { to: 'a@example.com', subject: 'x', body: '' })).toHaveProperty('error');
  });

  it('rejects an event that ends before it starts', () => {
    expect(
      prepareWrite('create_event', { subject: 'x', start: '2026-06-10T16:00', end: '2026-06-10T15:00' }),
    ).toHaveProperty('error');
  });

  it('rejects unknown tools', () => {
    expect(prepareWrite('delete_mail', {})).toHaveProperty('error');
  });
});
