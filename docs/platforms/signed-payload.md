# Verifying `signedPayload`

Mini-app hosts put a signed launch string into `launch.signedPayload.raw`. Verify it on a
backend with the platform secret. Do not trust `launch.user`, `launch.extras`, or
`launch.startParam` unless the same values appear inside the verified `fields`.

Telegram may fill `startParam` from the page hash (`tgWebAppStartParam`) when it is missing
from init data. VK fills `startParam` from `location.hash`, which is not part of the signed
query. Neither is authenticated by verifying `raw` alone.

Published package: [`@unibridge/signed-payload`](https://www.npmjs.com/package/@unibridge/signed-payload)
(`packages/signed-payload`). Node-only (`node:crypto`); do not ship it in a browser bundle.
It is not re-exported from `@unibridge/core`.

## Call shape

```ts
import { verifySignedPayload } from '@unibridge/signed-payload'

const result = verifySignedPayload({ kind: 'telegram-init-data', raw: initData }, botToken, {
  now: Math.floor(Date.now() / 1000),
  maxAgeSeconds: 86_400,
})

if (!result.ok) {
  // result.reason: 'malformed' | 'bad_signature' | 'expired'
  throw new Error(result.reason)
}

// result.fields is the verified map of decoded strings (no JSON.parse).
// For vk-launch-params it holds only the signed vk_* parameters.
```

The payload reaches the backend as client JSON. Anything that is not an object with a non-empty
string `raw` is `malformed`; the function never throws for a payload of the wrong shape.

Recommended `maxAgeSeconds`: `86400` for Telegram, `3600` for MAX. For VK, check `vk_ts`
only when it is present. `maxAgeSeconds: 0` skips the age check and is for tests only.

Telegram's [validating data](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
page says to check `auth_date` and does not publish a number. The 86400-second (one day)
default is the value used by [`@tma.js/init-data`](https://docs.telegram-mini-apps.com/packages/tma-js-init-data/validating).
MAX Bridge documents `auth_date` as the issue time and recommends a one-hour interval
([bridge properties](https://dev.max.ru/docs/webapps/bridge)).

## telegram-init-data and max-init-data

Official: [Telegram validating data](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app),
[MAX validation](https://dev.max.ru/docs/webapps/validation/).

`raw` is already `WebApp.initData` (not the outer page hash).

1. Split on `&`, then on the first `=`. Decode key and value once with `decodeURIComponent`.
   Do not use `URLSearchParams` (`+` becomes a space).
2. Reject decode errors, a key that contains `=` or `\n`, a value that contains `\n`, a
   missing or duplicated `hash`, and any duplicated other key.
3. Drop only `hash` from the check string. Keep `signature` if present (bot-token HMAC).
4. Sort keys with ordinary code-point order. Join decoded `key=value` pairs with `\n`.
5. `secretKey = HMAC-SHA256(key="WebAppData", message=botToken)` as raw bytes.
6. Compare lowercase hex of `HMAC-SHA256(key=secretKey, message=checkString)` to `hash`
   with a length check and `timingSafeEqual`.
7. Then check `auth_date` against `maxAgeSeconds`.

Public Telegram sample (not a secret of this repository): bot token
`5768337691:AAH5YkoiEuPk8-FZa32hStHTqXiLPtAEhx8`, hash
`c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2` from the
[Init Data](https://docs.telegram-mini-apps.com/platform/init-data) walkthrough.

MAX uses the same HMAC. The MAX docs do not publish a numeric sample hash; tests freeze a
separate fake token and expected hex.

Ed25519 verification for third parties (Telegram `signature` + public key) is out of scope.

## vk-launch-params

Official: [Launch params sign](https://dev.vk.com/ru/mini-apps/development/launch-params-sign).
OK launches use the same `kind` and the same protected app key. There is no separate OK secret
in this recipe.

1. Reject a leading `?`. `raw` matches `readVkLaunch` (query without `?`).
2. Parse as above. Keep only keys that start with `vk_`. `sign` is the signature, not a field.
3. Sort those keys. Re-encode each value with `encodeURIComponent` (space `%20`, comma `%2C`).
   This matches VK's official JavaScript sample; the docs prose states the same encoding.
4. Join with `&`. Empty values stay empty (`vk_access_token_settings=`).
5. HMAC-SHA256 with the protected app key, then base64url without padding.
6. If `maxAgeSeconds` is on and `vk_ts` is present, check it. Missing `vk_ts` is not an error,
   but it also disables the age check: a captured launch could then be replayed without limit,
   so prefer hosts that send `vk_ts` and keep `maxAgeSeconds` small.
7. `fields` contains only the signed `vk_*` parameters. Anything else in the query is not
   authenticated; parse it from `raw` yourself and treat it as untrusted.

Public VK sample (printed in VK docs; not a secret of this repository): protected key
`wvl68m4dR1UpLrVRli`, sign `htQFduJpLxz7ribXRZpDFUH-XEUhC9rBPTJkjUFEkRA`. Do not use the
alternate printed string `exTIBPYTr…` with this query — it does not match this HMAC.

Space/comma encoding sample: query
`vk_access_token_settings=&vk_app_id=1&vk_ref=a%20b%2Cc&vk_user_id=2`, sign
`tWx6QNrahL8hgkdNdZEPDP1yAGdFP3Xpj0dndrzl5P4`. Encoding the space as `+` must not verify.

## Phone proofs

VK / MAX contact `sign` values are a different payload. Not covered here.
