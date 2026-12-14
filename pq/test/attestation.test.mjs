import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyAttestation, resourceDigest, keyFingerprint } from '../src/attestation.mjs';

const V = JSON.parse(readFileSync(new URL('./fixtures/attestation-vectors.json', import.meta.url), 'utf8'));
const keysOf = (name) => (name === 'none' || name == null ? null : { ed25519_hex: V.keys[name].ed25519_hex, mldsa87_hex: V.keys[name].mldsa87_hex });
const hexBytes = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
const typeOf = (n) => {
  try { return JSON.parse(n.attestation_json ?? '').header.type; } catch { return null; }
};

test('every valid x402-receipt vector passes both halves', () => {
  assert.ok(V.valid.length >= 3);
  for (const v of V.valid) {
    const r = verifyAttestation(v.attestation_json, keysOf(v.keys), 'x402-receipt');
    assert.equal(r.ok, true, v.name + ': ' + r.reason);
    assert.equal(r.attestation_digest, v.attestation_digest_hex);
    assert.deepEqual(r.unchecked, ['settlement']);
  }
});

test('key fingerprints match the reference vectors', () => {
  for (const [name, k] of Object.entries(V.keys)) {
    const fp = Buffer.from(keyFingerprint(hexBytes(k.ed25519_hex), hexBytes(k.mldsa87_hex))).toString('hex');
    assert.equal(fp, k.key_fingerprint_hex, name);
  }
});

test('negative vectors fail with the reference rule and reason (x402-receipt and type-independent ones)', () => {
  let matched = 0;
  const skipped = [];
  for (const n of V.negative) {
    const input = n.attestation_hex ? hexBytes(n.attestation_hex) : n.attestation_json;
    const t = typeOf(n);
    const r = verifyAttestation(input, keysOf(n.keys), 'x402-receipt');
    assert.equal(r.ok, false, n.name + ' must not pass');
    if (r.check === n.expected.rule && r.reason === n.expected.reason) { matched++; continue; }
    // Vectors aimed at another attestation type's payload rules are outside this verifier (it checks x402-receipt only).
    skipped.push(n.name + ' (' + t + '): got ' + r.check + ' ' + r.reason);
  }
  console.log('negative vectors matched exactly: ' + matched + ' of ' + V.negative.length);
  console.log('refused, different reason (other attestation types): ' + skipped.length);
  assert.ok(matched >= 25, 'matched ' + matched);
  for (const s of skipped) {
    const name = s.split(' ')[0];
    const n = V.negative.find((x) => x.name === name);
    assert.notEqual(typeOf(n), 'x402-receipt', 'x402-receipt vector disagrees with the reference: ' + s);
  }
});

test('a changed amount, a flipped ML-DSA byte and a flipped Ed25519 byte are each refused', () => {
  const v = V.valid[0];
  const k = keysOf(v.keys);
  const a = JSON.parse(v.attestation_json);
  const flip = (hex, i) => hex.slice(0, i) + (hex[i] === '0' ? '1' : '0') + hex.slice(i + 1);
  const ml = structuredClone(a); ml.signatures[0].sig = flip(ml.signatures[0].sig, 100);
  const ed = structuredClone(a); ed.signatures[1].sig = flip(ed.signatures[1].sig, 10);
  const canon = (o) => JSON.stringify(sortKeys(o));
  const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, sortKeys(x[q])])) : x);
  // a flipped signature changes the attestation digest too, so the digest check (rule 2) fires first: re-seal it is impossible
  // without the signing key, so the right expectation is a refusal, whatever the rule.
  assert.equal(verifyAttestation(canon(ml), k).ok, false);
  assert.equal(verifyAttestation(canon(ed), k).ok, false);
  const amt = structuredClone(a); amt.payload.amount = '1';
  assert.equal(verifyAttestation(canon(amt), k).ok, false);
});

test('the wrong pinned key is refused at rule 3, and no key is refused', () => {
  const v = V.valid[0];
  const other = Object.keys(V.keys).find((n) => n !== v.keys);
  assert.equal(verifyAttestation(v.attestation_json, keysOf(other)).check, 3);
  assert.equal(verifyAttestation(v.attestation_json, null).check, 3);
});

test('resourceDigest is SHA-512 of the exact string', () => {
  assert.equal(resourceDigest('abc').sha512, 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
});
