<template>
  <main aria-label="Filigree, a procedural tree canopy">
    <Vuetrex width="100%" height="100%" :settings="settings" :elements="elements" @ready="frame">
      <vx-lighting :key-intensity="3.2" :fill-intensity="1.4" shadow-quality="off" />
      <vx-canopy :breeze="breeze" :placement="placement" fit="none" />
    </Vuetrex>
    <nav aria-label="Workshop controls">
      <a href="/" aria-label="Workshop gallery">←</a>
      <h1>Filigree</h1>
      <label>Breeze <input v-model.number="breeze" type="range" min="0" max="1" step=".05"></label>
      <button @click="frame()">Reset view</button>
    </nav>
  </main>
</template>

<script setup lang="ts">
import { markRaw, ref } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, type VxSettings, type VxStage } from '@/lib-components/index.js'
import { Canopy } from './Canopy.js'
import { canopyElements } from './elements.config.js'

const elements = markRaw(canopyElements.defineElements({ 'vx-canopy': Canopy }))
const placement = { position: new Vector3(0,24,0), orientation: new Quaternion(), scale: new Vector3(1,1,1) }
const breeze = ref(0)
const radius = 9.3
const settings: VxSettings = {
  backgroundColor: 0x727640, floorMirror: false, floorGrid: false, floorCaptions: false,
  shadows: false, lightColor1: 0xffe599, lightColor2: 0xfff6c4,
}
let stage: VxStage | undefined
function frame(readyStage?: VxStage) {
  if (readyStage) stage = readyStage
  stage?.camera.orbit({ target: [.45,24,0], height: 24, radius, azimuth: 0 })
}
</script>

<style scoped>
main { position: relative; height: 100svh; overflow: hidden }
nav { position: absolute; bottom: 20px; left: 20px; display: flex; align-items: center; gap: 15px;
  background: #252918df; color: #f4f0cb; border: 1px solid #e6df9a52; border-radius: 3px; padding: 8px 14px }
h1 { margin: 0; font: italic 21px Georgia, serif }
a, button { color: inherit; background: transparent; border: 0; text-decoration: none; cursor: pointer }
label { display: flex; align-items: center; gap: 6px; font: 12px system-ui }
input { width: 60px; accent-color: #adbc80 }
button { padding: 4px 0 4px 13px; border-left: 1px solid #e6df9a52; font: 12px system-ui }
</style>
