import stylex from '@stylexjs/unplugin'
import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  plugins: [stylex.vite({ dev: false, runtimeInjection: false, useCSSLayers: true })],
  test: {
    globals: true,
    environment: 'node',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
