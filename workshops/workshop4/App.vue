<template>
  <main>
    <header>
      <a href="/" aria-label="Back to workshops">←</a>
      <h1>Light Lab</h1>
      <small>WORKSHOP 04</small>
      <div class="tabs">
        <button v-for="name in finishes" :key="name" :aria-pressed="finish === name" @click="load(name)">{{ name }}</button>
      </div>
      <button class="compare" :aria-pressed="compare" @click="compare = !compare">{{ compare ? 'Show edits' : 'Original lighting' }}</button>
      <button @click="load(finish); samples = specimens()">Reset</button>
    </header>
    <section aria-label="Composition preview">
      <div class="view" ref="preview">
        <Vuetrex width="100%" height="100%" :settings="settings" :scheme="dark ? 'dark' : 'light'" @ready="stage = $event">
          <vx-composer v-bind="compare ? original.composer : applied" />
          <vx-camera fit="content" :direction="direction" :padding="0.16" />
          <vx-lighting v-bind="compare ? original.lighting : rig.lighting" />
          <vx-environment v-bind="compare ? original.environment : rig.environment" />
          <vx-floor v-bind="compare ? original.floor : floor" />
          <Specimens :samples="samples" :dark="dark" :platform="platform" @focus="focus" />
        </Vuetrex>
        <span v-if="compare" class="badge">Original lighting</span>
      </div>
      <nav aria-label="Camera focus">
        <small>FOCUS</small>
        <button v-for="item in views" :key="item.id" :aria-pressed="focused === item.id" @click="focus(item.id)">{{ item.label }}</button>
      </nav>
    </section>
    <aside aria-label="Light Lab controls">
      <details @toggle="metering = ($event.target as HTMLDetailsElement).open">
        <summary>Levels</summary>
        <Levels v-if="metering && stage && preview" :stage="stage" :preview="preview" />
      </details>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="compare">Showing the original Workshop 4 settings. Switch to your edits to tune the light.</p>
      <fieldset :disabled="compare">
        <details open>
          <summary>Lighting</summary>
          <label v-for="s in sliders" :key="s.key">{{ s.label }}
            <input type="range" :min="s.min" :max="s.max" :step="s.step" v-model.number="rig.lighting[s.key]" />
            <output>{{ rig.lighting[s.key].toFixed(s.step === 1 ? 0 : 2) }}{{ s.unit }}</output>
          </label>
          <label>Light cards <select v-model="rig.environment.preset"><option value="softbox">Softbox</option><option value="studio">Studio</option></select></label>
          <label>Environment <input v-model.number="rig.environment.intensity" type="range" min="0" max="2" step=".01" />
            <output>{{ rig.environment.intensity.toFixed(2) }}</output></label>
          <label>Rotation <input v-model.number="rig.environment.rotation" type="range" min="-3.14" max="3.14" step=".01" />
            <output>{{ Math.round(rig.environment.rotation * 180 / Math.PI) }}°</output></label>
          <div class="colors">
            <label v-for="key in (['keyColor', 'fillColor'] as const)" :key="key">{{ key === 'keyColor' ? 'Key' : 'Fill' }}
              <input type="color" :value="'#' + rig.lighting[key].toString(16).padStart(6, '0')"
                @input="rig.lighting[key] = parseInt(($event.target as HTMLInputElement).value.slice(1), 16)" />
            </label>
          </div>
        </details>
        <details open>
          <summary>Output</summary>
          <label>Tone mapping
            <select v-model="output.toneMapping">
              <option value="renderer">Renderer</option><option value="aces">ACES Filmic</option>
              <option value="agx">AgX</option><option value="neutral">Neutral</option>
            </select>
          </label>
          <label>Exposure <input v-model.number="output.exposure" type="range" min=".1" max="3" step=".01" />
            <output>{{ output.exposure.toFixed(2) }}</output></label>
        </details>
        <details open>
          <summary>Shadows &amp; floor</summary>
          <label>Shadows <select v-model="rig.lighting.shadowQuality"><option v-for="q in ['off', 'low', 'medium', 'high']" :key="q">{{ q }}</option></select></label>
          <label>Softness <input type="range" v-model.number="rig.lighting.shadowRadius" min="0" max="18" step=".5" /><output>{{ rig.lighting.shadowRadius }}</output></label>
          <label>Depth bias <input type="number" :value="rig.lighting.shadowBias" min="-1" max="1" step=".00005" required @change="setBias" /></label>
          <label>Raised platform <input type="checkbox" v-model="platform" /></label>
          <label>Surface <select v-model="rig.floor.finish" @change="onSurfaceChange"><option>matte</option><option>mirror</option></select></label>
          <label v-if="rig.floor.finish === 'mirror'">Reflection <input type="range" v-model.number="rig.floor.reflection" min="0" max="1" step=".01" /><output>{{ rig.floor.reflection.toFixed(2) }}</output></label>
          <label>Grid <input type="checkbox" v-model="rig.floor.grid" /></label>
        </details>
        <details>
          <summary>Composer</summary>
          <label>Preset <select v-model="preset" @change="resetComposer()"><option v-for="p in presets" :key="p">{{ p }}</option></select></label>
          <Fields v-model="general" />
          <button @click="resetComposer()">Reset composer</button>
          <div v-for="(effect, name) in effects" :key="name" class="effect">
            <label>{{ name }} <select v-model="effect.mode"><option v-for="m in ['preset', 'off', 'on', 'custom']" :key="m">{{ m }}</option></select></label>
            <Fields v-if="effect.mode === 'custom'" v-model="effect.values" />
          </div>
        </details>
        <details>
          <summary>Materials</summary>
          <div v-for="sample in samples" :key="sample.id" class="effect">
            <strong>{{ sample.label }}</strong>
            <Fields v-model="sample.material" /><Fields v-model="sample.effects" />
          </div>
        </details>
      </fieldset>
      <details><summary>Scene settings</summary><pre>{{ configuration }}</pre></details>
    </aside>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watchEffect } from 'vue'
import { Color } from 'three'
import { Vuetrex, composer, resolveComposerOptions, studioLook, type VxComposerOptions, type VxComposerPreset, type VxStage, type VxToneMapping } from '@/lib-components'
import Fields from './Fields.vue'
import Levels from './Levels.vue'
import Specimens from './Specimens.vue'

const finishes = ['graphite', 'porcelain'] as const
type Finish = typeof finishes[number]
function workshopLook(name: Finish) {
  const look = studioLook(name)
  if (name === 'porcelain') {
    Object.assign(look.lighting, {
      keyIntensity: 2.25, fillIntensity: 0.57, keyAzimuth: -25, keyElevation: 68,
      shadowRadius: 6, shadowBias: -0.00055,
    })
    look.environment.rotation = -1.07
    look.environment.intensity = 0.54
    look.floor.finish = 'mirror'
    look.floor.reflection = 0.4
  }
  return look
}
const finish = ref<Finish>('porcelain')
const dark = computed(() => finish.value === 'graphite')
const compare = ref(false)
const rig = ref(workshopLook(finish.value))
const floor = computed(() => ({ ...rig.value.floor, reflection: rig.value.floor.finish === 'mirror' ? rig.value.floor.reflection : 0 }))
const overview = [0.44, 0.52, 1] as const
const direction = shallowRef<readonly [number, number, number]>(overview)
const platform = ref(finish.value === 'porcelain')
const settings = { backgroundColor: 0xf3f4f6, floorGrid: false, floorMirror: false, floorCaptions: false, shadows: true }
const focused = ref('scene')
const preview = shallowRef<HTMLElement>()
const metering = ref(false)
const stage = shallowRef<VxStage>()
watchEffect(() => {
  const scene = stage.value?.getScene()
  if (scene && scene.background instanceof Color) scene.background.setHex(dark.value ? 0x181d24 : 0xf3f4f6)
})
function focus(id: string) {
  focused.value = id
  // A close-up uses a different camera heading. Reapply the authored view.
  if (id === 'scene') direction.value = [...overview]
  else stage.value?.sendCameraTo(id)
}
const sliders = [
  { label: 'Key light', key: 'keyIntensity', min: 0, max: 9, step: 0.01, unit: '' },
  { label: 'Fill light', key: 'fillIntensity', min: 0, max: 4, step: 0.01, unit: '' },
  { label: 'Azimuth', key: 'keyAzimuth', min: -180, max: 180, step: 1, unit: '°' },
  { label: 'Elevation', key: 'keyElevation', min: 5, max: 90, step: 1, unit: '°' },
] as const

function specimens() {
  return [
    { id: 'metal-cylinder', label: 'Aluminium', shape: 'vx-cylinder', x: -2.26, z: 0.08, height: 1.89, material: { color: '#c2cad1', roughness: 0.29, metalness: 0.94, emissive: '#000000', emissiveIntensity: 0 }, effects: { bloom: 'exclude' as const, bloomGain: 1 } },
    { id: 'box', label: 'Ceramic', shape: 'vx-box', x: 0, z: 0.76, height: 1.68, material: { color: '#ca4d2b', roughness: 0.34, metalness: 0, emissive: '#000000', emissiveIntensity: 0 }, effects: { bloom: 'auto' as const, bloomGain: 1 } },
    { id: 'glow-cylinder', label: 'Emitter', shape: 'vx-cylinder', x: 2.26, z: 0.08, height: 1.29, material: { color: '#009974', roughness: 0.26, metalness: 0.19, emissive: '#008760', emissiveIntensity: 0.21 }, effects: { bloom: 'include' as const, bloomGain: 1 } },
  ]
}
const samples = ref(specimens())
const views = [{ id: 'scene', label: 'Overview' }, ...samples.value.map(({ id, label }) => ({ id, label }))]
const original = computed(() => ({
  composer: { preset: 'studio', quality: 'high', maxPixelRatio: 2 } as const,
  lighting: { keyIntensity: 2.7, fillIntensity: 0.7, shadowQuality: 'high' } as const,
  environment: { preset: 'studio', intensity: 0.6 } as const,
  floor: { color: dark.value ? 0x181d24 : 0x37393c, finish: 'matte' } as const,
}))

const presets: VxComposerPreset[] = ['technical', 'studio', 'luminous', 'editorial']
const preset = ref<VxComposerPreset>('studio')
const general = ref<Record<string, any>>({})
const output = ref<{ exposure: number; toneMapping: VxToneMapping }>({ exposure: 1, toneMapping: 'renderer' })
const defaults = {
  bloom: { mode: 'selected', strength: 0.3, radius: 0.3, threshold: 0 },
  ambientOcclusion: { intensity: 0.2, radius: 0.25, power: 1 }, grading: { contrast: 1, saturation: 1 },
  vignette: { strength: 0.1, offset: 0.8 },
}
const effects = ref<Record<string, { mode: string; values: Record<string, any> }>>({})
function resetComposer(options: VxComposerOptions = { preset: preset.value }) {
  const resolved = resolveComposerOptions(options)!
  preset.value = resolved.preset
  general.value = { enabled: true, quality: 'high', maxPixelRatio: 2, reducedEffects: 'system', protectAnnotations: false, antialias: 'auto' }
  output.value = { ...resolved.output }
  effects.value = Object.fromEntries(Object.entries(defaults).map(([key, values]) => {
    const name = key as keyof typeof defaults
    return [key, { mode: options[name] ? 'custom' : 'preset', values: { ...values, ...resolved[name] } }]
  }))
}
function onSurfaceChange() {
  if (rig.value.floor.finish === 'mirror' && !rig.value.floor.reflection) rig.value.floor.reflection = 0.4
}
function setBias(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.reportValidity()) rig.value.lighting.shadowBias = input.valueAsNumber
  else input.value = String(rig.value.lighting.shadowBias)
}
function load(name: Finish) {
  finish.value = name
  compare.value = false
  platform.value = name === 'porcelain'
  rig.value = workshopLook(name)
  resetComposer(rig.value.composer)
}
resetComposer(rig.value.composer)
const applied = shallowRef<VxComposerOptions>({ preset: 'studio' })
const error = ref('')
watchEffect(() => {
  const options: VxComposerOptions = { preset: preset.value, ...general.value, output: output.value,
    ...Object.fromEntries(Object.entries(effects.value).map(([key, effect]) => [key, effect.mode === 'preset' ? undefined : effect.mode === 'off' ? false : effect.mode === 'on' ? true : { ...effect.values }])),
  }
  try { applied.value = composer(options).build(); error.value = '' } catch (e) { error.value = String(e) }
})
const configuration = computed(() => JSON.stringify(compare.value ? original.value : { ...rig.value, floor: floor.value, composer: applied.value }, null, 2))
</script>

<style scoped src="./lab.css"></style>
