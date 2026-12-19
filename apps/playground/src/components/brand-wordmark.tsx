import { cn } from 'cn'

/** Two-weight UNIBRIDGE mark: UNI bold, BRIDGE light. */
export function BrandWordmark(props: { className?: string }) {
  return (
    <span className={cn('brand-wordmark', props.className)} aria-label="UNIBRIDGE">
      <span className="brand-wordmark-uni" aria-hidden="true">
        UNI
      </span>
      <span className="brand-wordmark-bridge" aria-hidden="true">
        BRIDGE
      </span>
    </span>
  )
}
