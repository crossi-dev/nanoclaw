// Tiny disk-backed JSON store. Gives nanoclaw memory that survives restarts.
// DATA_DIR defaults to ./data locally; on Cloud Run point it at the mounted GCS volume.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function dataDir(): string {
  return process.env.DATA_DIR || join(process.cwd(), 'data');
}

export function load<T>(name: string, fallback: T): T {
  const p = join(dataDir(), name);
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

// Returns false when the write failed, so callers that depend on it can stop.
export function save(name: string, obj: unknown): boolean {
  try {
    mkdirSync(dataDir(), { recursive: true });
    writeFileSync(join(dataDir(), name), JSON.stringify(obj, null, 2));
    return true;
  } catch (e) {
    console.error('store save failed:', name, e);
    return false;
  }
}
