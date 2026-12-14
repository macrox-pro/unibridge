import type { ReportCheck, ReportSnapshot } from './types'

export function buildHumanChecks(snapshot: ReportSnapshot): ReportCheck[] {
  const { ready, supports, launch, controls } = snapshot
  const startParam = launch?.startParam
  const startDetail =
    startParam != null
      ? `startParam is ${JSON.stringify(startParam)}. Compare it with the deep link.`
      : 'No startParam in this launch. Confirm that matches how you opened the app.'
  return [
    alwaysHuman(ready, 'startParam.matchesDeepLink', startDetail),
    gate(ready, supports('links'), 'links.openLink', 'Opens an HTTPS page'),
    gate(
      ready,
      supports('links'),
      'links.openLink.tryInstantView',
      'Does not throw; Instant View when the client supports it',
    ),
    alwaysHuman(ready, 'backButton.press', 'Press the host or fallback back button and check the counter'),
    alwaysHuman(
      ready,
      'mainButton.appearance',
      `mode ${controls.main.mode}, ${controls.main.visible ? 'visible' : 'hidden'}; confirm the host or fallback button`,
    ),
    alwaysHuman(
      ready,
      'secondaryButton.appearance',
      `mode ${controls.secondary.mode}, ${controls.secondary.visible ? 'visible' : 'hidden'}; confirm the host or fallback button`,
    ),
    gate(
      ready,
      supports('closingConfirmation'),
      'closingConfirmation.prompt',
      'API set is probed separately; try to close and confirm the prompt',
    ),
    gate(ready, supports('haptics'), 'haptics.felt', 'Probe calls returned separately; vibration is not recorded'),
    gate(ready, supports('theme'), 'theme.followsHost', 'Confirm the scheme follows the host'),
    alwaysHuman(ready, 'dialog.alert', `Visible UI (mode ${controls.dialog.mode})`),
    alwaysHuman(ready, 'dialog.confirm', `Visible UI (mode ${controls.dialog.mode}); cancel is not an error`),
    alwaysHuman(ready, 'dialog.show', `Visible UI (mode ${controls.dialog.mode})`),
    gate(ready, supports('phone'), 'phone.request', 'Resolves or user_declined. May send the number to the bot.'),
    gate(ready, supports('qr'), 'qr.scan', 'Returns text or user_declined'),
    gate(ready, supports('qr'), 'qr.scan.cameraOnly', 'MAX camera-only option uses fileSelect=false'),
    gate(ready, supports('share'), 'share', 'Host share UI'),
    gate(ready, supports('location'), 'location.get', 'Returns a fix or user_declined'),
  ]
}

function gate(ready: boolean, supported: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'bridge not ready' }
  if (!supported) return { id, disposition: 'unsupported', detail: 'capability no' }
  return { id, disposition: 'needs-human', detail }
}

function alwaysHuman(ready: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'bridge not ready' }
  return { id, disposition: 'needs-human', detail }
}
