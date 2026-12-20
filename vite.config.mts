import { canopyElements } from './workshops/workshop8/elements.config.js'
import { cafeElements } from './workshops/workshop7/elements.config.js'
import { workshopElements } from './workshops/workshop2/elements.config.js'
import * as path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import glsl from 'vite-plugin-glsl'
import vue from '@vitejs/plugin-vue'

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const resolveFromConfig = createRequire(import.meta.url)
const troikaTextPackageDir = path.dirname(
    resolveFromConfig.resolve('troika-three-text/package.json')
)
const resolveFromTroika = createRequire(path.join(troikaTextPackageDir, 'package.json'))
const troikaThreeUtilsPackageDir = path.dirname(
    resolveFromTroika.resolve('troika-three-utils/package.json')
)
const troikaWorkerUtilsPackageDir = path.dirname(
    resolveFromTroika.resolve('troika-worker-utils/package.json')
)

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
    root: __dirname,
    // Concurrent docs/tests must not invalidate the live demo dependency cache.
    cacheDir: path.resolve(__dirname, mode === 'test' ? 'node_modules/.vite-tests' : 'node_modules/.vite-demos'),
    // The composer loads lazily. Pre-bundle its Three.js add-ons at startup so
    // deferred imports cannot hit stale optimizer URLs and silently fall back
    // to a brighter, unprocessed development preview.
    optimizeDeps: {
        // Experimental HTML under concepts/ includes React/CDN imports that
        // this Vue project does not install. Keep it out of the demo scan.
        entries: [
            'index.html',
            'demo/index.html',
            'demo-k8s/index.html',
            'demo-health/v-ui/index.html',
            'workshops/**/index.html',
        ],
        include: [
            'three/examples/jsm/postprocessing/EffectComposer.js',
            'three/examples/jsm/postprocessing/RenderPass.js',
            'three/examples/jsm/postprocessing/UnrealBloomPass.js',
            'three/examples/jsm/postprocessing/ShaderPass.js',
            'three/examples/jsm/postprocessing/OutputPass.js',
            'three/examples/jsm/postprocessing/GTAOPass.js',
            'three/examples/jsm/shaders/FXAAShader.js',
        ],
    },
    server: {
        port: 5173,
        strictPort: true,
        proxy: {
            '/docs': {
                target: 'http://127.0.0.1:5174',
                ws: true,
            }
        }
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src/')
        }
    },
    build: {
        lib: {
            entry: { vuetrex: path.resolve(__dirname, 'src/lib-components/index.ts'), compiler: path.resolve(__dirname, 'src/lib-components/compiler.ts') },
            name: 'Vuetrex',
            formats: ['es'],
            fileName: (format: string, entryName: string) => entryName === 'vuetrex' ? `vuetrex.${format}.js` : 'compiler.js',
        },
        rollupOptions: {
            output: {
                // Provide global variables to use in the UMD build
                // for externalized deps
                globals: {
                    vue: 'Vue',
                    three: 'THREE'
                }
            },
            // Keep runtime peers external, including GSAP/Troika subpath imports.
            external: id => ['vue', 'three'].includes(id)
                || /^(gsap|troika-three-text)(\/|$)/.test(id),
            // https://rollupjs.org/guide/en/#big-list-of-options
        },
        target: "esnext",
        sourcemap: true
    },
    plugins: [
        vue({
        template: {
            compilerOptions: {
                isCustomElement: tag => workshopElements.isCustomElement(tag) || cafeElements.isCustomElement(tag) || canopyElements.isCustomElement(tag)
            }
        }}),
        glsl()
    ],
    // @ts-ignore
    test: {
        globals: true,
        environment: "happy-dom",
        setupFiles: ['./test/setup.ts'],
        alias: {
            // CI runs unit tests before the package exports exist in dist.
            [resolveFromConfig('./package.json').name]: path.resolve(__dirname, 'src/lib-components/index.ts'),
            // Vitest resolves external package entry points with Node semantics,
            // which ignores Troika's legacy `module` field and selects its UMD
            // `main`. Point the test graph at the published ESM entry explicitly.
            'troika-three-text': path.join(
                troikaTextPackageDir,
                'dist/troika-three-text.esm.js'
            ),
            'troika-three-utils': path.join(
                troikaThreeUtilsPackageDir,
                'dist/troika-three-utils.esm.js'
            ),
            'troika-worker-utils': path.join(
                troikaWorkerUtilsPackageDir,
                'dist/troika-worker-utils.esm.js'
            )
        },
        server: {
            deps: {
                // Keep Troika's package family inside Vite's module graph so its
                // ESM imports are transformed instead of handed back to Node.
                inline: [/troika-(?:three-text|three-utils|worker-utils)/]
            }
        }
    }
}))
