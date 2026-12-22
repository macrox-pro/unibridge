# Signed payload API

`@unibridge/signed-payload` is Node-only.

`verifySignedPayload(payload, secret, { now, maxAgeSeconds })` →
`{ ok: true, fields }` with only authenticated data (for `vk-launch-params` that means the
`vk_*` parameters), or `{ ok: false, reason: 'malformed' | 'bad_signature' | 'expired' }`.

Backend recipes: [platforms/signed-payload](../platforms/signed-payload.md). Client launch
fields: [Core](./core.md#launch-data).
