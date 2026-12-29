import { createHmac, timingSafeEqual } from 'node:crypto'

/** Same shape as `@unibridge/core` SignedPayload. Kept local so core stays client-only. */
export interface SignedPayload {
  kind: 'telegram-init-data' | 'max-init-data' | 'vk-launch-params' | (string & {})
  raw: string
}

export type VerifyFailureReason = 'malformed' | 'bad_signature' | 'expired'

/**
 * `{ ok: true, fields }` carries only authenticated data. For `telegram-init-data` and
 * `max-init-data` the signature covers every field, for `vk-launch-params` only the
 * `vk_*` parameters — anything else in the query is not signed and stays out of `fields`.
 */
export type VerifyResult = { ok: true; fields: Record<string, string> } | { ok: false; reason: VerifyFailureReason }

export interface VerifyOptions {
  /** Unix time in seconds. */
  now: number
  /**
   * Maximum age of auth_date / vk_ts in seconds.
   * `0` skips the age check (tests only; do not recommend in docs).
   */
  maxAgeSeconds: number
}

type ParsedPairs = { fields: Record<string, string>; signature: string } | { error: VerifyFailureReason }

/**
 * Verifies `launch.signedPayload` on a backend with the platform secret.
 * Does not trust `launch.user` or `launch.startParam`. The payload arrives as client JSON, so
 * anything that is not an object with a non-empty string `raw` is `malformed`, never a throw.
 */
export function verifySignedPayload(payload: SignedPayload, secret: string, options: VerifyOptions): VerifyResult {
  if (!payload || typeof payload !== 'object' || typeof payload.raw !== 'string' || !payload.raw) {
    return { ok: false, reason: 'malformed' }
  }

  switch (payload.kind) {
    case 'telegram-init-data':
    case 'max-init-data':
      return verifyInitData(payload.raw, secret, options)
    case 'vk-launch-params':
      return verifyVkLaunchParams(payload.raw, secret, options)
    default:
      return { ok: false, reason: 'malformed' }
  }
}

function verifyInitData(raw: string, botToken: string, options: VerifyOptions): VerifyResult {
  const parsed = parsePairs(raw, 'hash')
  if ('error' in parsed) return { ok: false, reason: parsed.error }

  const checkString = Object.keys(parsed.fields)
    .toSorted()
    .map((key) => `${key}=${parsed.fields[key]}`)
    .join('\n')

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest()
  const expected = createHmac('sha256', secretKey).update(checkString).digest('hex')
  if (!equalUtf8(expected, parsed.signature)) return { ok: false, reason: 'bad_signature' }

  const age = checkAge(parsed.fields.auth_date, options)
  if (age !== true) return { ok: false, reason: age }

  return { ok: true, fields: parsed.fields }
}

function verifyVkLaunchParams(raw: string, appSecret: string, options: VerifyOptions): VerifyResult {
  if (raw.startsWith('?')) return { ok: false, reason: 'malformed' }

  const parsed = parsePairs(raw, 'sign')
  if ('error' in parsed) return { ok: false, reason: parsed.error }

  const vkKeys = Object.keys(parsed.fields)
    .filter((key) => key.startsWith('vk_'))
    .toSorted()
  const checkString = vkKeys.map((key) => `${key}=${encodeURIComponent(parsed.fields[key]!)}`).join('&')

  const digest = createHmac('sha256', appSecret).update(checkString).digest()
  const expected = digest.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  if (!equalUtf8(expected, parsed.signature)) return { ok: false, reason: 'bad_signature' }

  // Unlike Telegram's `auth_date`, a missing `vk_ts` is not malformed: OK hosts launch without
  // it. Without a timestamp the launch cannot expire; the docs tell backends to keep
  // `maxAgeSeconds` small for this reason.
  if (options.maxAgeSeconds !== 0 && parsed.fields.vk_ts !== undefined) {
    const age = checkAge(parsed.fields.vk_ts, options)
    if (age !== true) return { ok: false, reason: age }
  }

  // Only the vk_* parameters are covered by the signature; anything else in the query is
  // attacker-controlled and must not surface as verified data.
  const fields: Record<string, string> = {}
  for (const key of vkKeys) {
    const value = parsed.fields[key]
    if (value !== undefined) fields[key] = value
  }

  return { ok: true, fields }
}

function parsePairs(raw: string, signatureKey: string): ParsedPairs {
  const fields: Record<string, string> = {}
  let signature: string | undefined
  let signatureCount = 0

  for (const part of raw.split('&')) {
    if (part === '') continue
    const eq = part.indexOf('=')
    if (eq <= 0) return { error: 'malformed' }

    let key: string
    let value: string
    try {
      key = decodeURIComponent(part.slice(0, eq))
      value = decodeURIComponent(part.slice(eq + 1))
    } catch {
      return { error: 'malformed' }
    }

    if (key.includes('\n') || key.includes('=') || value.includes('\n')) return { error: 'malformed' }

    if (key === signatureKey) {
      signatureCount += 1
      signature = value
      continue
    }

    if (Object.hasOwn(fields, key)) return { error: 'malformed' }
    fields[key] = value
  }

  if (signatureCount !== 1 || signature === undefined) return { error: 'malformed' }
  return { fields, signature }
}

function checkAge(stamp: string | undefined, options: VerifyOptions): true | VerifyFailureReason {
  if (options.maxAgeSeconds === 0) return true
  if (stamp === undefined || !/^\d+$/.test(stamp)) return 'malformed'
  const authDate = Number(stamp)
  if (!Number.isSafeInteger(authDate)) return 'malformed'
  if (options.now - authDate > options.maxAgeSeconds) return 'expired'
  return true
}

function equalUtf8(expected: string, actual: string): boolean {
  if (expected.length !== actual.length) return false
  try {
    return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(actual, 'utf8'))
  } catch {
    return false
  }
}
