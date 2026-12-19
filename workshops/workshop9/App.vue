<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, type VxCameraOrbit, type VxSettings } from '@/lib-components/index.js'
import { studies, sources } from './catalogue.js'
import Glyph from './Glyph.vue'
import './style.css'

function fromHash() {
  return Math.max(0, studies.findIndex(s => '#' + s.id === location.hash))
}
const index = ref(fromHash())
const study = computed(() => studies[index.value])
const values = ref(studies.map(s => s.initial))
const value = computed({
  get: () => values.value[index.value],
  set: n => { values.value[index.value] = n },
})
const reading = ref('')
const listeners = computed(() => ['instances', 'inspection'].includes(study.value.id)
  ? { reading: (text: string) => { reading.value = text } } : {})
const dialog = ref<HTMLDialogElement>()
const source = computed(() => Object.entries(sources).find(([key]) =>
  key.toLowerCase() === './studies/' + study.value.id + '.vue')!)
const number = (i: number) => String(i + 1).padStart(2, '0')

// The root layout starts at y = -0.1. Keep every study just above the floor.
const base = { position: new Vector3(0, .101, 0), orientation: new Quaternion(), scale: new Vector3(1, 1, 1) }
const settings: VxSettings = {
  backgroundColor: 0xeef0f5, floorColor: 0xeef0f5, floorMirror: false, mirrorOpacity: 1,
  floorFadeStart: 3.5, floorFadeEnd: 8, floorGrid: false, floorCaptions: false, shadows: true, lightColor1: 0xdce6ff, lightColor2: 0xfffcf7,
}
const viewport = ref<HTMLElement>()
const aspect = ref(1.35)
const yaw = ref(0)
const tilt = ref(0)
function resetView() {
  yaw.value = tilt.value = 0
}
const orbit = computed<VxCameraOrbit>(() => {
  const [target, distance, pitch] = study.value.view(value.value)
  const angle = Math.max(6, Math.min(86, pitch + tilt.value)) * Math.PI / 180
  const d = distance * Math.max(1, 1.19 / aspect.value)
  return { target: [0, target, 0], height: target + d * Math.sin(angle),
    radius: d * Math.cos(angle), azimuth: 31 + yaw.value }
})
let drag: { x: number, y: number, id: number } | undefined
function start(event: PointerEvent) {
  if (event.button || event.metaKey || !event.isPrimary) return
  if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId)
  drag = { x: event.clientX, y: event.clientY, id: event.pointerId }
}
function move(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  yaw.value -= (event.clientX - drag.x) * .42
  const pitch = study.value.view(value.value)[2]
  tilt.value = Math.max(6 - pitch, Math.min(86 - pitch, tilt.value + (event.clientY - drag.y) * .3))
  drag.x = event.clientX
  drag.y = event.clientY
}
function navigate() { index.value = fromHash() }
watch(index, () => {
  reading.value = ''
  resetView()
  dialog.value?.close()
})
const observer = new ResizeObserver(([entry]) => {
  const { width, height } = entry.contentRect
  if (width && height) aspect.value = width / height
})
onMounted(() => {
  observer.observe(viewport.value!)
  window.addEventListener('hashchange', navigate)
})
onUnmounted(() => {
  observer.disconnect()
  window.removeEventListener('hashchange', navigate)
})
</script>

<template>
  <header>
    <div class="brand">
      <svg width="32" height="30" viewBox="0 0 32 30" fill="currentColor" aria-hidden="true">
        <path d="M0 2h7l9 16L25 2h7L16 30z M10 2h12l-6 11z"/>
      </svg>
      Vuetrex
    </div>
    <span class="mono">Workshop 09</span>
    <a href="/" class="back">All workshops <span aria-hidden="true">↗</span></a>
  </header>
  <main>
    <section class="index">
      <h1>Scene studies</h1>
      <p>Six ways to turn reactive data into three-dimensional form.</p>
      <nav aria-label="Scene studies">
        <a v-for="(s, i) in studies" :key="s.id" :href="'#' + s.id" :aria-current="i === index ? 'page' : undefined">
          <span class="mono">{{ number(i) }}</span>
          <Glyph :id="s.id" aria-hidden="true" />
          {{ s.name }}
          <span v-if="i === index" class="arrow" aria-hidden="true">→</span>
        </a>
      </nav>
    </section>

    <article>
      <div class="plate">
        <div ref="viewport" class="viewport" @pointerdown="start" @pointermove="move"
          @lostpointercapture="drag = undefined" @wheel.capture.stop tabindex="0"
          :aria-label="study.specimen + '. Use the arrow keys to rotate.'"
          @keydown.left.prevent="yaw -= 10" @keydown.right.prevent="yaw += 10"
          @keydown.up.prevent="tilt = Math.min(60, tilt + 5)" @keydown.down.prevent="tilt = Math.max(-40, tilt - 5)">
          <Vuetrex width="100%" height="100%" :settings="settings" :camera="{ orbit }">
            <vx-lighting :key-intensity="3.5" :fill-intensity="1.2" shadow-quality="high" />
            <vx-environment preset="studio" :intensity=".46" />
            <vx-group :placement="base" fit="none">
              <component :is="study.scene" :key="study.id" :value="value" v-on="listeners" />
            </vx-group>
          </Vuetrex>
        </div>
        <div class="figure mono">Fig. {{ number(index) }} <span>/</span> {{ study.specimen }}</div>
        <button class="reset" title="Reset view" aria-label="Reset view" @click="resetView">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M3 9a7 7 0 1 1 1.1 5 M3 3v6h6"/>
          </svg>
        </button>
        <div class="hint">
          <svg width="21" height="16" viewBox="0 0 21 16" fill="none" stroke="currentColor" stroke-width="1.2">
            <path d="M6 12C-5 9 2 3 10 3c12 0 13 7 5 9l-5 .5m3-3-3 3 3 2.5"/>
          </svg>
          Drag to rotate
        </div>
        <output v-if="reading" class="reading">{{ reading }}</output>
      </div>

      <section class="controls" :aria-label="study.control">
        <span>{{ study.control }}</span>
        <div v-if="study.options" class="options">
          <button v-for="(option, i) in study.options" :key="option" :aria-pressed="i === value"
            @click="value = i">{{ option }}</button>
        </div>
        <template v-else>
          <input type="range" v-model.number="value" min="0" :max="study.max" :aria-label="study.control"
            :aria-valuetext="study.format?.(value)" :style="{ '--progress': value / (study.max || 1) * 100 + '%' }">
          <output>{{ study.format?.(value) }}</output>
        </template>
      </section>
      <div class="caption">
        <h2>{{ study.name }}</h2>
        <button class="source" @click="dialog?.showModal()"><span aria-hidden="true">&lt;/&gt;</span> View source</button>
        <p>{{ study.description }}</p>
      </div>
    </article>
  </main>

  <dialog ref="dialog" aria-labelledby="filename" @click.self="dialog?.close()">
    <div>
      <div class="bar">
        <strong id="filename">{{ source[0].split('/').pop() }}</strong>
        <button aria-label="Close source" @click="dialog?.close()">×</button>
      </div>
      <pre :key="study.id"><code>{{ source[1].trim() }}</code></pre>
    </div>
  </dialog>
</template>
