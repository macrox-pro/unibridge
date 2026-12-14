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
