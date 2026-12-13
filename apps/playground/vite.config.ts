import react from '@vitejs/plugin-react'
import { unibridge } from '@unibridge/core/vite'
import { defineConfig } from 'vite'

// `vite build --mode telegram` keeps only Telegram; the default keeps every platform.
export default defineConfig({
  plugins: [react(), unibridge()],
})
