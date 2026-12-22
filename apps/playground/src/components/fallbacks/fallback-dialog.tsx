import { useEffect, useRef } from 'react'
import type { DialogButton, DialogButtonStyle, DialogState, PendingDialog } from '@unibridge/core'

import { cn } from 'cn'
import { ActionButton } from '../ui/action-button'
import { controlGap, panelGap, panelPad } from '../ui/panel'

/** Styles that Telegram allows without caller text. */
const STYLE_LABELS: Partial<Record<DialogButtonStyle, string>> = {
  ok: 'OK',
  close: 'Close',
  cancel: 'Cancel',
}

function dialogLabel(current: PendingDialog): string {
  if (current.kind === 'show') return current.request.title ?? current.request.message
  return current.message
}

/** Visible label: caller text wins; otherwise the style name, capitalized. */
function buttonLabel(button: DialogButton): string {
  if (button.text) return button.text
  return STYLE_LABELS[button.style ?? 'default'] ?? button.id
}

function buttonVariant(style: DialogButtonStyle | undefined): 'primary' | 'secondary' | 'destructive' {
  if (style === 'destructive') return 'destructive'
  if (style === 'ok' || style === 'default' || style === undefined) return 'primary'
  return 'secondary'
}

/** Escape dismisses: alerts close, confirms resolve `false`, shows pick the cancel button. */
function cancelDialog(current: PendingDialog): void {
  if (current.kind === 'alert') current.resolve()
  else if (current.kind === 'confirm') current.resolve(false)
  else {
    const cancel = current.request.buttons?.find((button) => button.style === 'cancel')
    current.resolve(cancel?.id ?? null)
  }
}

export function FallbackDialog(props: DialogState) {
  const current = props.current
  const panelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!current) return
    // Move focus into the dialog; the first action button is the natural entry point.
    const firstButton = panelRef.current?.querySelector('button')
    if (firstButton instanceof HTMLElement) firstButton.focus()
  }, [current])

  if (!current) return null

  return (
    <div
      data-testid="fallback-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={dialogLabel(current)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') cancelDialog(current)
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 text-mist-900"
    >
      <div
        ref={panelRef}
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
                  label={buttonLabel(button)}
                  variant={buttonVariant(button.style)}
                  testId={button.style === 'destructive' ? 'dialog-destructive' : undefined}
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
