import type { BackState } from '@unibridge/core'

export function FallbackBackButton(props: { state: BackState }) {
  return (
    <div className="my-2">
      <button
        type="button"
        data-testid="fallback-back"
        onClick={props.state.press}
        className="min-h-11 cursor-pointer rounded-lg border border-mist-300 bg-white px-3 py-2 text-sm font-medium text-mist-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-mist-700 dark:bg-mist-900 dark:text-mist-100 dark:focus-visible:outline-sky-400"
      >
        ← Back (fallback)
      </button>
    </div>
  )
}
