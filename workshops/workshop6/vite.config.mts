import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import glsl from 'vite-plugin-glsl'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  plugins: [vue({ template: { compilerOptions: { isCustomElement: tag => tag.startsWith('vx-') } } }), glsl()],
  build: {
    outDir: '../../dist-workshop6',
    emptyOutDir: true,
    target: 'esnext',
    chunkSizeWarningLimit: 1800,
  },
})
