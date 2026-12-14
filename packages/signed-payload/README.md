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

Docs: [signed-payload.md](../../docs/platforms/signed-payload.md).
