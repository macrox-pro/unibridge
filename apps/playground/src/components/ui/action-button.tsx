import { cn } from 'cn'

export function ActionButton(props: {
  label: string
  disabled?: boolean
  title?: string
  onClick: () => void
  testId?: string
  className?: string
  variant?: 'primary' | 'secondary' | 'destructive'
  size?: 'sm' | 'md'
}) {
  const variant = props.variant ?? 'secondary'
  const size = props.size ?? 'md'
  const variantClass =
    variant === 'primary'
      ? 'border-sky-600 bg-sky-600 text-white hover:bg-sky-500 disabled:border-sky-600/40 disabled:bg-sky-600/40 dark:border-sky-500 dark:bg-sky-500 dark:text-mist-950 dark:hover:bg-sky-400 dark:disabled:border-sky-500/40 dark:disabled:bg-sky-500/40'
      : variant === 'destructive'
        ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-500 disabled:border-rose-600/40 disabled:bg-rose-600/40 dark:border-rose-500 dark:bg-rose-500 dark:text-white dark:hover:bg-rose-400 dark:disabled:border-rose-500/40 dark:disabled:bg-rose-500/40'
        : 'border-mist-300 bg-white text-mist-900 hover:bg-mist-50 disabled:border-mist-200 disabled:bg-mist-50 disabled:text-mist-400 dark:border-mist-700 dark:bg-mist-800/70 dark:text-mist-100 dark:hover:bg-mist-800 dark:disabled:border-mist-800 dark:disabled:bg-mist-900/50 dark:disabled:text-mist-600'

  return (
    <button
      type="button"
      data-testid={props.testId}
      disabled={props.disabled}
      title={props.title ?? props.label}
      onClick={props.onClick}
      className={cn(
        'inline-flex items-center justify-center rounded-lg border font-medium transition-colors',
        'cursor-pointer disabled:cursor-not-allowed',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400',
        size === 'sm' ? 'min-h-9 px-2.5 py-1.5 text-xs' : 'min-h-11 px-3 py-2 text-sm',
        variantClass,
        props.className,
      )}
    >
      {props.label}
    </button>
  )
}
