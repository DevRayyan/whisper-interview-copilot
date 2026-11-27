import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// In development the API runs on `php artisan serve`. In production Laravel serves this build
// from public/spa, so assets are requested from /spa/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/spa/' : '/',
  plugins: [react()],
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8765', changeOrigin: true } } },
  build: { outDir: '../api/public/spa', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))
