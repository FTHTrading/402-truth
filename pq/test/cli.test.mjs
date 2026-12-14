import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { main } from '../bin/verify-receipt.mjs';

const fx = (n) => new URL('./fixtures/' + n, import.meta.url).pathname;
const EXPECT = 'payer=0x1111111111111111111111111111111111111111,payee=0x2222222222222222222222222222222222222222,amount=5000000,asset=0x833589fcd6edb6e08f4c7c32d4f71b54bda02913,network=eip155:8453,requestId=0x3333333333333333333333333333333333333333333333333333333333333333';
const run = async (args) => {
  let out = '', err = '';
  const code = await main(args, { stdout: (s) => (out += s), stderr: (s) => (err += s) });
  return { code, out, err };
};

test('CLI: PASS for the payment named, exit 0', async () => {
  const r = await run([fx('example-paid-body.json'), '--expect', EXPECT, '--facilitator-keys', fx('example-test-keys.json'), '--now', '2026-12-04T12:00:01Z']);
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^PASS/);
  assert.match(r.out, /UNCHECKED: settlement/);
});

test('CLI: FAIL when the amount differs, exit 1', async () => {
  const r = await run([fx('example-paid-body.json'), '--expect', EXPECT.replace('amount=5000000', 'amount=1'), '--facilitator-keys', fx('example-test-keys.json'), '--now', '2026-12-04T12:00:01Z']);
  assert.equal(r.code, 1);
  assert.match(r.out, /receipt amount differs/);
});

test('CLI: FAIL under a different pinned key', async () => {
  const keys = JSON.parse(readFileSync(fx('attestation-vectors.json'), 'utf8')).keys['validator-agent'];
  const tmp = new URL('./fixtures/.other-keys.json', import.meta.url).pathname;
  const { writeFileSync, rmSync } = await import('node:fs');
  writeFileSync(tmp, JSON.stringify({ ed25519_hex: keys.ed25519_hex, mldsa87_hex: keys.mldsa87_hex }));
  try {
    const r = await run([fx('example-paid-body.json'), '--expect', EXPECT, '--facilitator-keys', tmp, '--now', '2026-12-04T12:00:01Z']);
    assert.equal(r.code, 1);
    assert.match(r.out, /signer does not match the given keys/);
  } finally { rmSync(tmp, { force: true }); }
});

test('CLI: usage error without expectations, exit 2', async () => {
  const r = await run([fx('example-paid-body.json'), '--expect', 'payer=0x1', '--facilitator-keys', fx('example-test-keys.json')]);
  assert.equal(r.code, 2);
});

test('live key copy: 2,592 bytes, SHA-256 and fingerprint as documented', async () => {
  const j = JSON.parse(readFileSync(new URL('../keys/live-twin-pq-keys.2026-12-14.json', import.meta.url), 'utf8'));
  const ml = Buffer.from(j.mldsa87_hex, 'hex');
  assert.equal(ml.length, 2592);
  assert.equal(createHash('sha256').update(ml).digest('hex'), '6b75b01902f58b924c3a0a774bf6c2728856da4174f98362cd174c8035a5dfe2');
  const { keyFingerprint } = await import('../src/attestation.mjs');
  const h = (s) => Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));
  assert.equal(Buffer.from(keyFingerprint(h(j.ed25519_hex), ml)).toString('hex'), j.key_fingerprint);
  assert.ok(j.key_fingerprint.startsWith('61962137da3de04a'));
});

test('no signing or seed code in this folder', async () => {
  const { readdirSync } = await import('node:fs');
  for (const f of ['src/attestation.mjs', 'src/index.mjs', 'src/verify-core.mjs', 'src/offline.mjs', 'bin/verify-receipt.mjs']) {
    const t = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(t, /\.sign\(|keysFromSeed|signAttestation|seed_hex|getRandomValues|randomBytes/, f);
  }
  assert.ok(readdirSync(new URL('../src/', import.meta.url)).length >= 4);
});
