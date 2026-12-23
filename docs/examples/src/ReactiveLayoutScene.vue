<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { Quaternion, Vector3 } from 'three'
import {
  depthLayout, gridLayout, horizontalLayout, ringLayout, stackLayout,
  studioLook, Vuetrex,
} from '@vuetrex/vuetrex'
import Equipment from './Equipment.vue'

const look = studioLook('porcelain')
const layouts = {
  Row: horizontalLayout, Grid: gridLayout, Stack: stackLayout, Ring: ringLayout, Layer: depthLayout,
}
type Mode = keyof typeof layouts
const mode = ref<Mode>('Grid')
const ids = ['edge-1', 'edge-2', 'edge-3', 'edge-4', 'edge-5', 'edge-6']
const selected = ref('edge-2')

// All six units share a footprint. Compute the destination of each base.
const sizes = ids.map(() => new Vector3(1.56, 0.73, 1.02))
function arrange(next: Mode) {
  return ids.map((_, i) => ({
    position: layouts[next].place(i, sizes, 0.3),
    orientation: new Quaternion(),
    scale: new Vector3(1, 1, 1),
  }))
}
const places = shallowRef(arrange(mode.value))

let frame = 0
function move(next: Mode) {
  cancelAnimationFrame(frame)
  mode.value = next
  const from = places.value
  const to = arrange(next)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    places.value = to
    return
  }
  const start = performance.now()
  function step(now: number) {
    const t = Math.min(1, Math.max(0, now - start) / 650)
    places.value = to.map((item, i) => ({
      ...item,
      position: from[i].position.clone().lerp(item.position, t * t * (3 - 2 * t)),
    }))
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <Vuetrex height="380px">
    <vx-camera fit="content" :direction="[0.48, 0.68, 1]" :padding="0.14" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <Equipment v-for="(id, i) in ids" :key="id" :id="id" :placement="places[i]"
      :selected="selected === id" :load="(i + 1) / ids.length" @click="selected = id" />
  </Vuetrex>
  <div class="vx-controls">
    <button v-for="(_, name) in layouts" :key="name"
      :aria-pressed="mode === name" @click="move(name)">{{ name }}</button>
    <select v-model="selected" aria-label="Selected node">
      <option v-for="id in ids" :key="id">{{ id }}</option>
    </select>
  </div>
</template>
