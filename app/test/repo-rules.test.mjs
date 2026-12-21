// Guards for the working rules in CONTRIBUTING.md:
// no media files, no secrets and no tool credit lines in the repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

test('no video, audio or rendered media is tracked', () => {
  const media = tracked.filter((f) => /\.(mp4|mov|mp3|wav|avi|mkv|webm|gif)$/i.test(f));
  assert.deepEqual(media, []);
});

test('no token-shaped secret is tracked', () => {
  // Atlassian API tokens start with ATATT; GitHub tokens with ghp_ / github_pat_.
  const patterns = [/ATATT[0-9A-Za-z_\-=]{20,}/, /ghp_[0-9A-Za-z]{30,}/, /github_pat_[0-9A-Za-z_]{30,}/];
  const hits = [];
  for (const f of tracked) {
    if (/\.(png|jpg|jpeg|ico|xlsx|pdf)$/i.test(f)) continue;
    const text = readFileSync(path.join(root, f), 'utf8');
    for (const p of patterns) if (p.test(text)) hits.push(f);
  }
  assert.deepEqual(hits, []);
});

test('there is a licence and a contributing guide', () => {
  assert.ok(tracked.includes('LICENSE'));
  assert.ok(tracked.includes('CONTRIBUTING.md'));
});
