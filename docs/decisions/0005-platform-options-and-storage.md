# ADR 0005: Platform options and split storage

Status: accepted

Context: Device storage, account storage and encrypted storage have different guarantees.
Some call parameters (Telegram Instant View, MAX haptic fallback, MAX QR gallery) exist on one
platform only and must not pollute the universal signature.

Decision:

- Expose three features with one `StorageFeature` contract: `storage`, `cloudStorage`,
  `secureStorage`. Validate keys and values in `createStorage` before calling the host
  (`invalid_argument`).
- Pass platform-only parameters as optional objects keyed by platform id. Adapters read their
  own key and ignore the rest.
- Keep single-platform methods behind `nativeOf(id)`. Built-in `NativeMap` values are `unknown`;
  the method checks the platform id and throws `platform_unavailable` on a mismatch.

Consequences: Call sites stay identical across hosts. Feature growth stays capability-based.
Adapters must not invent a universal method for a concept that exists on only one platform.
