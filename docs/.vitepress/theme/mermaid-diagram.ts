import { defineComponent, h, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useData } from 'vitepress'

let seq = 0

/**
 * A ```mermaid fence. Mermaid (~0.6 MB) is imported only on a page that has a diagram and only
 * after hydration, so no other page downloads it. Until the SVG is ready the fence shows its
 * source: the server and the first client render produce the same markup, so hydration matches,
 * and a source mermaid cannot parse simply stays on screen.
 */
export const MermaidDiagram = defineComponent({
  name: 'MermaidDiagram',
  props: {
    code: { type: String, required: true },
  },
  setup(props) {
    const { isDark } = useData()
    const svg = shallowRef('')
    // Kept for the lifetime of the instance: mermaid scopes element ids inside the SVG by it.
    const id = `mermaid-${++seq}`
    // Bumped by every draw and by unmount, so a slow draw cannot overwrite a newer one.
    let draw = 0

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
      }
    }

    onMounted(render)
    watch(isDark, render)
    onUnmounted(() => {
      draw += 1
    })

    return () =>
      svg.value
        ? h('div', { class: 'mermaid-diagram', innerHTML: svg.value })
        : h('pre', { class: 'mermaid-source' }, props.code)
  },
})
