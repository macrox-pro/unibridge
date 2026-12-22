import { applyPreviewHost, getPreviewSession, MOCK_HOSTS, type MockHost } from '../lib/host-preview'

import { Panel } from './ui/panel'

const HOST_LABELS: Record<'auto' | MockHost, string> = {
  auto: 'Auto (detect)',
  telegram: 'Telegram mock',
  vk: 'VK mock',
  ok: 'OK mock',
  max: 'MAX mock',
  browser: 'Browser mock',
  fail: 'Fail mock',
}

/** Preview host card. Renders nothing inside a real mini-app WebView. */
export function HostSwitcher() {
  const preview = getPreviewSession()
  if (!preview.allowed) return null

  return (
    <Panel title="Preview host">
      {preview.warning ? (
        <p
          data-testid="mock-warning"
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
        >
          {preview.warning}
        </p>
      ) : null}
      <select
        data-testid="host-switcher"
        aria-label="Preview host"
        className="w-full rounded-md border border-mist-300 bg-white px-2 py-1.5 text-sm text-mist-950 dark:border-mist-700 dark:bg-mist-900 dark:text-mist-50"
        value={preview.mock ?? 'auto'}
        onChange={(event) => applyPreviewHost(event.target.value as 'auto' | MockHost)}
      >
        <option value="auto">{HOST_LABELS.auto}</option>
        {MOCK_HOSTS.map((host) => (
          <option key={host} value={host}>
            {HOST_LABELS[host]}
          </option>
        ))}
      </select>
    </Panel>
  )
}
