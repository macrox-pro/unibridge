import type { DialogState } from '@unibridge/core'

import { cn } from '../../lib/cn'
import { ActionButton } from '../ui/action-button'
import { controlGap, panelGap, panelPad } from '../ui/panel'

export function FallbackDialog(props: DialogState) {
  const current = props.current
  if (!current) return null

  return (
    <div
      data-testid="fallback-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 text-mist-900"
    >
      <div
        className={cn(
          'flex w-full max-w-sm flex-col rounded-xl border border-mist-200 bg-white shadow-xl dark:border-mist-700 dark:bg-mist-900 dark:text-mist-100',
          panelPad,
          panelGap,
        )}
      >
        {current.kind === 'alert' ? (
          <>
            <p className="text-sm">{current.message}</p>
            <ActionButton label="OK" variant="primary" onClick={() => current.resolve()} />
          </>
        ) : null}
        {current.kind === 'confirm' ? (
          <>
            <p className="text-sm">{current.message}</p>
            <div className={cn('flex flex-wrap', controlGap)}>
              <ActionButton label="Cancel" onClick={() => current.resolve(false)} />
              <ActionButton label="OK" variant="primary" onClick={() => current.resolve(true)} />
            </div>
          </>
        ) : null}
        {current.kind === 'show' ? (
          <>
            {current.request.title ? <h3 className="text-base font-semibold">{current.request.title}</h3> : null}
            <p className="text-sm">{current.request.message}</p>
            <div className={cn('flex flex-wrap', controlGap)}>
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
