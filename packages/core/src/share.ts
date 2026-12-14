import { UnibridgeError } from './errors'
import type { ShareRequest } from './types'

/** Rejects when both `link` and `text` are missing or empty (universal contract). */
export function assertShareRequest(request: ShareRequest): void {
  const link = request.link?.trim() ?? ''
  const text = request.text?.trim() ?? ''
  if (!link && !text) {
    throw new UnibridgeError('invalid_argument', 'Share requires a non-empty link or text')
  }
}

/** Validates a share request and returns an object containing only non-empty fields. */
export function normalizeShare(request: ShareRequest): ShareRequest {
  assertShareRequest(request)
  const out: ShareRequest = {}
  if (request.link?.trim()) out.link = request.link
  if (request.text?.trim()) out.text = request.text
  return out
}
