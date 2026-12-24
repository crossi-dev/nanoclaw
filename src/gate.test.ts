// End-to-end test of the confirmation gate: a fake Claude API that always asks
// for send_mail, and a fake olk binary that records the arguments it receives.

import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { runNanoclaw } from './nanoclaw';
import { runTool } from './tools';

const dir = mkdtempSync(join(tmpdir(), 'nanoclaw-'));
const calls = join(dir, 'calls.jsonl');
const olkOutput = join(dir, 'output.txt');
let server: Server;
let draft: { name: string; input: Record<string, unknown> };

const olkCalls = (): string[][] =>
  existsSync(calls)
    ? readFileSync(calls, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as string[])
    : [];

// The fake olk is a script with a shebang, which Windows can't execute directly.
describe.skipIf(process.platform === 'win32')('with a fake olk', () => {
  beforeAll(async () => {
    const olk = join(dir, 'olk');
    writeFileSync(
      olk,
      `#!/usr/bin/env node
const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(process.argv.slice(2)) + '\\n');
process.stdout.write(fs.readFileSync(${JSON.stringify(olkOutput)}, 'utf8'));
`,
    );
    chmodSync(olk, 0o755);
    server = createServer((_req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          id: 'msg_test',
          type: 'message',
          role: 'assistant',
          model: 'test',
          stop_reason: 'tool_use',
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
          content: [{ type: 'tool_use', id: 'toolu_test', ...draft }],
        }),
      );
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    process.env.ANTHROPIC_API_KEY = 'test';
    process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    process.env.OLK_BIN = olk;
    process.env.DATA_DIR = join(dir, 'data');
  });

  beforeEach(() => {
    rmSync(calls, { force: true });
    rmSync(join(dir, 'data'), { recursive: true, force: true });
    writeFileSync(olkOutput, 'Message sent.\n');
    draft = { name: 'send_mail', input: { to: 'ana@example.com', subject: 'Hola', body: '- uno\n- dos' } };
  });

  afterAll(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('drafts first, then sends once after an affirmative', async () => {
    expect(await runNanoclaw('mandale un mail a Ana', '', [], 'chat-1:user-1')).toContain('ana@example.com');
    expect(olkCalls()).toEqual([]);

    expect(await runNanoclaw('sí', '', [], 'chat-1:user-1')).toContain('Mail enviado');
    expect(olkCalls()).toEqual([
      ['mail', 'send', '--to=ana@example.com', '--subject=Hola', '--body=- uno\n- dos', '--json'],
    ]);

    // Nothing is pending any more: another "sí" only produces a new draft.
    expect(await runNanoclaw('sí', '', [], 'chat-1:user-1')).toContain('Borrador');
    expect(olkCalls()).toHaveLength(1);
  });

  it('does not accept a confirmation from another chat or another user', async () => {
    await runNanoclaw('mandale un mail a Ana', '', [], 'chat-1:user-1');
    await runNanoclaw('sí', '', [], 'chat-2:user-1');
    await runNanoclaw('sí', '', [], 'chat-1:user-2');
    expect(olkCalls()).toEqual([]);
  });

  it('cancels on a negative and discards on anything else', async () => {
    await runNanoclaw('mandale un mail a Ana', '', [], 'chat-1:user-1');
    expect(await runNanoclaw('no', '', [], 'chat-1:user-1')).toBe('Listo, lo cancelé.');

    await runNanoclaw('mandale un mail a Ana', '', [], 'chat-1:user-1');
    draft.input = { ...draft.input, subject: 'Otro' };
    expect(await runNanoclaw('mejor cambiá el asunto', '', [], 'chat-1:user-1')).toContain('Otro');
    expect(olkCalls()).toEqual([]);
  });

  it('rejects an invalid recipient before drafting', async () => {
    draft.input = { ...draft.input, to: 'ana' };
    expect(await runNanoclaw('mandale un mail a Ana', '', [], 'chat-1:user-1')).toContain('inválida');
    expect(existsSync(join(dir, 'data', 'pending.json'))).toBe(false);
  });

  it('shows and runs an event time with its offset', async () => {
    draft = {
      name: 'create_event',
      input: { subject: 'Audiencia', start: '2026-06-10T15:00:00', end: '2026-06-10T16:00:00' },
    };
    expect(await runNanoclaw('agendá la audiencia', '', [], 'chat-1:user-1')).toContain('2026-06-10T15:00:00-03:00');
    await runNanoclaw('sí', '', [], 'chat-1:user-1');
    expect(olkCalls()).toEqual([
      [
        'calendar',
        'create',
        '--subject=Audiencia',
        '--start=2026-06-10T15:00:00-03:00',
        '--end=2026-06-10T16:00:00-03:00',
        '--json',
      ],
    ]);
  });

  it('tags mail as untrusted and converts its time from UTC', async () => {
    writeFileSync(
      olkOutput,
      JSON.stringify({ results: [{ subject: 'x', from: 'a@example.com', receivedDateTime: '2026-06-10T18:00:00Z' }] }),
    );
    const out = JSON.parse(await runTool('read_mail', {})) as { note: string; items: { received: string }[] };
    expect(out.note).toContain('UNTRUSTED EXTERNAL DATA');
    expect(out.items[0]?.received).toBe('2026-06-10 15:00');
  });

  it('keeps the date of all-day events', async () => {
    writeFileSync(
      olkOutput,
      JSON.stringify({
        results: [{ subject: 'Feria', start: '2026-06-10T00:00:00Z', end: '2026-06-11T00:00:00Z', isAllDay: true }],
      }),
    );
    const out = JSON.parse(await runTool('read_calendar', {})) as { items: { start: string }[] };
    expect(out.items[0]?.start).toBe('2026-06-10');
  });

  it('reports an empty inbox only when olk returned a list', async () => {
    writeFileSync(olkOutput, JSON.stringify({ results: null, count: 0 }));
    expect(await runTool('read_mail', {})).toContain('no tiene mensajes');
    writeFileSync(olkOutput, 'not json');
    await expect(runTool('read_mail', {})).rejects.toThrow();
    writeFileSync(olkOutput, '{"error":"login required"}');
    await expect(runTool('read_mail', {})).rejects.toThrow('unexpected olk output');
  });
});
