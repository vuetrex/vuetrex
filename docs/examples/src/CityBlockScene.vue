<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { studioLook, Vuetrex, type VxCameraOrbit, type VxMouseEvent } from '@vuetrex/vuetrex'
import { cityMaterials, createCityBlock, createTraffic, lots, street, trafficParameters } from './cityBlock.js'

// #region skyline
const skyline = ref(1)
const parameters = computed(() => ({ skyline: [1, skyline.value, 1] }))
// #endregion skyline

const occupied = ref(true)
const city = computed(() => createCityBlock(occupied.value))
const carCount = ref(8)
const speed = ref(1)
const running = ref(false)
const distance = ref(9)
const traffic = computed(() => createTraffic(carCount.value))
const poses = computed(() => trafficParameters(carCount.value, distance.value))

const dusk = ref(false)
const day = studioLook('porcelain')
const evening = {
  ...day.lighting, keyColor: 0x9eb3ff, keyIntensity: 1.38, keyElevation: 26,
  fillIntensity: 0.62, fillColor: 0x85b7ff,
}
const lightsOn = {
  ...cityMaterials, window: { color: 0xffcc70, emissive: 0xffa635, emissiveIntensity: 1.8 },
}

const selected = ref('scene')
function pick(event: VxMouseEvent) {
  selected.value = event.vxInstance ? String(event.vxInstance.id) : 'scene'
}

// Keep the camera still while the skyline changes. Adjust the distance on narrow screens.
const viewport = ref<HTMLElement>()
const aspect = ref(1.6)
// The first viewport measurement is layout, not a navigation gesture.
const cameraDuration = ref(0)
watch(selected, () => { cameraDuration.value = 1.2 })
const orbit = computed<VxCameraOrbit>(() => {
  const lot = lots.find(lot => lot.id === selected.value)
  if (lot) {
    const y = 0.52 + lot.floors * 0.27
    return { target: [lot.x, y, lot.z], azimuth: lot.z < 0 ? 156 : 24,
      height: y + 4.4, radius: 3.3 + 1.75 * y }
  }
  const scale = Math.max(1, 1.22 / aspect.value)
  return { target: [0, 1.2, 0], azimuth: 25, height: 1.2 + 6.95 * scale, radius: 12.85 * scale }
})

let resize: ResizeObserver
let visibility: IntersectionObserver
onMounted(() => {
  running.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width && height) aspect.value = width / height
  })
  resize.observe(viewport.value!)

  const visible = ref(true)
  visibility = new IntersectionObserver(([entry]) => { visible.value = entry.isIntersecting })
  visibility.observe(viewport.value!)

  // Vue cancels the loop on pause, on leaving the viewport and on unmount.
  watchEffect(onCleanup => {
    if (!running.value || !visible.value || !carCount.value) return
    let previous = performance.now()
    let frame = requestAnimationFrame(tick)
    function tick(now: number) {
      const elapsed = now - previous
      if (elapsed >= 1000 / 30) {
        if (!document.hidden) distance.value += Math.min(elapsed, 100) / 1000 * speed.value
        previous = now
      }
      frame = requestAnimationFrame(tick)
    }
    onCleanup(() => cancelAnimationFrame(frame))
  })
})
onBeforeUnmount(() => {
  resize.disconnect()
  visibility.disconnect()
})
</script>

<template>
  <div class="city-example">
    <div ref="viewport" class="city-view" @wheel.capture.stop>
      <Vuetrex height="100%" :camera="{ orbit, duration: cameraDuration, ease: 'power2.inOut' }">
        <vx-lighting v-bind="dusk ? evening : day.lighting" />
        <vx-environment v-bind="day.environment" :intensity="dusk ? 0.09 : 0.44" />
        <vx-floor v-bind="day.floor" :color="dusk ? 0x697785 : 0xe4e4e0" />
        <vx-composer
            v-bind="day.composer"
            quality="high"
            :ambient-occlusion="{
              intensity: 0.12,
              radius: 0.35,
              power: 1.3
            }"
        />
        <vx-box :size="8.16" :depth="6.96" :height="0.23" :material="cityMaterials.asphalt" />
        <vx-layer :elevation="0.23" :participates-in-layout="false">
          <vx-geometry :graph="street" :materials="cityMaterials" anchor="origin" :participates-in-layout="false" />
          <vx-geometry :graph="city" :parameters="parameters" :materials="dusk ? lightsOn : cityMaterials"
            anchor="origin" :participates-in-layout="false" @click="pick" />
          <vx-geometry v-if="carCount" :graph="traffic" :parameters="poses" :materials="cityMaterials"
            anchor="origin" :participates-in-layout="false" />
        </vx-layer>
      </Vuetrex>
    </div>
    <div class="vx-controls city-controls">
      <label>Skyline
        <input v-model.number="skyline" aria-label="Skyline height" type="range" min="0.6" max="1.6" step="0.1">
        <output>{{ skyline.toFixed(1) }}×</output>
      </label>
      <button :aria-pressed="dusk" @click="dusk = !dusk">Dusk</button>
      <button @click="running = !running">{{ running ? 'Pause traffic' : 'Resume traffic' }}</button>
      <select v-model="selected" aria-label="Focus building">
        <option value="scene">Overview</option>
        <option v-for="lot in lots" :key="lot.id" :value="lot.id">{{ lot.name }}</option>
      </select>
    </div>
    <details>
      <summary>Windows and traffic</summary>
      <div class="vx-controls city-details">
        <button :aria-pressed="occupied" @click="occupied = !occupied">Occupied offices</button>
        <label>Traffic
          <input v-model.number="carCount" aria-label="Number of cars" type="range" min="0" max="24">
          <output>{{ carCount }} cars</output>
        </label>
        <label>Speed
          <input v-model.number="speed" aria-label="Traffic speed" type="range" min="0.2" max="2" step="0.2">
          <output>{{ speed.toFixed(1) }}×</output>
        </label>
      </div>
    </details>
  </div>
</template>

<style scoped>
.city-view { height: clamp(300px, 52svh, 570px); }
.city-controls label { flex: 1 1 220px; }
.city-controls input { flex: 1; }
.city-example summary { padding: 0.45rem 1rem; font-size: 0.85rem; cursor: pointer; }
@media (max-width: 600px) {
  .city-view { height: clamp(230px, 78vw, 340px); }
  .city-controls label { flex-basis: 100%; }
}
</style>
