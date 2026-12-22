import type { UnibridgeError } from '@unibridge/core'

import { HostSwitcher } from './host-switcher'
import { PageFrame } from './page-frame'

export function BridgeError(props: { scheme: string | null | undefined; error: UnibridgeError | undefined }) {
  const detail = props.error ? `${props.error.code} — ${props.error.message}` : 'The bridge did not connect.'

  return (
    <PageFrame scheme={props.scheme}>
      <HostSwitcher />
      <div data-testid="bridge-error" className="flex min-h-[50dvh] items-center justify-center">
        <p
          role="alert"
          className="max-w-lg rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          error: {detail}
        </p>
      </div>
    </PageFrame>
  )
}
