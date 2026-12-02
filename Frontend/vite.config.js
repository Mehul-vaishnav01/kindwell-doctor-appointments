import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  server: {
    fs: { allow: ['.', fileURLToPath(new URL('../shared', import.meta.url))] },
    proxy: { '/api': process.env.API_TARGET || 'http://127.0.0.1:4000' },
  },
})
