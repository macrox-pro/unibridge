import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    target: 'es2022',
    sourcemap: true,
    minify: false,
    lib: {
      entry: { index: 'src/index.ts', vite: 'src/vite/index.ts', mock: 'src/mock/index.ts' },
      formats: ['es'],
    },
    rolldownOptions: {
      // Keep the SDK and Vite outside the library; consumers bundle them.
      external: [/^@vkontakte\//, /^vite($|\/)/, /^node:/],
    },
  },
})
