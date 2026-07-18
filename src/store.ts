// Tiny disk-backed JSON store. Gives nanoclaw memory that survives restarts.
// DATA_DIR defaults to ./data locally; on Cloud Run point it at the mounted GCS volume.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = process.env.DATA_DIR || join(process.cwd(), 'data');

try {
  mkdirSync(DATA_DIR, { recursive: true });
} catch {
  /* ignore */
}

export function load<T>(name: string, fallback: T): T {
  const p = join(DATA_DIR, name);
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export function save(name: string, obj: unknown): void {
  try {
    writeFileSync(join(DATA_DIR, name), JSON.stringify(obj, null, 2));
  } catch (e) {
    console.error('store save failed:', name, e);
  }
}
