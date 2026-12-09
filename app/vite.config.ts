/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['@capacitor/core'],
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        headers: { 'Tailscale-User-Login': 'dev@openchef.local' },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
