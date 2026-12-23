import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { createReadStream, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { scenes } from './theme/gallery.js'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { sceneElements } from '../examples/src/elements.config.ts'
import { nav, sidebar } from './navigation.js'

const base = '/docs/'
const sources = fileURLToPath(new URL('../examples/src/', import.meta.url))
const isExample = name => /^[\w.-]+\.(vue|ts)$/.test(name)

/** @type {import('vitepress').UserConfig} */
export default {
  base,
  lang: 'en-US',
  title: 'Vuetrex',
  description: 'Author reactive Three.js scenes with Vue components and procedural geometry.',
  srcExclude: ['README.md', 'container-layout-proposal.md', 'superpowers/**', 'architecture.md', 'design/**'],
  head: [['link', { rel: 'stylesheet', href: base + 'source/controls.css' }], ['link', { rel: 'icon', href: base + 'vuetrex.svg' }]],
  markdown: { lineNumbers: true },
  vue: { template: { compilerOptions: { isCustomElement: sceneElements.isCustomElement } } },
  vite: {
    // Only invalidate posters whose rendered pixels changed.
    define: {
      __VX_PREVIEWS__: JSON.stringify(Object.fromEntries(scenes.map(([name]) => {
        const image = readFileSync(new URL('../public/previews/' + name + '.jpg', import.meta.url))
        return [name, createHash('sha256').update(image).digest('hex').slice(0, 12)]
      }))),
    },
    resolve: {
      alias: [
        { find: /^@vuetrex\/vuetrex\/compiler$/, replacement: fileURLToPath(new URL('../../dist/compiler.js', import.meta.url)) },
        { find: /^@vuetrex\/vuetrex$/, replacement: fileURLToPath(new URL('../../dist/vuetrex.es.js', import.meta.url)) },
      ],
    },
    plugins: [{
      name: 'vuetrex-example-sources',
      configureServer(server) {
        server.middlewares.use(base + 'source/', (req, res, next) => {
          const name = req.url.slice(1).split('?')[0]
          if (!isExample(name)) return next()
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          createReadStream(join(sources, name)).on('error', next).pipe(res)
        })
      },
    }],
  },
  // Keep public source URLs stable, without storing a second copy in Git.
  async buildEnd({ outDir }) {
    await mkdir(join(outDir, 'source'), { recursive: true })
    for (const file of (await readdir(sources)).filter(isExample)) {
      await copyFile(join(sources, file), join(outDir, 'source', file))
    }
  },
  themeConfig: {
    logo: { src: '/logo.png', alt: 'Vuetrex' },
    siteTitle: false,
    socialLinks: [{ icon: 'github', link: 'https://github.com/vuetrex/vuetrex' }],
    editLink: {
      pattern: 'https://github.com/vuetrex/vuetrex/edit/develop/docs/:path',
      text: 'Edit this page on GitHub',
    },
    search: { provider: 'local' },
    nav, sidebar,
    outline: { level: [2, 3] },
  },
}
