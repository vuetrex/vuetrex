<template>
  <main>
    <div class="viewport">
      <Vuetrex width="100%" height="100%" :settings="settings" @ready="ready" @scene-error="sceneError">
        <vx-camera fit="content" :direction="cameraDirection" :padding="0.12" :duration="cameraDuration" />
        <vx-lighting :key-intensity="3.2" :fill-intensity="1.8" shadow-quality="medium" />
        <vx-environment preset="studio" :intensity="1.1" :rotation="0.7" />
        <vx-floor finish="matte" :color="0x080f18" :grid="false" :captions="false" />
        <vx-composer preset="luminous" quality="high" :max-pixel-ratio="1.5"
          :bloom="{ strength: 0.35, radius: 0.45, threshold: 1.05 }" :ambient-occlusion="false"
          :vignette="{ strength: 0.26, offset: 0.6 }" />
        <vx-group :placement="origin" fit="none">
          <vx-particles id="living-specimen" :graph="specimen" anchor="origin" :interactive="true" @click="touch" />
        </vx-group>
      </Vuetrex>
    </div>

    <header>
      <a href="/" class="brand">V<span>∷</span> VUETREX <small>/ EXPERIMENT 006</small></a>
      <div class="live"><i :class="{ paused }"></i>{{ paused ? 'SIMULATION HELD' : 'LIVE SIMULATION' }}</div>
      <button class="quiet" @click="showTheory = !showTheory" :aria-expanded="showTheory">{{ showTheory ? 'Close notes −' : 'Field notes +' }}</button>
    </header>

    <section class="intro">
      <p class="eyebrow">THE LIVING MATTER OBSERVATORY</p>
      <h1>LACUNA<span>Architecture<br>that dreams.</span></h1>
      <p class="description">What if a building grew its own nervous system?</p>
      <p class="annotation">3,136 scales. Chemistry. Excitation. Memory.<br>No director. Just local rules.</p>
      <div class="specimen-id"><span>SPECIMEN 06—A</span><span>TOROIDAL MORPHOGENESIS</span></div>
    </section>

    <aside class="telemetry" aria-label="Simulation measurements">
      <span class="eyebrow">VITAL SIGNS</span>
      <div><strong>{{ (coverage * 100).toFixed(1) }}<small>%</small></strong><span>surface activation</span></div>
      <div><strong>{{ steps.toLocaleString() }}</strong><span>chemical iterations</span></div>
      <div class="signal" aria-hidden="true"><i v-for="(level, i) in history" :key="i" :style="{ height: `${8 + level * 65}px` }"></i></div>
      <p class="memory-readout">{{ sources }} {{ sources === 1 ? 'pacemaker' : 'pacemakers' }} · {{ (remembered * 100).toFixed(0) }}% imprinted</p>
      <p>∂B/∂t = Dᵦ∇²B + AB² − (k + f)B</p>
    </aside>

    <div class="scene-hint"><span class="cross">+</span>{{ message }}<span class="hint-detail">Drag to orbit · Scroll to explore</span></div>

    <section v-if="showTheory" class="theory" aria-label="Field notes">
      <p class="eyebrow">01 / A MORPHOGENETIC MACHINE</p>
      <h2>Order has no architect.</h2>
      <p>Each scale samples two simulated chemicals. A feeds B; B consumes A. Both diffuse to eight neighbors on a periodic grid. This is the Gray–Scott reaction–diffusion model.</p>
      <p>Chemical concentration drives spring motion. A touch also creates a permanent pacemaker: excitation spreads cell to cell, followed by a refractory period. Colliding fronts extinguish one another.</p>
      <p>Passing fronts deposit violet mineral where the chemistry is active. Mature deposits can deflect later fronts. The deposit persists and changes local chemical feed and permeability, so the specimen remembers its history. Amber is a traveling front; violet is memory. Regrow clears both the deposits and pacemakers.</p>
      <code>∂A/∂t = ∇²A − AB² + f(1 − A)<br>∂B/∂t = ½∇²B + AB² − (k + f)B</code>
      <small>An artistic simulation, not a biological or structural model.</small>
    </section>

    <section class="controls" aria-label="Specimen controls">
      <div class="chemistry">
        <span class="eyebrow">01 / CHEMISTRY</span>
        <div class="presets"><button v-for="(preset, key) in CHEMISTRIES" :key="key" :aria-pressed="chemistry === key" @click="selectChemistry(key)">{{ preset.title }}</button></div>
        <p>{{ CHEMISTRIES[chemistry].description }}</p>
      </div>
      <div class="sliders">
        <label><span>Time dilation <b>{{ speed.toFixed(1) }}×</b></span><input v-model.number="speed" type="range" min="0.3" max="3" step="0.1" /></label>
        <label><span>Mechanical relief <b>{{ relief.toFixed(1) }}</b></span><input v-model.number="relief" type="range" min="0" max="1.8" step="0.1" /></label>
      </div>
      <div class="actions">
        <button class="seed" @click="inoculate">＋ Imprint a pulse</button>
        <div><button @click="paused = !paused">{{ paused ? '▶ Resume' : 'Ⅱ Hold' }}</button><button @click="reset">↺ Regrow</button></div>
      </div>
      <div class="views"><span class="eyebrow">02 / OBSERVE</span><button @click="view('sculpture')">Perspective ↗</button><button @click="view('plan')">Plan view ⊙</button><label><input v-model="rotation" type="checkbox" /> Slow rotation</label></div>
    </section>
    <footer><span>LOCAL RULES. UNEXPECTED WORLDS.</span><span>VUE → VUETREX → LIVING MATTER</span></footer>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </main>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, particles, registerParticleBackend, type VxSettings, type VxMouseEvent } from '@/lib-components/index.js'
import { Morphogenesis, CHEMISTRIES, type Chemistry } from './simulation.js'
import { ObservatoryBackend, type ObservatoryControl } from './observatory.js'

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const paused = ref(reducedMotion), speed = ref(1), relief = ref(1.1), rotation = ref(!reducedMotion)
const chemistry = ref<Chemistry>('coral'), showTheory = ref(false), coverage = ref(0), steps = ref(0)
const sources = ref(0), remembered = ref(0)
const message = ref('Touch the specimen. It will remember.'), error = ref('')
const history = reactive(Array.from({ length: 36 }, () => 0))
const simulation = new Morphogenesis()
const control: ObservatoryControl = {
  simulation, paused: paused.value, speed: speed.value, relief: relief.value, rotation: rotation.value,
  onSample(value, count) { coverage.value = value; steps.value = count; sources.value = simulation.sourceCount; remembered.value = simulation.rememberedFraction; history.shift(); history.push(value) },
}
watch([paused, speed, relief, rotation], () => Object.assign(control, { paused: paused.value, speed: speed.value, relief: relief.value, rotation: rotation.value }), { flush: 'sync' })
// Per-app name prevents this workshop from replacing any other application's backend.
const backendName = `lacuna-${Math.random().toString(36).slice(2)}`
const unregister = registerParticleBackend(backendName, () => new ObservatoryBackend(control))
const specimen = particles.cloud([0, 3.7, 0], { count: simulation.count, radius: 7 }).simulate({ backend: backendName })
const origin = { position: new Vector3(), orientation: new Quaternion(), scale: new Vector3(1, 1, 1) }
const settings: VxSettings = { backgroundColor: 0x080f18, floorColor: 0x080f18, floorGrid: false, floorMirror: false, floorCaptions: false, shadows: true, lightColor1: 0xd1edff, lightColor2: 0x9ffff0 }
const cameraDirection = ref<readonly [number, number, number]>([0.65, 0.62, 1])
const cameraDuration = ref(0)
let seedNumber = 17
let disposed = false
async function ready() {
  await nextTick(); await nextTick()
  if (disposed) return
  coverage.value = simulation.coverage; steps.value = simulation.steps
}
function view(mode: 'plan' | 'sculpture') {
  cameraDuration.value = reducedMotion ? 0 : 1.2
  cameraDirection.value = mode === 'plan' ? [0, 1, 0.001] : [0.65, 0.62, 1]
}
function selectChemistry(key: Chemistry) {
  chemistry.value = key
  Object.assign(simulation, { feed: CHEMISTRIES[key].feed, kill: CHEMISTRIES[key].kill })
  message.value = `${CHEMISTRIES[key].title} chemistry applied. The existing colonies will adapt.`
}
function inoculate() {
  // Deterministic sequence; replaying the same interventions reproduces the experiment.
  const x = (seedNumber * 37) % simulation.width, y = (seedNumber * 13) % simulation.height
  simulation.inoculate(x, y, 4); seedNumber++; sources.value = simulation.sourceCount
  message.value = paused.value ? 'Pacemaker imprinted. Resume to release its wave.' : 'Pacemaker imprinted. Watch its amber front and violet wake.'
}
function touch(event: VxMouseEvent) {
  const item = event.vxInstance?.item as { x?: number; y?: number } | undefined
  if (typeof item?.x === 'number' && typeof item.y === 'number') {
    simulation.inoculate(item.x, item.y, 4)
    sources.value = simulation.sourceCount
    message.value = paused.value ? 'Touch remembered. Resume to release its wave.' : 'Touch remembered. This point will keep beating.'
  }
}
function reset() {
  simulation.reset(++seedNumber); simulation.step(160)
  coverage.value = simulation.coverage; steps.value = simulation.steps; sources.value = 0; remembered.value = 0; history.fill(0)
  message.value = 'A fresh specimen. A different future.'
}
function sceneError(value: { message?: string }) { error.value = value.message ?? 'The scene could not initialize.' }
onBeforeUnmount(() => { disposed = true; unregister() })
</script>

<style scoped>
main{position:relative;min-height:100svh;overflow:hidden;color:#d7e4e7;background:#080f18;font-family:Arial,Helvetica,sans-serif;font-size:13px}.viewport{position:absolute;inset:0;height:100svh}.viewport :deep(canvas){cursor:crosshair}.viewport :deep(canvas:active){cursor:grabbing}header{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;padding:28px 38px;border-bottom:1px solid #a7d9e414}.brand{color:#e1ecee;text-decoration:none;font-size:12px;letter-spacing:.14em;font-weight:700}.brand>span{font-size:23px;color:#65d9d0;margin-right:12px}.brand small{font-weight:400;font-size:9px;color:#758d9d;margin-left:18px;letter-spacing:.16em}.live{display:flex;align-items:center;gap:9px;font:9px monospace;letter-spacing:.14em;color:#88a4b0}.live i{height:5px;width:5px;background:#7bf4d3;border-radius:50%;box-shadow:0 0 12px #69e7c9}.live i.paused{background:#ffa779;box-shadow:none}button{border:1px solid #90bfd02b;background:#0d1b25b3;color:#b4cbd2;padding:9px 13px;cursor:pointer;font-size:11px;transition:background .18s,border-color .18s}button:hover{background:#23404b;border-color:#7ccdc8}button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #74e6d2;outline-offset:4px}.quiet{border:0;background:transparent;color:#a2bac6;font:10px monospace}.intro{position:absolute;top:19%;left:38px;width:290px;pointer-events:none}.eyebrow{font:9px monospace;letter-spacing:.17em;color:#74bab8}.intro h1{font-size:clamp(44px,5vw,78px);font-weight:400;line-height:1.1;letter-spacing:-.055em;margin:22px 0}.intro h1>span{display:block;font-size:29px;line-height:1.18;color:#b6c6d0;letter-spacing:-.035em;margin-top:13px}.description{font-size:14px;line-height:1.6;color:#98abb8;max-width:220px;margin:25px 0}.annotation{font:10px/1.9 monospace;color:#697f90}.specimen-id{margin-top:34px;border-top:1px solid #90bfd024;padding-top:12px;display:flex;flex-direction:column;gap:6px;font:8px monospace;letter-spacing:.12em;color:#587383}.specimen-id span:first-child{color:#a4b8c0}.telemetry{position:absolute;right:38px;top:23%;width:155px;pointer-events:none}.telemetry>div{margin-top:22px}.telemetry strong{font-weight:400;font-size:34px;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.telemetry strong small{font-size:13px;margin-left:3px;color:#6cb5b7}.telemetry div>span{display:block;font:9px monospace;color:#6c8697;margin-top:5px}.telemetry .signal{display:flex;height:55px;align-items:end;gap:2px;border-bottom:1px solid #436477}.signal i{width:3px;background:#56b3ae;max-height:52px;opacity:.6}.telemetry p{font:8px/1.8 monospace;color:#627e8d}.scene-hint{position:absolute;top:109px;left:50%;transform:translateX(-50%);font:10px monospace;text-align:center;color:#a8c5ca;width:420px;pointer-events:none}.cross{color:#71d5c6;margin-right:8px}.hint-detail{display:block;margin-top:9px;font-size:9px;color:#627e91}.controls{position:absolute;bottom:49px;left:38px;right:38px;display:grid;grid-template-columns:1.3fr 1fr .85fr .8fr;gap:28px;border-top:1px solid #7dabb337;background:linear-gradient(180deg,#0c1821e8,#0a131deb);backdrop-filter:blur(16px);padding:23px 25px 20px}.presets{display:flex;gap:4px;margin-top:15px}.presets button{flex:1}.presets button[aria-pressed=true]{color:#0b2528;background:#90dace;border-color:#90dace}.chemistry p{font-size:10px;color:#7d98a6;line-height:1.6;margin:12px 0 0;max-width:270px}.sliders{display:flex;flex-direction:column;gap:19px;padding-top:2px}.sliders label>span{display:flex;justify-content:space-between;color:#96afbd;font-size:10px;margin-bottom:9px}.sliders b{font:10px monospace;color:#b8ddd7}input[type=range]{width:100%;height:3px;accent-color:#8fdccf;cursor:pointer;display:block}.actions{display:flex;flex-direction:column;gap:10px;padding-top:4px}.actions .seed{color:#b1f0df;border-color:#60a495;font-size:12px}.actions>div{display:flex;gap:6px}.actions>div button{flex:1;font-size:10px;padding-inline:5px}.views{display:flex;flex-direction:column;gap:8px;border-left:1px solid #80b0c124;padding-left:22px}.views button{padding:0;border:none;background:transparent;text-align:left;color:#b3cad2;font-size:10px;margin-top:3px}.views label{display:flex;align-items:center;gap:6px;color:#6c8b9a;font-size:9px;cursor:pointer;margin-top:1px}.views input{accent-color:#8fdccf;margin:0}footer{position:absolute;bottom:19px;left:38px;right:38px;display:flex;justify-content:space-between;font:8px monospace;letter-spacing:.16em;color:#4e7182}.theory{position:absolute;z-index:4;right:38px;top:100px;width:355px;background:#10202af5;border:1px solid #547a8b;padding:25px;backdrop-filter:blur(20px);box-shadow:0 20px 80px #0008}.theory h2{font-size:25px;font-weight:400;letter-spacing:-.04em}.theory p{font-size:12px;line-height:1.7;color:#9eb5c3}.theory code{display:block;color:#88d7c9;font-size:10px;line-height:2;padding:15px 0}.theory small{font-size:10px;color:#6c899c}.error{position:absolute;z-index:5;top:85px;left:35%;padding:20px;background:#541f2a;color:#fff}.viewport{animation:reveal 1.5s ease both}@keyframes reveal{from{opacity:0}to{opacity:1}}
@media(min-width:1500px){.intro{left:55px}.controls{left:55px;right:55px;bottom:60px;padding:30px}.scene-hint{top:109px}}
@media(max-width:1050px){.intro{width:210px;top:17%}.intro h1{font-size:51px}.intro h1>span{font-size:25px}.telemetry{width:105px;right:25px}.telemetry strong{font-size:28px}.controls{gap:17px;left:25px;right:25px;padding:19px}.views{padding-left:13px}.brand small{display:none}.description{font-size:12px}.scene-hint{top:109px}.intro{left:25px}}
@media(max-width:700px){main{min-height:100svh;height:950px}.viewport{height:650px}header{padding:20px 18px}.brand{font-size:10px}.live{font-size:8px}.quiet{font-size:9px;padding:5px}.intro{top:90px;left:20px;right:20px;width:auto}.intro .eyebrow{font-size:8px}.intro h1{font-size:46px;margin:13px 0}.intro h1>span{font-size:20px}.description,.annotation,.specimen-id{display:none}.telemetry{top:105px;right:20px;width:100px}.telemetry .eyebrow,.telemetry .signal,.telemetry p{display:none}.telemetry>div{margin-top:7px}.telemetry strong{font-size:23px}.telemetry div>span{font-size:8px}.controls{grid-template-columns:1fr 1fr;bottom:48px;left:16px;right:16px;gap:22px 17px;padding:20px 15px}.chemistry{grid-column:1/-1}.chemistry p{max-width:100%}.presets{margin-top:10px}.views{grid-column:1/-1;display:flex;flex-direction:row;align-items:center;justify-content:space-between;border-left:0;border-top:1px solid #90bfd024;padding:14px 0 0;gap:9px}.views .eyebrow{display:none}.views label{margin:0}.scene-hint{top:570px;bottom:auto;width:90%;font-size:9px}footer{left:19px;right:19px;font-size:7px}footer span:last-child{display:none}.theory{left:16px;right:16px;top:80px;width:auto}}
@media(prefers-reduced-motion:reduce){.viewport{animation:none}*{transition:none!important}}
</style>
