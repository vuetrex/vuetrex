import { isVuetrexElement } from '../../src/lib-components/compiler.ts'
import { fileURLToPath } from 'node:url'

/**
 * @type {import('vitepress').UserConfig}
 */
export default {
    lang: "en-US",
    title: 'Vuetrex',
    description: 'Reactive 3D diagrams built with Vue components',
    srcExclude: [
        'README.md',
        'container-layout-proposal.md',
        'superpowers/**',
    ],
    locales: {
        '/': {
            lang: 'en-US',
            title: 'Vuetrex',
            description: 'Reactive 3D diagrams built with Vue components'
        }
    },
    head: [
        ['link', {rel: 'icon', href: `/favicon.ico`}]
    ],
    markdown: {
        lineNumbers: true
    },
    vue: {
        template: {
            compilerOptions: {
                isCustomElement: isVuetrexElement
            }
        }
    },
    vite: {
        resolve: {
            alias: {
                // Interactive examples use the public package import while the
                // documentation executes the freshly built local artifact.
                '@exceeder/vuetrex': fileURLToPath(
                    new URL('../../dist/vuetrex.es.js', import.meta.url)
                )
            }
        }
    },
    themeConfig: {
        logo: '/logo.png',
        socialLinks: [
            {icon: 'github', link: 'https://github.com/exceeder/vuetrex'}
        ],
        editLink: {
            pattern: 'https://github.com/exceeder/vuetrex/edit/main/docs/:path',
            text: 'Edit this page on GitHub'
        },
        search: { provider: 'local' },

        nav: [
            {text: 'Guide', link: '/guide/'},
            {text: 'Scene notebook', link: '/examples/'},
            {text: 'Composition', link: '/guide/composability'},
            {text: 'API', link: '/api/'},
            {text: 'Release Notes', link: 'https://github.com/exceeder/vuetrex/releases'},
        ],

        sidebar: [
            {
                text: 'Learn Vuetrex',
                items: [
                    {text: 'Start with a scene', link: '/guide/'},
                    {text: 'Live data and components', link: '/guide/live-data'},
                    {text: 'Layout in 3D', link: '/guide/layouts'},
                    {text: 'Connections and focus', link: '/guide/connections-and-focus'},
                    {text: 'Designing legible data scenes', link: '/guide/visual-design'},
                    {text: 'Scene errors', link: '/guide/scene-errors'},
                    {text: 'Fixed-shape extensions', link: '/guide/fixed-shape-extensions'},
                    {text: 'Stylesheet materials', link: '/guide/stylesheet-materials'},
                    {text: 'Composer and image effects', link: '/guide/composer'},
                    {text: 'Composition recipes', link: '/guide/composability'},
                    {text: 'Large scenes', link: '/guide/large-scenes'},
                    {text: 'Display walls', link: '/guide/display-walls'},
                    {text: 'Procedural geometry', link: '/guide/procedural-geometry'},
                    {text: 'Data-driven particles', link: '/guide/particles'},
                    {text: 'Recursive cubes tutorial', link: '/guide/recursive-cubes'}
                ]
            },
            {
                text: 'Scene notebook',
                items: [
                    {text: 'All experiments', link: '/examples/'},
                    {text: '01 · A block in motion', link: '/examples/city-block'},
                ]
            },
            {
                text: 'Reference',
                items: [
                    {text: 'Components and props', link: '/api/'},
                    {text: 'Vuetrex root component', link: '/api/vuetrex'},
                    {text: 'Stage API', link: '/api/stage'},
                    {text: 'Composition API', link: '/api/composition'},
                    {text: 'Composer API', link: '/api/composer'},
                ]
            },
            {
                text: 'Contributors',
                items: [
                    {text: 'Architecture', link: '/architecture'},
                    {text: 'Composer design notes', link: '/design/composer-and-visual-styles'},
                ]
            }
        ],
        outline: { level: [2, 3] }
    }
}
