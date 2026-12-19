import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'

// oxlint-disable-next-line import/no-unassigned-import -- VitePress theme stylesheet
import './custom.css'

export default {
  extends: DefaultTheme,
} satisfies Theme
