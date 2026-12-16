import type { Plugin } from 'vite'
import { defineConfig } from 'vitepress'

const siteBase = '/unibridge/'
/** Absolute Pages URL so VitePress does not treat playground as an in-docs route. */
const playgroundUrl = 'https://macrox-pro.github.io/unibridge/playground/'

/**
 * Markdown in this repo uses JSX/Vue examples with `{{` / `}}`. VitePress compiles each page
 * as a Vue SFC, so unescaped mustaches break the build. HTML entities survive the template
 * compiler and render as `{` / `}` in the browser (including inside code fences).
 */
function escapeMarkdownMustache(): Plugin {
  return {
    name: 'unibridge-escape-markdown-mustache',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('.md')) return null
      if (!code.includes('{{') && !code.includes('}}')) return null
      return code.replaceAll('{{', '&#123;&#123;').replaceAll('}}', '&#125;&#125;')
    },
  }
}

export default defineConfig({
  title: 'unibridge',
  description: 'One typed bridge API for Telegram, VK (OK), and MAX mini-apps.',
  base: siteBase,
  // Emit next to the repo root so the Pages deploy root is `site/`.
  outDir: '../site',
  cleanUrls: true,
  // Agent workflow / plan stubs stay in-repo but are not part of the public site.
  srcExclude: ['**/plans/**', '**/agents/**'],
  // Playground is merged into `site/playground/` by `yarn pages:build`, not authored as Markdown.
  ignoreDeadLinks: [(url) => url.includes('/playground')],
  vite: {
    plugins: [escapeMarkdownMustache()],
  },
  themeConfig: {
    nav: [
      { text: 'Getting started', link: '/' },
      { text: 'Playground', link: playgroundUrl },
      { text: 'Packages', link: '/packages' },
      { text: 'Platforms', link: '/platforms/mapping' },
      { text: 'Architecture', link: '/system-architecture' },
      { text: 'Release', link: '/release' },
    ],
    sidebar: [
      {
        text: 'Start',
        items: [
          { text: 'Getting started', link: '/' },
          { text: 'Playground', link: playgroundUrl },
          { text: 'Packages', link: '/packages' },
          { text: 'Conception', link: '/conception' },
          { text: 'Architecture', link: '/system-architecture' },
          { text: 'Release & Pages', link: '/release' },
        ],
      },
      {
        text: 'Platforms',
        items: [
          { text: 'Capability matrix', link: '/platforms/mapping' },
          { text: 'Methods', link: '/platforms/methods' },
          { text: 'Telegram', link: '/platforms/telegram' },
          { text: 'VK / OK', link: '/platforms/vk' },
          { text: 'MAX', link: '/platforms/max' },
          { text: 'Signed payload', link: '/platforms/signed-payload' },
          { text: 'Manual verification', link: '/platforms/manual-verification' },
        ],
      },
      {
        text: 'Architecture',
        items: [
          { text: 'Fallback providers', link: '/architecture/fallback-providers' },
          { text: 'ADRs', link: '/decisions/0001-yarn-node-modules' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/macrox-pro/unibridge' }],
    search: { provider: 'local' },
    footer: {
      message: 'MIT License',
      copyright: 'Published on GitHub Pages · live mini-app iteration still uses a local HTTPS tunnel (Tuna).',
    },
  },
})
