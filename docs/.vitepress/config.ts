import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitepress'
import { buildInfo } from '../../scripts/build-info.mjs'
import docsExcludes from './docs-excludes.json'

/** Path prefix of the published site; `scripts/build-pages.mjs` passes the same value. */
const siteBase = process.env.UNIBRIDGE_SITE_BASE ?? '/unibridge/'
/** Absolute Pages origin+path; crawlers require absolute `og:image` / `twitter:image`. */
const siteOrigin = 'https://macrox-pro.github.io'
const siteUrl = `${siteOrigin}${siteBase}`
const siteImage = `${siteUrl}icon-128.png`
const siteDescription = 'One typed bridge API for Telegram, VK (OK), and MAX mini-apps.'
const repoUrl = 'https://github.com/macrox-pro/unibridge'
/** Local `docs:dev` points at the playground Vite server; Pages uses the published path. */
const playgroundUrl = process.argv.includes('dev') ? 'http://localhost:5173/' : `${siteUrl}playground/`

function pageHref(relativePath: string): string {
  if (relativePath === 'index.md') return siteUrl
  const path = relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
  return path ? `${siteUrl}${path}` : siteUrl
}

/** What this build is: shown in the nav and written to `build.json` (see docs/release.md). */
const build = buildInfo(fileURLToPath(new URL('../..', import.meta.url)))
const buildStamp = {
  text: `Built ${build.builtAt.slice(0, 16).replace('T', ' ')} UTC`,
  items: [
    { text: `Release v${build.version}`, link: `${repoUrl}/releases/tag/v${build.version}` },
    ...(build.commit === 'unknown'
      ? []
      : [{ text: `Commit ${build.commit.slice(0, 7)}`, link: `${repoUrl}/commit/${build.commit}` }]),
  ],
}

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
  title: 'UNIBRIDGE',
  description: siteDescription,
  base: siteBase,
  // Emit next to the repo root so the Pages deploy root is `site/`.
  outDir: '../site',
  cleanUrls: true,
  lastUpdated: true,
  // Keep maintainer materials in the git tree; do not publish them on Pages.
  // plans/agents: agent workflow. decisions: internal ADRs. release.md: npm/CI publish guide.
  srcExclude: [
    ...docsExcludes.internalDirectories.map((directory) => `**/${directory}/**`),
    ...docsExcludes.internalFiles,
  ],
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
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'UNIBRIDGE' }],
    ['meta', { property: 'og:title', content: 'UNIBRIDGE' }],
    ['meta', { property: 'og:description', content: siteDescription }],
    ['meta', { property: 'og:url', content: siteUrl }],
    ['meta', { property: 'og:image', content: siteImage }],
    ['meta', { name: 'twitter:card', content: 'summary' }],
    ['meta', { name: 'twitter:title', content: 'UNIBRIDGE' }],
    ['meta', { name: 'twitter:description', content: siteDescription }],
    ['meta', { name: 'twitter:image', content: siteImage }],
  ],
  transformHead({ pageData }) {
    const href = pageHref(pageData.relativePath)
    return [
      ['link', { rel: 'canonical', href }],
      ['meta', { property: 'og:url', content: href }],
    ]
  },
  markdown: {
    config(md) {
      const fence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        if (token.info.trim() !== 'mermaid')
          return fence?.(tokens, idx, options, env, self) ?? self.renderToken(tokens, idx, options)
        // Rendered by `MermaidDiagram` (theme/index.ts), which loads mermaid only on this page.
        return `<MermaidDiagram code="${md.utils.escapeHtml(token.content)}" />`
      }
    },
  },
  vite: {
    plugins: [escapeMarkdownMustache()],
    // Only the lazy Mermaid runtime and parser need this allowance.
    // scripts/check-site.mjs enforces 500 kB for every other chunk.
    build: { chunkSizeWarningLimit: 700 },
  },
  async buildEnd({ outDir }) {
    await writeFile(resolve(outDir, 'build.json'), `${JSON.stringify(build, null, 2)}\n`)
  },
  themeConfig: {
    // Copied from apps/playground/public into docs/public; VitePress prefixes `base`.
    logo: '/icon-128.png',
    // VPNavBarTitle renders siteTitle with v-html so UNI can be bold and BRIDGE light.
    siteTitle:
      '<span class="ub-brand" aria-label="UNIBRIDGE"><span class="ub-brand-uni">UNI</span><span class="ub-brand-bridge">BRIDGE</span></span>',

    // Consumer nav: install/use the library — not repo maintainer workflows.
    nav: [
      { text: 'Guide', link: '/conception' },
      { text: 'API', link: '/api' },
      { text: 'Platforms', link: '/platforms/mapping' },
      { text: 'Packages', link: '/packages' },
      { text: 'Playground', link: playgroundUrl },
      // Which build is live: the version in the menu bar, the commit and time behind it.
      { text: `v${build.version}`, items: [buildStamp] },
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
          { text: 'Why unibridge', link: '/conception' },
          { text: 'How it works', link: '/how-it-works' },
          { text: 'Host controls and fallbacks', link: '/architecture/fallback-providers' },
        ],
      },
      {
        text: 'Packages',
        items: [
          { text: 'Overview', link: '/packages' },
          { text: 'API overview', link: '/api' },
          { text: 'Core', link: '/api/core' },
          { text: 'Features', link: '/api/features' },
          { text: 'React', link: '/api/react' },
          { text: 'Vue', link: '/api/vue' },
          { text: 'Signed payload', link: '/api/signed-payload' },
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
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/macrox-pro/unibridge' }],
    search: { provider: 'local' },
    outline: { level: [2, 3] },
    editLink: {
      pattern: 'https://github.com/macrox-pro/unibridge/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    lastUpdated: {
      text: 'Updated',
      formatOptions: {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'UTC',
        timeZoneName: 'short',
      },
    },
    docFooter: {
      prev: 'Previous',
      next: 'Next',
    },
    footer: {
      message: 'MIT License',
      copyright: 'Published on GitHub Pages · for local mini-app hosts use an HTTPS tunnel (for example Tuna).',
    },
  },
})
