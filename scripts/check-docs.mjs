#!/usr/bin/env node
// Keeps the prose that is left honest. Run: node scripts/check-docs.mjs
//
// 1. Only the markdown files in scripts/docs-allowlist.txt may exist.
//    Status reports, progress logs and "implementation complete" notes go
//    stale the day they are written: put the fact in a test, a type or a
//    comment next to the code instead.
// 2. Every relative link in markdown, and every docs/*.md path named in
//    code, points at a file that exists.
// 3. The install guide and the deployment settings agree: every setting
//    the guide names exists in deploy/.env.example or deploy/docker-compose.yml,
//    every setting there is explained in the guide, and every pinned image
//    is in the guide's offline-install commands.
// 4. The guide names every header the webhook sends, since a hospital's
//    gateway checks them; and no doc points readers at a README that is gone.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {
  cwd: ROOT,
  encoding: 'utf8',
})
  .split('\n')
  .filter((p) => p && !p.includes('node_modules/') && existsSync(join(ROOT, p)));

const problems = [];

// 1. The allowlist.
const allowed = new Set(
  read('scripts/docs-allowlist.txt')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#')),
);
const markdown = tracked.filter((p) => /\.mdx?$/i.test(p));
for (const p of markdown) {
  if (!allowed.has(p)) {
    problems.push(
      `${p}: markdown outside scripts/docs-allowlist.txt. Encode the rule as a test, type or lint, or a comment beside the code; add to the allowlist only text no check can replace.`,
    );
  }
}
for (const p of allowed) {
  if (!existsSync(join(ROOT, p))) problems.push(`scripts/docs-allowlist.txt: ${p} does not exist`);
}

// 2. Links.
for (const p of markdown) {
  const text = read(p).replace(/```[\s\S]*?```/g, '');
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const file = target.split('#')[0];
    if (file && !existsSync(join(ROOT, dirname(p), file))) {
      problems.push(`${p}: link to ${target}, which does not exist`);
    }
  }
}
const CODE = /\.(ts|tsx|js|mjs|py|sh|ya?ml)$/;
for (const p of tracked.filter((f) => CODE.test(f))) {
  for (const [ref] of read(p).matchAll(/\bdocs\/[\w./-]+\.md\b/g)) {
    if (!existsSync(join(ROOT, ref))) problems.push(`${p}: names ${ref}, which does not exist`);
  }
}

// 3. The install guide against the deployment settings.
const GUIDE = 'docs/DEPLOY-ONPREM.md';
if (existsSync(join(ROOT, GUIDE))) {
  const guide = read(GUIDE);
  const envExample = read('deploy/.env.example');
  const compose = read('deploy/docker-compose.yml');
  const settings = new Set([...envExample.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
  /** In .env.example for the container, not something an installer sets. */
  const NOT_FOR_INSTALLERS = new Set(['TZ', 'BACKUP_DIR']);
  /** Placeholders in the guide's examples. */
  const PLACEHOLDERS = new Set(['YOUR_KEY']);

  for (const [name] of new Set(guide.match(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g) ?? []).entries()) {
    if (PLACEHOLDERS.has(name)) continue;
    if (!settings.has(name) && !compose.includes(name)) {
      problems.push(`${GUIDE}: names ${name}, which is not in deploy/.env.example or deploy/docker-compose.yml`);
    }
  }
  for (const name of settings) {
    if (!NOT_FOR_INSTALLERS.has(name) && !guide.includes(name)) {
      problems.push(`deploy/.env.example: ${name} is not explained in ${GUIDE}`);
    }
  }
  for (const [, image] of compose.matchAll(/^\s*image:\s*(\S+)\s*$/gm)) {
    if (!image.includes('${') && !guide.includes(image)) {
      problems.push(`deploy/docker-compose.yml: image ${image} is missing from the offline install in ${GUIDE}`);
    }
  }
}

// 4. Webhook headers, and prose pointers to a missing README.
const CHANNELS = 'apps/api/src/notifications/channels.ts';
if (existsSync(join(ROOT, GUIDE)) && existsSync(join(ROOT, CHANNELS))) {
  const guide = read(GUIDE);
  const sent = new Set(read(CHANNELS).match(/X-BioTrakr-[A-Za-z]+/g) ?? []);
  const named = new Set(guide.match(/X-BioTrakr-[A-Za-z]+/g) ?? []);
  for (const h of sent) if (!named.has(h)) problems.push(`${CHANNELS}: sends ${h}, which ${GUIDE} does not describe`);
  for (const h of named) if (!sent.has(h)) problems.push(`${GUIDE}: names ${h}, which the webhook does not send`);
}
if (!existsSync(join(ROOT, 'README.md'))) {
  for (const p of markdown) {
    const prose = read(p).replace(/```[\s\S]*?```/g, '').replace(/\]\([^)]*\)/g, '');
    if (/\bthe README\b/i.test(prose)) problems.push(`${p}: refers to "the README", which does not exist`);
  }
}

if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join('\n'));
  console.error(`\n${problems.length} problem(s) in the docs.`);
  process.exit(1);
}
console.log(`Docs OK: ${markdown.length} markdown files, all allowed, links and settings in step.`);
