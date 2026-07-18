// Unit tests for the email validation used by the send_mail tool. Extracted
// from the inline check in runTool() (see isValidEmail in tools.ts) so it can
// be exercised directly without shelling out to the `olk` CLI.

import { describe, expect, it } from 'vitest';

import { isValidEmail } from './tools';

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
