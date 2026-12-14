import { cn } from '../../lib/cn'

export function ActionButton(props: {
  label: string
  disabled?: boolean
  onClick: () => void
  testId?: string
  className?: string
  variant?: 'primary' | 'secondary'
}) {
  const variant = props.variant ?? 'secondary'
  return (
    <button
      type="button"
      data-testid={props.testId}
      disabled={props.disabled}
      title={props.disabled ? 'unsupported' : props.label}
      onClick={props.onClick}
      className={cn(
        'inline-flex min-h-11 items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium',
        'cursor-pointer disabled:cursor-not-allowed',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400',
        'disabled:opacity-50',
        variant === 'primary'
          ? 'border-sky-600 bg-sky-600 text-white hover:bg-sky-500 dark:border-sky-400 dark:bg-sky-500 dark:hover:bg-sky-400'
          : 'border-mist-300 bg-white text-mist-900 hover:bg-mist-50 dark:border-mist-700 dark:bg-mist-900 dark:text-mist-100 dark:hover:bg-mist-800',
        props.className,
      )}
    >
      {props.label}
      {props.disabled ? ' (unsupported)' : ''}
    </button>
  )
}
