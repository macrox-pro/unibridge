import { UnibridgeError } from './errors'
import type { DialogRequest } from './types'

const MESSAGE_MIN = 1
const MESSAGE_MAX = 256
const TITLE_MAX = 64
const BUTTON_ID_MAX = 64
const BUTTON_TEXT_MAX = 64
const BUTTONS_MAX = 3

/**
 * Validates a dialog request before the host is called. Throws `invalid_argument`
 * on the first failed check.
 */
export function assertDialog(request: DialogRequest): void {
  if (
    typeof request.message !== 'string' ||
    request.message.length < MESSAGE_MIN ||
    request.message.length > MESSAGE_MAX
  ) {
    throw new UnibridgeError('invalid_argument', `Dialog message must be ${MESSAGE_MIN}..${MESSAGE_MAX} characters`)
  }
  if (request.title !== undefined && (typeof request.title !== 'string' || request.title.length > TITLE_MAX)) {
    throw new UnibridgeError('invalid_argument', `Dialog title must be at most ${TITLE_MAX} characters`)
  }
  if (request.buttons !== undefined) {
    if (!Array.isArray(request.buttons) || request.buttons.length > BUTTONS_MAX) {
      throw new UnibridgeError('invalid_argument', `Dialog may have at most ${BUTTONS_MAX} buttons`)
    }
    for (const button of request.buttons) {
      if (typeof button.id !== 'string' || button.id.length === 0 || button.id.length > BUTTON_ID_MAX) {
        throw new UnibridgeError('invalid_argument', `Dialog button id must be 1..${BUTTON_ID_MAX} characters`)
      }
      if (button.text !== undefined && (typeof button.text !== 'string' || button.text.length > BUTTON_TEXT_MAX)) {
        throw new UnibridgeError('invalid_argument', `Dialog button text must be at most ${BUTTON_TEXT_MAX} characters`)
      }
      const style = button.style ?? 'default'
      if ((style === 'default' || style === 'destructive') && (button.text === undefined || button.text.length === 0)) {
        throw new UnibridgeError('invalid_argument', `Dialog button style "${style}" requires text`)
      }
    }
  }
}
