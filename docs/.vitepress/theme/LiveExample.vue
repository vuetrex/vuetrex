<script setup>
import { previewUrl } from './preview.js'
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import ExampleTabs from './ExampleTabs.vue'

const props = defineProps({ name: { type: String, required: true }, title: String, hero: Boolean })
const components = import.meta.glob('../../examples/src/*.vue', { import: 'default' })
const raw = import.meta.glob('../../examples/src/*.{vue,ts}', { query: '?raw', import: 'default' })
const path = file => '../../examples/src/' + file
const entry = props.name + '.vue'
// Reserve the authored viewport before the lazy component or its image arrives.
const previewHeight = {
  BasicScene: '320px', BlockScene: '380px', LightingScene: '360px', RoofScene: '360px',
  ReactiveLayoutScene: '380px', Visuals: '380px', CompositionScene: 'clamp(240px, 70vw, 380px)',
  ConnectorStrategiesScene: '420px', ConnectorPortsScene: '340px', ConnectorTemplatesScene: '380px',
  ConnectorNetworksScene: '440px', ConnectorFlowScene: '300px', ConnectorFocusScene: '340px',
  MaterialCyberpunkScene: 'clamp(220px, 52vw, 300px)', MaterialHoverScene: '300px', MaterialAlphaScene: '300px',
  MaterialStylesScene: '300px', RecursiveScene: '440px', SimulationScene: 'clamp(200px, 70vw, 410px)',
  BotanicalScene: 'clamp(280px, 84vw, 400px)', InstancesScene: 'clamp(280px, 84vw, 400px)',
}[props.name]
const preview = previewUrl(props.name)
const host = ref()
const scene = shallowRef()
const files = shallowRef({})
const failed = ref(false)
let observer
let disposed = false

// Follow local imports so "complete source" includes every companion file.
async function readFiles(file, result = {}) {
  if (Object.hasOwn(result, file)) return result
  const text = await raw[path(file)]()
  result[file] = text
  for (const [, dep] of text.matchAll(/from\s+['"]\.\/([^'"]+)['"]/g)) {
    await readFiles(dep.replace(/\.js$/, '.ts'), result)
  }
  return result
}

async function activate() {
  observer?.disconnect()
  // Source downloads should not block the live scene.
  void readFiles(entry).then(result => { if (!disposed) files.value = result })
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) {
    failed.value = true
    return
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  const component = await components[path(entry)]()
  if (!disposed) scene.value = component
}
onMounted(() => {
  if (props.hero || !window.IntersectionObserver) return activate()
  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) activate()
  }, { rootMargin: '180px' })
  observer.observe(host.value)
})
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
})
</script>

<template>
  <div ref="host" :data-example="name" :style="{ '--vx-poster': 'url(' + preview + ')' }">
    <ExampleTabs :title="title" :files="files" :hero="hero">
      <component :is="scene" v-if="scene" />
      <div v-else class="vx-preview">
        <img :style="{ height: previewHeight }" :src="preview" :alt="title" :loading="hero ? 'eager' : 'lazy'" />
        <span v-if="failed" role="status">Static preview. Enable WebGL 2 for interaction or open the source below.</span>
      </div>
    </ExampleTabs>
  </div>
</template>

<style scoped>
/* Fade the initialized canvas over the same poster used during lazy loading.
   Controls, error messages and fullscreen layout remain independent. */
[data-example] .vx-preview img { display: block; margin: 0; width: 100%; object-fit: contain; }
.vx-preview { padding-bottom: calc(4.125rem + 1px); }
[data-example="MaterialCyberpunkScene"] .vx-preview { padding-bottom: 12.5rem; }
@media (max-width: 600px) {
  [data-example="MaterialCyberpunkScene"] .vx-preview { padding-bottom: 18rem; }
}
[data-example="CityBlockScene"] .vx-preview img { height: clamp(300px, 52svh, 570px); }
[data-example="CityBlockScene"] .vx-preview { padding-bottom: 6.6rem; }
@media (max-width: 600px) {
  [data-example="CityBlockScene"] .vx-preview img { height: clamp(230px, 78vw, 340px); }
}
.vx-preview span { display: block; padding: 1rem; color: var(--vp-c-text-1); }
[data-example] :deep(.custom-renderer-wrapper) {
  background: var(--vp-c-bg-soft) var(--vx-poster) center / contain no-repeat;
}
[data-example] :deep(.custom-renderer-wrapper canvas) {
  opacity: 0;
  transition: opacity 180ms ease-out;
}
[data-example] :deep(.custom-renderer-wrapper canvas[data-vx-ready]) { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  [data-example] :deep(.custom-renderer-wrapper canvas) { transition: none; }
}
</style>
