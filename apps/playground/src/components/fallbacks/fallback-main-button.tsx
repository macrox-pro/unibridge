import type { ButtonState } from '@unibridge/core'

export function FallbackMainButton(props: { state: ButtonState }) {
  return (
    <div className="my-2">
      <button
        type="button"
        data-testid="fallback-main"
        disabled={props.state.disabled || props.state.loading}
        onClick={props.state.press}
        style={{
          background: props.state.color ?? '#2481cc',
          color: props.state.textColor ?? '#fff',
        }}
        className="min-h-11 cursor-pointer rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-400"
      >
        {props.state.loading ? '…' : props.state.text} (fallback)
      </button>
    </div>
  )
}
