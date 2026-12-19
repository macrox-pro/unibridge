import type { UnibridgeUser } from '@unibridge/core'

import { ActionButton } from './ui/action-button'
import { Panel } from './ui/panel'

/** Optional fields that exist on `UnibridgeUser`. Show a row only when the launch object has a value. */
const USER_FIELDS = ['firstName', 'lastName', 'username', 'languageCode', 'photoUrl'] as const

export function UserPanel(props: { user: UnibridgeUser | undefined; onCopyId: (id: string) => void }) {
  const user = props.user
  const id = typeof user?.id === 'string' && user.id.length > 0 ? user.id : undefined
  const rows = user
    ? USER_FIELDS.flatMap((key) => {
        const value = user[key]
        return typeof value === 'string' && value.length > 0 ? [{ key, value }] : []
      })
    : []

  return (
    <Panel
      title="User"
      actions={
        id ? <ActionButton testId="copy-user-id" label="Copy ID" size="sm" onClick={() => props.onCopyId(id)} /> : null
      }
    >
      {id ? (
        <div
          data-testid="launch-user-id"
          className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-3 dark:border-sky-800 dark:bg-sky-950/50"
        >
          <p className="text-[11px] leading-none text-sky-700 dark:text-sky-300">id</p>
          <p className="mt-2 break-all font-mono text-lg font-semibold tracking-tight text-mist-950 dark:text-mist-50">
            {id}
          </p>
        </div>
      ) : (
        <p data-testid="launch-user-id" className="text-sm text-mist-600 dark:text-mist-400">
          This platform does not expose a user id.
        </p>
      )}

      {user ? (
        rows.length > 0 ? (
          <dl data-testid="launch-user" className="grid grid-cols-1 gap-2">
            {rows.map((row) => (
              <div
                key={row.key}
                className="rounded-lg border border-mist-200/80 bg-mist-50/70 px-3 py-2 dark:border-mist-800/80 dark:bg-mist-950/50"
              >
                <dt className="text-[11px] leading-none text-mist-500 dark:text-mist-400">{row.key}</dt>
                <dd className="mt-1 break-all font-mono text-xs font-medium text-mist-900 dark:text-mist-100">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null
      ) : (
        <p data-testid="launch-user" className="text-sm text-mist-600 dark:text-mist-400">
          There is no mini-app user.
        </p>
      )}

      <p className="text-xs text-mist-500 dark:text-mist-400">Not trusted. Verify signedPayload on a backend.</p>
    </Panel>
  )
}
