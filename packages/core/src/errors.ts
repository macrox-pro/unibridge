export type UnibridgeErrorCode =
  | 'platform_not_detected'
  | 'platform_unavailable'
  | 'sdk_load_failed'
  | 'not_connected'
  | 'unsupported_feature'
  | 'user_declined'
  | 'request_failed'
  | 'invalid_argument'

export class UnibridgeError extends Error {
  readonly code: UnibridgeErrorCode

  constructor(code: UnibridgeErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'UnibridgeError'
    this.code = code
  }
}

export function isUnibridgeError(value: unknown): value is UnibridgeError {
  return value instanceof UnibridgeError
}
