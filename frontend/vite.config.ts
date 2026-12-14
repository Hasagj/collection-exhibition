import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const repo = fileURLToPath(new URL('../', import.meta.url))
  const env = loadEnv(mode, repo, 'BACKEND_')
  const proxy = {
    '/api': {
      target: env.BACKEND_URL || 'http://localhost:8080',
      changeOrigin: true,
      timeout: 15_000,
      proxyTimeout: 15_000,
    },
  }
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
