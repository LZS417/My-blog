import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => ({
  root: fileURLToPath(new URL(mode === 'reader' ? './reader/' : './ui/', import.meta.url)),
  base: mode === 'reader' ? './' : '/',
  plugins: [vue()],
  publicDir: false,
  build: {
    outDir: fileURLToPath(new URL(mode === 'reader' ? '../.studio/reader/' : '../.studio/client/', import.meta.url)),
    emptyOutDir: true,
    // The visual editor is loaded only when an article opens, never by readers.
    chunkSizeWarningLimit: 1200,
  },
}))
