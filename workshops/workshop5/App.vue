<template>
  <main>
    <header>
      <a href="/">← Workshops</a>
      <span>05 <i>/</i> QUIET MACHINERY</span>
      <nav aria-label="Camera view">
        <button @click="replay">Replay</button>
        <button @click="overview">Overview</button>
        <button :aria-pressed="!relief" @click="relief = false">Plan</button>
        <button :aria-pressed="relief" @click="relief = true">Relief</button>
      </nav>
    </header>
    <section aria-label="Monochrome field instrument board">
      <Vuetrex width="100%" height="calc(100svh - 100px)" :settings="settings" :elements="elements" @ready="onReady">
        <vx-camera fit="content" :direction="relief ? reliefDirection : planDirection" :padding="0.6" :duration="0.8" />
        <vx-lighting :key-intensity="1.7" :fill-intensity="1.35" shadow-quality="high" />
        <vx-environment preset="studio" :intensity="0.95" :rotation="0.9" />
        <vx-floor finish="matte" :color="0x343535" :grid="false" :captions="false" />
        <vx-composer preset="studio" quality="high" :max-pixel-ratio="2"
          :ambient-occlusion="{ intensity: 0.48, radius: 0.32 }" :bloom="false"
          :grading="{ saturation: 0.75, contrast: 1.07 }" :vignette="{ strength: 0.2, offset: 0.5 }" />

        <vx-group :placement="at(0, 0.02, 0)">
          <vx-box id="instrument-chassis" :size="18.6" :depth="11.6" :height="0.32" :material="porcelain" @click="focus('scene')" />
        </vx-group>
        <vx-group :placement="at(0, 0.445, 0, true)">
          <vx-display-wall id="board-lettering" shape="flat" :width="18.25" :height="11.25" :thickness="0.008"
            :bezel="0.02" :frame-color="0xe8e9e4" :texture-width="2700" :texture-height="1650" :surface="boardLettering"
            :screen-style="{ brightness: 0.45 }" />
        </vx-group>

        <vx-group v-for="(p, index) in panels" :id="p.id" :key="p.id" :placement="enterAt(p.x, 0.45, p.z, index)" fit="none" @click="focus(p.id)">
          <vx-box :id="`${p.id}-well`" :size="p.width" :depth="p.depth" :height="0.16" :material="carbon" />
          <vx-group :placement="at(0, 0.168, 0, true)">
            <vx-display-wall :id="`${p.id}-face`" shape="flat" :width="p.width - 0.28" :height="p.depth - 0.28"
              :thickness="0.008" :bezel="0.015" :frame-color="0x080a08" :surface="p.surface" :screen-style="{ brightness: 0.08 }"
              :texture-width="Math.round(p.width * 220)" :texture-height="Math.round(p.depth * 220)" />
          </vx-group>
          <vx-group v-if="p.id === 'arboretum'" :placement="enterAt(-0.6, 0.23, 0, 14, 'tree')" fit="none">
            <vx-geometry id="silver-tree" :graph="silverTree" :materials="treeMaterials" anchor="origin" />
          </vx-group>
        </vx-group>

        <vx-group :placement="enterAt(3.92, 0.72, -1.61, 15, 'dial')" fit="none">
          <vx-geometry id="raised-orbital-dial" :graph="orbitalDial" :materials="materials" anchor="origin" @click="focus('orbital')" />
        </vx-group>
        <vx-group :placement="at(0, 0, 0)" fit="none">
          <vx-geometry id="cable-river" :graph="cables" :parameters="cableParameters" :materials="materials" anchor="origin" />
        </vx-group>
        <vx-group :placement="at(0, 0, 0)" fit="none">
          <vx-geometry id="printed-routing" :graph="traces" :materials="materials" anchor="origin" />
        </vx-group>

        <vx-group v-for="(knob, index) in knobs" :key="knob.id" :placement="enterAt(knob.x, 0.5, knob.z, index + 20)">
          <vx-cylinder :id="knob.id" :size="knob.size" :height="knob.height" :material="carbon" />
          <vx-group :placement="at(0, knob.height + 0.015, 0)">
            <vx-geometry :graph="knob.graph" :materials="materials" anchor="origin" />
          </vx-group>
        </vx-group>
        <vx-group v-for="(z, i) in [-3.95, -3.5, -3.05, -2.6]" :key="z" :placement="enterAt(-8.5, 0.5, z, i + 34)">
          <vx-cylinder :id="`side-terminal-${i}`" :size="0.16" :height="0.09" :material="carbon" />
        </vx-group>
        <vx-group v-for="(z, i) in [4.48, 4.7, 4.92]" :key="z" :placement="enterAt(-4.6, 0.5, z, i + 38)">
          <vx-box :id="`footer-slider-${i}`" :size="1.85" :depth="0.13" :height="0.07" :material="carbon" @click="focus(`footer-slider-${i}`)" />
        </vx-group>
      </Vuetrex>
    </section>
    <footer><span>FIELD INSTRUMENTS <i>/</i> SERIES 05</span><span>Click a panel to focus · Drag to orbit · Scroll to inspect</span></footer>
  </main>
</template>

<script setup lang="ts">
import { computed, markRaw, nextTick, onBeforeUnmount, ref } from 'vue'
import gsap from 'gsap'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, geo, type GeometryMaterialChannels, type VxSettings } from '@/lib-components/index.js'
import { tree2 } from './tree.js'
import { SoftBox } from './SoftBox.js'
import { arc, boardTraces, cableEntranceParameters, cableField, dial, entranceAmount } from './geometry.js'
import { boardLettering, instruments, instrumentSurface } from './surfaces.js'
import { VuetrexStage, type VxStage } from '@/lib-components/three/stage.js'

const relief = ref(false)
const planDirection = [0, 1, 0.025] as const
const reliefDirection = [0.12, 1, 0.75] as const
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Measure the completed scene before starting the entrance animation.
const progress = ref(1)
const cableParameters = computed(() => cableEntranceParameters(progress.value))
let stage: VuetrexStage | undefined
let entranceTween: ReturnType<typeof gsap.to> | undefined
let entranceFrame: number | undefined
let disposed = false
function replay() {
  entranceTween?.kill()
  progress.value = reducedMotion ? 1 : 0
  if (!reducedMotion) entranceTween = gsap.to(progress, { value: 1, duration: 2, ease: 'none' })
}
async function onReady(value: VxStage) {
  // This workshop reads the concrete camera pose to animate its entrance.
  if (!(value instanceof VuetrexStage)) return
  stage = value
  // Ready precedes the inner renderer mount; wait until all scene hosts exist.
  await nextTick()
  await nextTick()
  if (!disposed) entranceFrame = requestAnimationFrame(() => {
    entranceFrame = undefined
    if (disposed) return
    value.setCameraView({ direction: [...planDirection], padding: 0.6, duration: 0 })
    const target = value.cameraTarget.clone()
    const offset = value.renderCamera.position.clone().sub(target)
    const height = value.renderCamera.position.y
    const radius = Math.hypot(offset.x, offset.z)
    // Explicit control prevents growing geometry from restarting auto-fit.
    value.camera.orbit({ target: target.toArray(), height: target.y + offset.y * (reducedMotion ? 1 : 1.12),
      radius: radius * (reducedMotion ? 1 : 1.12), azimuth: Math.atan2(offset.x, offset.z) * 180 / Math.PI })
    if (!reducedMotion) value.camera.timeline().to({ height, radius }, { duration: 2, ease: 'power2.inOut' })
    replay()
    // Restore reactive fitting for subsequent resize/layout changes.
    if (entranceTween) entranceTween.eventCallback('onComplete', () => value.camera.release())
    else value.camera.release()
  })
}
onBeforeUnmount(() => {
  disposed = true
  entranceTween?.kill()
  if (entranceFrame !== undefined) cancelAnimationFrame(entranceFrame)
})
function focus(id: string) { stage?.sendCameraTo(id) }
async function overview() {
  relief.value = true
  await nextTick()
  stage?.setCameraView({ direction: [...reliefDirection], padding: 0.6, duration: reducedMotion ? 0 : 0.8 })
}
// Override the fixed box shape only in this Vuetrex instance; no global registry changes.
const elements = markRaw({ 'vx-box': SoftBox })
const at = (x: number, y: number, z: number, flat = false) => markRaw({
  position: new Vector3(x, y, z),
  orientation: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), flat ? -Math.PI / 2 : 0),
  scale: new Vector3(1, 1, 1),
})
function enterAt(x: number, y: number, z: number, index: number, kind = 'panel') {
  const amount = entranceAmount(progress.value, 0.03 + (index % 9) * 0.022, kind === 'tree' ? 0.76 : 0.64)
  const remaining = 1 - amount
  const placement = at(x + remaining * Math.sin(index * 2.4) * 0.65,
    y + remaining * (0.25 + index % 3 * 0.18), z + remaining * Math.cos(index * 1.7) * 0.55)
  placement.scale.set(Math.max(0.001, amount), Math.max(0.001, kind === 'tree' ? amount ** 1.7 : amount), Math.max(0.001, amount))
  placement.orientation.setFromAxisAngle(new Vector3(0, 1, 0), remaining * (kind === 'dial' ? -Math.PI : Math.sin(index) * 0.22))
  return placement
}
const settings: VxSettings = {
  backgroundColor: 0x343535, floorColor: 0x343535,
  lightColor1: 0xffffff, lightColor2: 0xffffff,
  floorGrid: false, floorMirror: false, floorCaptions: false, shadows: true,
}
const porcelain = { color: 0xe8e9e4, roughness: 0.7, metalness: 0.02 }
const carbon = { color: 0x080b09, roughness: 0.34, metalness: 0.18 }
const materials: GeometryMaterialChannels = {
  carbon, porcelain,
  graphite: { color: 0x555e54, roughness: 0.4, metalness: 0.36 },
  silver: { color: 0xb9c1b5, roughness: 0.45, metalness: 0.4 },
  trace: { color: 0x9ba397, roughness: 0.85, metalness: 0 },
}
const treeMaterials: GeometryMaterialChannels = {
  bark: { color: '#d2d8cd', roughness: 0.76, metalness: 0.15 },
  foliage: { color: '#245bff', roughness: 0.8, metalness: 0.05 },
}
const panels = instruments.map(p => ({ ...p, surface: instrumentSurface(p) }))
const cables = cableField()
const traces = boardTraces()
const silverTree = tree2({ height: 1.45, trunkRadius: 0.035, branchCount: 11, branchLength: 0.8,
  forkCount: 2, leafCount: 7, leafSize: 0.1, spread: 1.05, seed: 31 })
const orbitalDial = dial(0.57, 0.68).join([
  // Short physical risers make the raised circular indicator visible from an oblique view.
  geo.line({ length: 0.13, thickness: 0.018 }).distribute(geo.radialPoints({ count: 12, radius: 0.44, axis: 'xz' })).material('silver'),
  arc(0.44, 0, Math.PI * 1.5, 0.13, 0.028).material('porcelain'),
])
const knobs = [
  { id: 'master-dial', x: -6.7, z: 4.72, size: 0.75, height: 0.18 },
  { id: 'left-button', x: -7.8, z: 4.72, size: 0.31, height: 0.11 },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `channel-knob-${i}`, x: -1.8 + i * 0.5, z: 4.75, size: 0.27, height: 0.13 })),
  { id: 'output-dial', x: 5.8, z: 4.72, size: 0.39, height: 0.15 },
  { id: 'standby', x: 8.3, z: 4.72, size: 0.28, height: 0.12 },
].map(k => ({ ...k, graph: arc(k.size * 0.31, 0, Math.PI * 1.65, 0, 0.006).material('silver') }))
</script>

<style scoped>
main { min-height: 100svh; background: #343535; color: #c5c8c1; font: 11px ui-monospace, SFMono-Regular, monospace; }
header, footer { display: flex; align-items: center; justify-content: space-between; gap: 20px; height: 54px; padding: 0 32px; }
header { border-bottom: 1px solid #ffffff0b; letter-spacing: 0.13em; }
header > span { margin-right: auto; }
a { color: #adb2a8; text-decoration: none; letter-spacing: 0; }
i { padding-inline: 10px; color: #777f73; font-style: normal; }
nav { display: flex; gap: 4px; }
button { padding: 7px 16px; border: 1px solid #697063; border-radius: 3px; background: transparent; color: #b3b9ae; font: inherit; cursor: pointer; }
button[aria-pressed=true] { color: #252924; background: #d5d9cf; border-color: #d5d9cf; }
button:focus-visible, a:focus-visible { outline: 2px solid #f1f3ec; outline-offset: 4px; }
section { width: 100%; }
section :deep(canvas) { cursor: grab; }
section :deep(canvas:active) { cursor: grabbing; }
footer { height: 46px; color: #a1a79a; font-size: 9px; letter-spacing: 0.1em; }
@media (max-width: 650px) {
  header, footer { padding-inline: 14px; gap: 12px; }
  header > span { font-size: 9px; letter-spacing: 0; }
  footer > span:last-child { display: none; }
  button { padding-inline: 10px; }
}
</style>
