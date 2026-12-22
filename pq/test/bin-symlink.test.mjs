import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('the CLI runs when started through a symlink, as npm does', { skip: process.platform === 'win32' }, () => {
  const link = join(mkdtempSync(join(tmpdir(), 'pqv-')), 'genesis402-pq-verify');
  symlinkSync(fileURLToPath(new URL('../bin/verify-receipt.mjs', import.meta.url)), link);
  const r = spawnSync(process.execPath, [link], { encoding: 'utf8' });
  assert.equal(r.status, 2, 'no arguments must be a usage error, never a silent success');
  assert.match(r.stderr, /usage/);
});
