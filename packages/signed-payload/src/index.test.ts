// @vitest-environment node
import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import type { SignedPayload } from './index'
import { verifySignedPayload } from './index'

const NO_AGE = { now: 2_000_000_000, maxAgeSeconds: 0 }

describe('S01 scaffold', () => {
  it('returns malformed for payloads of the wrong shape instead of throwing', () => {
    // The backend receives this object from the client; TypeScript types do not exist there.
    const shapes: unknown[] = [
      undefined,
      null,
      5,
      'query_id=1&hash=abc',
      {},
      { kind: 'telegram-init-data' },
      { kind: 'telegram-init-data', raw: 123 },
      { kind: 'max-init-data', raw: { nested: true } },
      { kind: 'vk-launch-params', raw: {} },
    ]
    for (const shape of shapes) {
      expect(verifySignedPayload(shape as SignedPayload, 'secret', NO_AGE)).toEqual({
        ok: false,
        reason: 'malformed',
      })
    }
  })

  it('rejects unknown kind and empty raw', () => {
    expect(verifySignedPayload({ kind: 'other', raw: 'a=1&hash=x' }, 'secret', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: '' }, 'secret', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })
})

describe('S02 parser', () => {
  it('rejects decode errors, newlines, and equals in keys', () => {
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a=%E0%A4%A&hash=00' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a=1%0Ab&hash=00' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
    // Encoded key that decodes to include '='.
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a%3Db=1&hash=00' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })
})

describe('S03 hash uniqueness', () => {
  it('requires exactly one hash and rejects duplicate keys', () => {
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a=1&a=2&hash=00' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a=1&hash=00&hash=11' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: 'a=1' }, 't', NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })
})

describe('S04 telegram-init-data', () => {
  // Public sample from https://docs.telegram-mini-apps.com/platform/init-data — not a repo secret.
  const token = '5768337691:AAH5YkoiEuPk8-FZa32hStHTqXiLPtAEhx8'
  const raw =
    'query_id=AAHdF6IQAAAAAN0XohDhrOrc' +
    '&user=%7B%22id%22%3A279058397%2C%22first_name%22%3A%22Vladislav%22%2C%22last_name%22%3A%22Kibenko%22%2C%22username%22%3A%22vdkfrost%22%2C%22language_code%22%3A%22ru%22%2C%22is_premium%22%3Atrue%7D' +
    '&auth_date=1662771648' +
    '&hash=c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2'

  it('accepts the public Telegram vector', () => {
    const result = verifySignedPayload({ kind: 'telegram-init-data', raw }, token, NO_AGE)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.fields.auth_date).toBe('1662771648')
      expect(result.fields.query_id).toBe('AAHdF6IQAAAAAN0XohDhrOrc')
      expect(result.fields.user).toContain('"id":279058397')
    }
  })

  it('keeps signature in the check string for bot-token HMAC', () => {
    const withSignature =
      'auth_date=1662771648&signature=abc&user=%7B%22id%22%3A1%7D&hash=' +
      initDataHash(token, {
        auth_date: '1662771648',
        signature: 'abc',
        user: '{"id":1}',
      })
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: withSignature }, token, NO_AGE)).toMatchObject({
      ok: true,
    })
  })

  it('returns bad_signature for a wrong hash without throwing on length mismatch', () => {
    const short = raw.replace('c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2', '00')
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: short }, token, NO_AGE)).toEqual({
      ok: false,
      reason: 'bad_signature',
    })
    const flipped = raw.replace(
      /hash=[0-9a-f]+/,
      'hash=d501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2',
    )
    expect(verifySignedPayload({ kind: 'telegram-init-data', raw: flipped }, token, NO_AGE)).toEqual({
      ok: false,
      reason: 'bad_signature',
    })
  })
})

describe('S05 max-init-data', () => {
  it('uses the same HMAC with a different fake token and a frozen hex', () => {
    // Not an official MAX hash — computed independently for this test token.
    const token = 'max-example-token'
    const fields = {
      auth_date: '1700000000',
      query_id: 'q1',
      user: '{"id":1}',
    }
    const expected = initDataHash(token, fields)
    expect(expected).toBe('538dbbd4958229f9aae1cbb221daa958cbebf9f0a30a17c11dc093569f12e6c2')

    const raw = `auth_date=${fields.auth_date}&query_id=${fields.query_id}&user=${encodeURIComponent(fields.user)}&hash=${expected}`
    const result = verifySignedPayload({ kind: 'max-init-data', raw }, token, NO_AGE)
    expect(result).toEqual({ ok: true, fields })
  })
})

describe('S06 expiry', () => {
  const token = 'expiry-token'
  const fields = { auth_date: '1000', query_id: 'q' }
  const raw = `auth_date=1000&query_id=q&hash=${initDataHash(token, fields)}`

  it('checks signature before age and skips age when maxAgeSeconds is 0', () => {
    expect(
      verifySignedPayload({ kind: 'telegram-init-data', raw }, token, {
        now: 10_000,
        maxAgeSeconds: 0,
      }),
    ).toMatchObject({ ok: true })

    const bad = raw.replace(/hash=[0-9a-f]+/, 'hash=0000000000000000000000000000000000000000000000000000000000000000')
    expect(
      verifySignedPayload({ kind: 'telegram-init-data', raw: bad }, token, {
        now: 10_000,
        maxAgeSeconds: 10,
      }),
    ).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('rejects missing or non-integer auth_date when age is on, and reports expired', () => {
    const noDate = `query_id=q&hash=${initDataHash(token, { query_id: 'q' })}`
    expect(
      verifySignedPayload({ kind: 'telegram-init-data', raw: noDate }, token, {
        now: 2000,
        maxAgeSeconds: 60,
      }),
    ).toEqual({ ok: false, reason: 'malformed' })

    const badDateFields = { auth_date: '1.5', query_id: 'q' }
    const badDate = `auth_date=1.5&query_id=q&hash=${initDataHash(token, badDateFields)}`
    expect(
      verifySignedPayload({ kind: 'telegram-init-data', raw: badDate }, token, {
        now: 2000,
        maxAgeSeconds: 60,
      }),
    ).toEqual({ ok: false, reason: 'malformed' })

    expect(
      verifySignedPayload({ kind: 'telegram-init-data', raw }, token, {
        now: 2000,
        maxAgeSeconds: 60,
      }),
    ).toEqual({ ok: false, reason: 'expired' })
  })
})

describe('S07 vk-launch-params', () => {
  // Public sample key from VK docs — not a repo secret.
  const secret = 'wvl68m4dR1UpLrVRli'
  const raw =
    'vk_user_id=494075&vk_app_id=6736218&vk_is_app_user=1&vk_are_notifications_enabled=1&vk_language=ru&vk_access_token_settings=&vk_platform=android&sign=htQFduJpLxz7ribXRZpDFUH-XEUhC9rBPTJkjUFEkRA'

  it('accepts the public VK sample and rejects a leading ?', () => {
    const result = verifySignedPayload({ kind: 'vk-launch-params', raw }, secret, NO_AGE)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.fields.vk_user_id).toBe('494075')
      expect(result.fields.vk_access_token_settings).toBe('')
    }
    expect(verifySignedPayload({ kind: 'vk-launch-params', raw: `?${raw}` }, secret, NO_AGE)).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })
})

describe('S08 VK space and comma encoding', () => {
  const secret = 'wvl68m4dR1UpLrVRli'
  const raw =
    'vk_access_token_settings=&vk_app_id=1&vk_ref=a%20b%2Cc&vk_user_id=2&sign=tWx6QNrahL8hgkdNdZEPDP1yAGdFP3Xpj0dndrzl5P4'

  it('keeps %20 and %2C; plus encoding must not match', () => {
    expect(verifySignedPayload({ kind: 'vk-launch-params', raw }, secret, NO_AGE)).toMatchObject({
      ok: true,
    })
    const withPlus = raw
      .replace('a%20b%2Cc', 'a+b%2Cc')
      .replace('tWx6QNrahL8hgkdNdZEPDP1yAGdFP3Xpj0dndrzl5P4', 'xy3IdlOKskr12xTLZoxuddqPeq85JS4NjVbz9gOdh1w')
    // Even with a sign computed for the + form, verification re-encodes with %20 and rejects.
    expect(verifySignedPayload({ kind: 'vk-launch-params', raw: withPlus }, secret, NO_AGE)).toEqual({
      ok: false,
      reason: 'bad_signature',
    })
  })
})

describe('S09 OK host', () => {
  const secret = 'wvl68m4dR1UpLrVRli'

  it('verifies vk_client=ok with the same kind and secret; missing vk_ts is fine', () => {
    const fields = {
      vk_app_id: '1',
      vk_client: 'ok',
      vk_platform: 'mobile_iphone_ok',
      vk_user_id: '7',
    }
    const check = Object.keys(fields)
      .toSorted()
      .map((key) => `${key}=${encodeURIComponent(fields[key as keyof typeof fields])}`)
      .join('&')
    const sign = createHmac('sha256', secret)
      .update(check)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '')
    const raw = `${check}&sign=${sign}`
    const result = verifySignedPayload({ kind: 'vk-launch-params', raw }, secret, {
      now: 2_000_000_000,
      maxAgeSeconds: 3600,
    })
    expect(result).toEqual({ ok: true, fields })
  })
})

describe('S10 VK unsigned params', () => {
  const secret = 'wvl68m4dR1UpLrVRli'

  /** The official algorithm signs only the sorted `vk_*` parameters. */
  function signVk(fields: Record<string, string>): string {
    const check = Object.keys(fields)
      .filter((key) => key.startsWith('vk_'))
      .toSorted()
      .map((key) => `${key}=${encodeURIComponent(fields[key] ?? '')}`)
      .join('&')
    return createHmac('sha256', secret)
      .update(check)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '')
  }

  it('fields keeps only vk_* parameters', () => {
    const raw = `vk_app_id=1&vk_user_id=7&sign=${signVk({ vk_app_id: '1', vk_user_id: '7' })}`
    expect(verifySignedPayload({ kind: 'vk-launch-params', raw }, secret, NO_AGE)).toEqual({
      ok: true,
      fields: { vk_app_id: '1', vk_user_id: '7' },
    })
  })

  it('an appended unsigned parameter stays out of fields', () => {
    const raw = `vk_app_id=1&vk_user_id=7&user_id=999&first_name=Injected&sign=${signVk({
      vk_app_id: '1',
      vk_user_id: '7',
    })}`
    const result = verifySignedPayload({ kind: 'vk-launch-params', raw }, secret, NO_AGE)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(Object.keys(result.fields).toSorted()).toEqual(['vk_app_id', 'vk_user_id'])
    }
  })
})

/** Independent HMAC used only to freeze expected hashes in tests. */
function initDataHash(botToken: string, fields: Record<string, string>): string {
  const check = Object.keys(fields)
    .toSorted()
    .map((key) => `${key}=${fields[key]}`)
    .join('\n')
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest()
  return createHmac('sha256', secretKey).update(check).digest('hex')
}
