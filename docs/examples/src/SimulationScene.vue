<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Matrix4 } from 'three'
import { studioLook, Vuetrex, type InstanceEncoding, type VxMouseEvent } from '@vuetrex/vuetrex'
import { side, index, nextGeneration } from './colony.js'

const look = studioLook('porcelain')
const playing = ref(false)
const tick = ref(0)
const cells = Array.from({ length: side ** 2 }, (_, id) => reactive({
  id: String(id), x: id % side, z: Math.floor(id / side), phase: 0,
}))

// #region encode
const encoding: InstanceEncoding<typeof cells[number]> = {
  transform({ x, z, phase }) {
    const h = [0.13, 0.84, 0.4][phase]
    const centre = (side - 1) / 2
    return new Matrix4().makeScale(0.175, h, 0.175)
      .setPosition((x - centre) * 0.2, h / 2, (z - centre) * 0.2)
  },
  color: cell => [0x30404c, 0xf55a2d, 0x65bbba][cell.phase],
}
// #endregion encode

function seed(id: number) {
  const { x, z } = cells[id]
  cells[id].phase = 1
  cells[index(x + 1, z)].phase = 1
}
function pick(event: VxMouseEvent) {
  if (event.vxInstance) seed(Number(event.vxInstance.id))
}
function advance() {
  const phases = nextGeneration(cells.map(cell => cell.phase))
  cells.forEach((cell, i) => { cell.phase = phases[i] })
  tick.value++
}
function reset() {
  cells.forEach(cell => { cell.phase = 0 })
  tick.value = 0
  for (const [x, z] of [[10, 9], [19, 12], [24, 23], [12, 21]]) seed(index(x, z))
  for (let i = 0; i < 7; i++) advance()
}
reset()

let timer: number
onMounted(() => {
  playing.value = !matchMedia('(prefers-reduced-motion: reduce)').matches
  timer = window.setInterval(() => {
    if (playing.value && !document.hidden) advance()
  }, 260)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <Vuetrex height="clamp(200px, 70vw, 410px)"
    :camera="{ orbit: { target: [0, -0.2, 0], height: 11.55, radius: 7.35, azimuth: 24 } }">
    <vx-environment v-bind="look.environment" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-stack :gap="0">
      <vx-box :size="6.82" :height="0.16" :bevel="0.055" :material="{ color: 0x142634 }" />
      <vx-instances :items="cells" key-by="id" :encoding="encoding"
        :material="{ color: 0xffffff, roughness: 0.45 }" @click="pick" />
    </vx-stack>
  </Vuetrex>
  <div class="vx-controls">
    <button @click="playing = !playing">{{ playing ? 'Pause' : 'Run' }}</button>
    <button @click="playing = false; advance()">Step</button>
    <button @click="seed(index(16, 16))">Seed centre</button>
    <button @click="reset">Reset</button>
    <span>Generation {{ tick }}</span>
  </div>
</template>
