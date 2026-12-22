import { applyPreviewHost, MOCK_HOSTS, type MockHost } from '../lib/host-preview'

const HOST_LABELS: Record<'auto' | MockHost, string> = {
  auto: 'Auto (detect)',
  telegram: 'Telegram mock',
  vk: 'VK mock',
  ok: 'OK mock',
  max: 'MAX mock',
  browser: 'Browser mock',
  fail: 'Fail mock',
}

export function HostSwitcher(props: { mock: MockHost | null }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-mist-600 dark:text-mist-400">
      Preview host
      <select
        data-testid="host-switcher"
        className="rounded-md border border-mist-300 bg-white px-2 py-1.5 text-sm text-mist-950 dark:border-mist-700 dark:bg-mist-900 dark:text-mist-50"
        value={props.mock ?? 'auto'}
        onChange={(event) => applyPreviewHost(event.target.value as 'auto' | MockHost)}
      >
        <option value="auto">{HOST_LABELS.auto}</option>
        {MOCK_HOSTS.map((host) => (
          <option key={host} value={host}>
            {HOST_LABELS[host]}
          </option>
        ))}
      </select>
    </label>
  )
}
