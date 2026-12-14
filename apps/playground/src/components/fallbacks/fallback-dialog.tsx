import type { DialogState } from '@unibridge/core'

import { ActionButton } from '../ui/action-button'

export function FallbackDialog(props: DialogState) {
  const current = props.current
  if (!current) return null

  return (
    <div
      data-testid="fallback-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 text-mist-900"
    >
      <div className="w-full max-w-sm rounded-xl border border-mist-200 bg-white p-4 shadow-xl dark:border-mist-700 dark:bg-mist-900 dark:text-mist-100">
        {current.kind === 'alert' ? (
          <>
            <p className="mb-4 text-sm">{current.message}</p>
            <ActionButton label="OK" variant="primary" onClick={() => current.resolve()} />
          </>
        ) : null}
        {current.kind === 'confirm' ? (
          <>
            <p className="mb-4 text-sm">{current.message}</p>
            <div className="flex flex-wrap gap-2">
              <ActionButton label="Cancel" onClick={() => current.resolve(false)} />
              <ActionButton label="OK" variant="primary" onClick={() => current.resolve(true)} />
            </div>
          </>
        ) : null}
        {current.kind === 'show' ? (
          <>
            {current.request.title ? <h3 className="mb-2 text-base font-semibold">{current.request.title}</h3> : null}
            <p className="mb-4 text-sm">{current.request.message}</p>
            <div className="flex flex-wrap gap-2">
              {(current.request.buttons ?? [{ id: 'ok', text: 'OK' }]).map((button) => (
                <ActionButton
                  key={button.id}
                  label={button.text ?? button.style ?? button.id}
                  onClick={() => current.resolve(button.id)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
