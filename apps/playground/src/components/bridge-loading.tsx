import { HostSwitcher } from './host-switcher'
import { PageFrame } from './page-frame'

export function BridgeLoading(props: { scheme: string | null | undefined }) {
  return (
    <PageFrame scheme={props.scheme}>
      <HostSwitcher />
      <div
        data-testid="bridge-loading"
        role="status"
        aria-live="polite"
        className="flex min-h-[50dvh] flex-col items-center justify-center gap-3"
      >
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-mist-300 border-t-sky-600 motion-reduce:animate-none dark:border-mist-700 dark:border-t-sky-400"
          aria-hidden="true"
        />
        <p className="text-sm text-mist-600 dark:text-mist-400">Connecting to the bridge…</p>
      </div>
    </PageFrame>
  )
}
