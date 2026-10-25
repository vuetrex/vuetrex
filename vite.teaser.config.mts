import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import glsl from 'vite-plugin-glsl'
import { isVuetrexElement } from './src/lib-components/compiler.js'

const resolve = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

// A standalone application build: bundle local Vuetrex source and all dependencies.
// Relative asset URLs support deployment at either a domain root or a subdirectory.
export default defineConfig({
  root: resolve('./workshops/workshop5/'),
  base: './',
  publicDir: resolve('./public/'),
  resolve: { alias: { '@': resolve('./src/') } },
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: isVuetrexElement } } }),
    glsl(),
  ],
  build: {
    outDir: resolve('./dist-teaser/'),
    emptyOutDir: true,
    target: 'es2022',
    minify: true,
    sourcemap: false,
  },
})
