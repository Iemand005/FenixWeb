import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: {
    outDir: fileURLToPath(new URL('../../docs/ShaderSaver', import.meta.url)),
    emptyOutDir: false,
  },
})
