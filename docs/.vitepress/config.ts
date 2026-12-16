import type { Plugin } from 'vite'
import { defineConfig } from 'vitepress'

const siteBase = '/unibridge/'
/** Absolute Pages origin+path; crawlers require absolute `og:image` / `twitter:image`. */
const siteOrigin = 'https://macrox-pro.github.io'
const siteUrl = `${siteOrigin}${siteBase}`
const siteImage = `${siteUrl}icon-128.png`
const siteDescription = 'One typed bridge API for Telegram, VK (OK), and MAX mini-apps.'
/** Absolute Pages URL so VitePress does not treat playground as an in-docs route. */
const playgroundUrl = `${siteUrl}playground/`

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
  description: siteDescription,
  base: siteBase,
  // Emit next to the repo root so the Pages deploy root is `site/`.
  outDir: '../site',
  cleanUrls: true,
  lastUpdated: true,
  // Agent workflow / plan stubs stay in-repo but are not part of the public site.
  srcExclude: ['**/plans/**', '**/agents/**'],
  // Playground is merged into `site/playground/` by `yarn pages:build`, not authored as Markdown.
  ignoreDeadLinks: [(url) => url.includes('/playground')],
  // VitePress applies `base` to `themeConfig.logo`, but not always to `head` hrefs — pin the
  // project Pages prefix so favicons are not root-absolute on github.io. Share tags use absolute
  // https URLs under `/unibridge/` because Open Graph crawlers do not resolve site-relative paths.
  head: [
    ['link', { rel: 'icon', href: `${siteBase}favicon.ico`, sizes: 'any' }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${siteBase}favicon-32x32.png` }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '64x64', href: `${siteBase}favicon-64x64.png` }],
    ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: `${siteBase}apple-touch-icon.png` }],
    ['link', { rel: 'canonical', href: siteUrl }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'unibridge' }],
    ['meta', { property: 'og:title', content: 'unibridge' }],
    ['meta', { property: 'og:description', content: siteDescription }],
    ['meta', { property: 'og:url', content: siteUrl }],
    ['meta', { property: 'og:image', content: siteImage }],
    ['meta', { name: 'twitter:card', content: 'summary' }],
    ['meta', { name: 'twitter:title', content: 'unibridge' }],
    ['meta', { name: 'twitter:description', content: siteDescription }],
    ['meta', { name: 'twitter:image', content: siteImage }],
  ],
  vite: {
    plugins: [escapeMarkdownMustache()],
  },
  themeConfig: {
    // Copied from apps/playground/public into docs/public; VitePress prefixes `base`.
    logo: '/icon-128.png',
    siteTitle: 'unibridge',
    // Top nav mirrors telegram-mini-apps: few primary sections (guide / platforms / packages).
    nav: [
      { text: 'Guide', link: '/conception' },
      { text: 'Platforms', link: '/platforms/mapping' },
      { text: 'Packages', link: '/packages' },
      { text: 'Playground', link: playgroundUrl },
    ],
    sidebar: [
      {
        text: 'Start here',
        items: [
          { text: 'Introduction', link: '/' },
          { text: 'Playground', link: playgroundUrl },
        ],
      },
      {
        text: 'Guide',
        items: [
          { text: 'Conception', link: '/conception' },
          { text: 'Architecture', link: '/system-architecture' },
          { text: 'Host chrome & fallbacks', link: '/architecture/fallback-providers' },
          { text: 'Release & GitHub Pages', link: '/release' },
        ],
      },
      {
        text: 'Packages',
        items: [{ text: 'Overview', link: '/packages' }],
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
        text: 'Reference',
        items: [{ text: 'Architecture decisions', link: '/decisions/' }],
      },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/macrox-pro/unibridge' }],
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    editLink: {
      pattern: 'https://github.com/macrox-pro/unibridge/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    lastUpdated: { text: 'Updated' },
    docFooter: {
      prev: 'Previous',
      next: 'Next',
    },
    footer: {
      message: 'MIT License',
      copyright: 'Published on GitHub Pages · live mini-app iteration still uses a local HTTPS tunnel (Tuna).',
    },
  },
})
