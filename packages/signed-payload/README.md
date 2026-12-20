# `@unibridge/signed-payload`

Verify `launch.signedPayload` from [`@unibridge/core`](https://www.npmjs.com/package/@unibridge/core)
on a **Node** backend with `node:crypto`. Zero runtime dependencies — do not import this package
into a browser bundle.

```ts
import { verifySignedPayload } from '@unibridge/signed-payload'

const result = verifySignedPayload({ kind: 'telegram-init-data', raw: initData }, botToken, {
  now: Math.floor(Date.now() / 1000),
  maxAgeSeconds: 86_400,
})
```

On success, `result.fields` carries only **authenticated** data. `telegram-init-data` and
`max-init-data` sign every field, so `fields` is the full decoded map. `vk-launch-params` signs
only the `vk_*` parameters — any other query parameter is not covered by the signature and stays
out of `fields`.

Docs: [signed-payload.md](../../docs/platforms/signed-payload.md).
