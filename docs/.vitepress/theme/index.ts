import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'

import { MermaidDiagram } from './mermaid-diagram'

// oxlint-disable-next-line import/no-unassigned-import -- VitePress theme stylesheet
import './custom.css'

export default {
  extends: DefaultTheme,
  // The tag that `markdown.config` in config.ts emits for ```mermaid fences.
  enhanceApp: ({ app }) => {
    app.component('MermaidDiagram', MermaidDiagram)
  },
} satisfies Theme
