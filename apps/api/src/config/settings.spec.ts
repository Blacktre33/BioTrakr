import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

import { SETTINGS } from './settings';

const SRC = join(__dirname, '..');
const CONFIG = join(__dirname, '../../../../packages/config/src');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
  });
}

/** Variables the code reads: env.X, env['X'], and keys of the zod schemas. */
function read(): Set<string> {
  const names = new Set<string>();
  for (const file of sources(SRC)) {
    if (file.endsWith('settings.ts')) continue;
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\benv\.([A-Z][A-Z0-9_]+)/g)) names.add(m[1]);
    for (const m of text.matchAll(/\benv\[['"]([A-Z][A-Z0-9_]+)['"]\]/g))
      names.add(m[1]);
  }
  for (const file of ['api.ts', 'security.ts']) {
    const text = readFileSync(join(CONFIG, file), 'utf8');
    for (const m of text.matchAll(/^\s+([A-Z][A-Z0-9_]+):\s*z\b/gm))
      names.add(m[1]);
  }
  return names;
}

describe('settings', () => {
  const used = read();

  it('documents every variable the API reads', () => {
    expect([...used].filter((n) => !(n in SETTINGS)).sort()).toEqual([]);
  });

  it('lists no variable the API no longer reads', () => {
    expect(
      Object.keys(SETTINGS)
        .filter((n) => !used.has(n))
        .sort(),
    ).toEqual([]);
  });
});
