<script setup lang="ts">
import { computed, ref } from 'vue'
import { Vuetrex, defineVxStyleSheet, finishes, geo, studioLook, useCanvasTexture } from '@vuetrex/vuetrex'

const look = studioLook('porcelain')
const presets = {
  Copper: { color: '#ec986a', roughness: 0.19, metalness: 1, grain: 0 },
  Enamel: { color: '#157582', roughness: 0.24, metalness: 0, grain: 0 },
  Titanium: { color: '#a8b5c2', roughness: 0.4, metalness: 0.95, grain: 0.12 },
  Graphite: { color: '#394451', roughness: 0.68, metalness: 0.18, grain: 0.32 },
}
type Finish = typeof presets.Copper
const reference = ref({ ...presets.Enamel })
const sample = ref({ ...presets.Copper })
const controls = ['roughness', 'metalness', 'grain'] as const
const same = computed(() => sample.value.color === reference.value.color &&
  controls.every(key => sample.value[key] === reference.value[key]))
function reset() {
  reference.value = { ...presets.Enamel }
  sample.value = { ...presets.Copper }
}

// Paint a repeatable height map once. Both parts share the texture.
const grain = useCanvasTexture(ctx => {
  let seed = 42
  const pixels = ctx.createImageData(512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = seed >>> 24
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
}, { purpose: 'bump', width: 512, height: 512 })

// #region channels
function surface({ color, roughness, metalness, grain: bumpScale }: Finish) {
  return { base: { color, roughness, metalness, bumpMap: grain.value, bumpScale } }
}
const sheet = computed(() => defineVxStyleSheet({ common: { materials: {
  reference: surface(reference.value),
  sample: surface(sample.value),
} } }))
// #endregion channels

// Two identical crowns. The stylesheet supplies the only difference.
const crown = geo.icosphere({ radius: 1, detail: 32 })
  .transform({ scale: [1, 0.88, 1], translate: [0, 0.1, 0] })
const parts = [crown.material('reference'), crown.material('sample')]
const base = finishes.matteCeramic({ color: '#e1ded6' })
const gasket = finishes.satinMetal({ color: '#232e38', metalness: 0.55 })
const rim = finishes.satinMetal({ color: '#aab5bc' })
</script>

<template>
  <div class="samples">
    <Vuetrex height="clamp(220px, 52vw, 300px)" :sheets="[sheet]">
      <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
      <vx-environment preset="studio" :intensity="0.86" :rotation="-0.85" />
      <vx-camera :direction="[0, 0.48, 1]" fit="content" :padding="0.08" :duration="0" />
      <vx-floor v-bind="look.floor" finish="matte" />
      <vx-composer v-bind="look.composer" quality="balanced" />
      <vx-row :gap="0.38">
        <vx-stack v-for="(part, i) in parts" :key="i" :gap="0">
          <vx-cylinder :size="2.44" :height="0.09" :material="gasket" />
          <vx-cylinder :size="2.78" :height="0.32" :material="base" />
          <vx-cylinder :size="2.7" :height="0.075" :material="rim" />
          <vx-cylinder :size="2.51" :height="0.085" :material="gasket" />
          <vx-geometry :graph="part" anchor="origin" />
        </vx-stack>
      </vx-row>
    </Vuetrex>
    <div class="captions"><span>A · Reference</span><span>B · Editable</span></div>
  </div>
  <div class="vx-controls bench">
    <div class="finishes">
      <button v-for="(finish, name) in presets" :key="name"
        :aria-pressed="sample.color === finish.color" @click="sample = { ...finish }">
        <i :style="{ background: finish.color }"></i>{{ name }}
      </button>
      <button class="pin" :disabled="same" @click="reference = { ...sample }">Pin B as A</button>
      <button @click="reset">Reset</button>
    </div>
    <label v-for="key in controls" :key="key" class="values">
      <span>{{ key }}</span>
      <span class="fixed">A {{ reference[key].toFixed(2) }}</span>
      <input v-model.number="sample[key]" type="range" min="0" max="1" step="0.01" :aria-label="'Sample ' + key">
      <output>B {{ sample[key].toFixed(2) }}</output>
    </label>
  </div>
</template>

<style scoped>
.samples { position: relative; }
.captions {
  position: absolute; inset: auto 8% .45rem; display: flex; pointer-events: none;
  color: #3b4854; font: 600 .8rem/1.5 system-ui; text-align: center;
}
.captions span { flex: 1; }
.bench { display: grid; gap: .2rem; grid-template-columns: minmax(0, 1fr); }
.finishes { display: flex; flex-wrap: wrap; gap: .35rem; margin-bottom: .3rem; }
.bench button { padding: .3rem .5rem; font-size: .8rem; }
.finishes i { display: inline-block; width: .7rem; height: .7rem; margin-right: .35rem; border-radius: 50%; }
.pin { margin-left: auto; }
.bench .values { display: grid; grid-template-columns: 5.5rem 4rem minmax(4rem, 1fr) 4rem; gap: .5rem; align-items: center; }
.values span:first-child { text-transform: capitalize; }
.fixed { color: var(--vp-c-text-2); font: 500 .8rem monospace; }
.values input { width: 100%; }
.values output { justify-self: end; }
@media (max-width: 600px) {
  .finishes { display: grid; grid-template-columns: repeat(2, 1fr); }
  .pin { margin-left: 0; }
  .bench .values { grid-template-columns: 4.5rem 3.2rem minmax(4rem, 1fr) 3.2rem; gap: .2rem; font-size: .78rem; }
  .fixed, .values output { font-size: .72rem; }
}
</style>
