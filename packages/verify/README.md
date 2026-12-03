# @genesis402/verify

Offline verifier and CLI for `genesis402-receipt-v1` bundles, receipts, hash-chained ledgers, RFC 6962 inclusion proofs, lifecycle events, and policy bindings.

- **Runtime:** Node `>=24` (zero external dependencies; runs TypeScript directly)
- **License:** MIT
- **CLI Entrypoint:** `bin/g402-verify.ts`
- **Library Entrypoint:** `src/index.ts`

## Usage

```bash
# Verify a receipt bundle at issuance time
node bin/g402-verify.ts bundle ../../spec/genesis402-receipt-v1/examples/bundle-authorized.json --keys ../../spec/genesis402-receipt-v1/examples/keys.json --at issuance

# Verify a single receipt against lifecycle events
node bin/g402-verify.ts receipt ../../spec/genesis402-receipt-v1/examples/receipt-revoked.json --keys ../../spec/genesis402-receipt-v1/examples/keys.json --events ../../spec/genesis402-receipt-v1/examples/lifecycle-events.json

# Verify a ledger chain
node bin/g402-verify.ts chain <ledger.json|ledger.jsonl>
```

Supported subcommands: `receipt`, `bundle`, `chain`, `inclusion`, `lifecycle`, `policy`, `all` (pass `--json` for machine-readable output).

## Tests

```bash
node --test test/*.test.ts
```
