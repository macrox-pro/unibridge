import type { ReportCheck, ReportSnapshot } from './types'

export function buildHumanChecks(snapshot: ReportSnapshot): ReportCheck[] {
  const { ready, supports, launch, controls, platform } = snapshot
  const startParam = launch?.startParam
  const startDetail =
    startParam != null
      ? `startParam is ${JSON.stringify(startParam)}. Compare it with the deep link.`
      : 'No startParam in this launch. Confirm that matches how you opened the app.'
  const checks: ReportCheck[] = [
    alwaysHuman(ready, 'startParam.matchesDeepLink', startDetail),
    gate(ready, supports('links'), 'links.openLink', 'Opens an HTTPS page'),
  ]
  // Platform option buttons (and matching report rows) only for that host.
  if (platform === 'telegram') {
    checks.push(
      gate(
        ready,
        supports('links'),
        'links.openLink.tryInstantView',
        'Does not throw; Instant View when the client supports it',
      ),
    )
  }
  checks.push(
    alwaysHuman(
      ready,
      'backButton.press',
      `mode ${controls.back.mode}, ${controls.back.visible ? 'visible' : 'hidden'}; toggle the back button, press it, and check the counter`,
    ),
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
  )
  if (platform === 'max') {
    checks.push(
      gate(
        ready,
        supports('haptics'),
        'haptics.impact.disableVibrationFallback',
        'Call with max.disableVibrationFallback; vibration is not recorded',
      ),
    )
  }
  checks.push(
    gate(ready, supports('theme'), 'theme.followsHost', 'Confirm the scheme follows the host'),
    alwaysHuman(ready, 'dialog.alert', `Visible UI (mode ${controls.dialog.mode})`),
    alwaysHuman(ready, 'dialog.confirm', `Visible UI (mode ${controls.dialog.mode}); cancel is not an error`),
    alwaysHuman(ready, 'dialog.show', `Visible UI (mode ${controls.dialog.mode})`),
    gate(ready, supports('phone'), 'phone.request', 'Resolves or user_declined. May send the number to the bot.'),
    gate(ready, supports('qr'), 'qr.scan', 'Returns text or user_declined; host defaults apply'),
    gate(ready, supports('share'), 'share', 'Host share UI'),
    gate(ready, supports('location'), 'location.get', 'Returns a fix or user_declined'),
  )
  return checks
}

function gate(ready: boolean, supported: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'Not connected yet' }
  if (!supported) return { id, disposition: 'unsupported', detail: 'Not available on this host' }
  return { id, disposition: 'needs-human', detail }
}

function alwaysHuman(ready: boolean, id: string, detail: string): ReportCheck {
  if (!ready) return { id, disposition: 'pending', detail: 'Not connected yet' }
  return { id, disposition: 'needs-human', detail }
}
