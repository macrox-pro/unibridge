import { defineComponent, h, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useData } from 'vitepress'

let seq = 0

/** Runs `fn` when the main thread has spare time — no forced deadline; returns the cancel. */
function whenIdle(fn: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(fn)
    return () => cancelIdleCallback(id)
  }
  fn()
  return () => {}
}

/**
 * A ```mermaid fence. Nothing runs at mount: when the section nears the viewport and the main
 * thread is idle, mermaid (~0.6 MB) is imported and the SVG is drawn, so hydration, reactions
 * and page transitions are never blocked. While it loads, a spinner placeholder of the final
 * height keeps the layout steady. Before that — and when a diagram cannot parse — the fence
 * shows its source, which is also what the server render and no-JS see.
 */
export const MermaidDiagram = defineComponent({
  name: 'MermaidDiagram',
  props: {
    code: { type: String, required: true },
  },
  setup(props) {
    const { isDark } = useData()
    const svg = shallowRef('')
    const loading = shallowRef(false)
    const host = shallowRef<HTMLElement | null>(null)
    // Kept for the lifetime of the instance: mermaid scopes element ids inside the SVG by it.
    const id = `mermaid-${++seq}`
    // Roughly the drawn height, so swapping source → spinner → SVG does not shift the layout.
    const reserve = `${Math.min(Math.max(props.code.split('\n').length * 24 + 32, 96), 560)}px`
    // Bumped by every draw and by unmount, so a slow draw cannot overwrite a newer one.
    let draw = 0
    let cancelWork: (() => void) | undefined
    let observer: IntersectionObserver | undefined

    async function render(): Promise<void> {
      const current = ++draw
      try {
        const { default: mermaid } = await import('mermaid')
        // Text is measured before layout: measure with the fonts the page shows.
        await document.fonts.ready
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark.value ? 'dark' : 'default',
          // Natural size in a scrolling container (custom.css): squeezed into the text column, a
          // wide diagram shrinks its labels to a few pixels.
          flowchart: { useMaxWidth: false },
        })
        const next = await mermaid.render(id, props.code)
        if (current === draw) svg.value = next.svg
      } catch {
        // Keep the source visible: there is nothing better to show for a rejected diagram.
      } finally {
        if (current === draw) loading.value = false
      }
    }

    /** Runs one render pass in an idle slot; a theme switch re-schedules instead of stacking. */
    function schedule(): void {
      cancelWork?.()
      loading.value = true
      cancelWork = whenIdle(() => {
        void render()
      })
    }

    onMounted(() => {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          observer?.disconnect()
          observer = undefined
          schedule()
        },
        { rootMargin: '240px' },
      )
      if (host.value) observer.observe(host.value)
    })
    // Redraw only what is already on screen; an off-screen diagram draws with the current theme.
    watch(isDark, () => {
      if (svg.value) schedule()
    })
    onUnmounted(() => {
      draw += 1
      cancelWork?.()
      observer?.disconnect()
    })

    return () =>
      h(
        'div',
        { ref: host },
        svg.value
          ? h('div', { class: 'mermaid-diagram', innerHTML: svg.value })
          : loading.value
            ? h('div', { class: 'mermaid-loading', style: { minHeight: reserve } }, [
                h('span', { class: 'mermaid-spinner', 'aria-hidden': 'true' }),
                h('span', 'Loading diagram…'),
              ])
            : h('pre', { class: 'mermaid-source' }, props.code),
      )
  },
})
