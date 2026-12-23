<script setup lang="ts">
import { computed, ref } from 'vue'
import { Color, Euler } from 'three'
import { finishes, geo, studioLook, Vuetrex } from '@vuetrex/vuetrex'

const length = ref(1)
const count = ref(70)
const look = studioLook('porcelain')
const angle = Math.PI * (3 - Math.sqrt(5))

// #region rosette
// One flattened sphere. Its base stays at the local origin as the blade grows.
const leaf = geo.icosphere({ radius: 1, detail: 2 })
  .transform({ scale: [0.31, 0.95, 0.095], translate: [0, 0.95, 0] })

const rosette = computed(() => {
  const leaves = Array.from({ length: count.value }, (_, id) => ({
    id, age: Math.sqrt((id + 1) / count.value),
  }))
  return leaf.distribute({
    items: leaves, keyBy: 'id', position: [0, 0, 0],
    rotation: ({ item }) => new Euler(item.age * 1.46, item.id * angle, 0, 'YXZ'),
    scale: ({ item }) => 0.46 + 0.68 * item.age,
  }).parameterMap({
    scale: geo.param('blade', [1, 1, 1]),
    color: ({ item }) => new Color('#c5d86e').lerp(new Color('#1c6662'), item.age),
  })
})
// #endregion rosette
</script>

<template>
  <Vuetrex height="clamp(280px, 84vw, 400px)" :camera="{ orbit: {
    target: [0, 0.86, 0], height: 6.2, radius: 5.8, azimuth: 21,
  } }">
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-stack :gap="0">
      <vx-cylinder :size="2.55" :height="0.22" :material="finishes.satinMetal()" />
      <vx-cylinder :size="3.15" :height="0.55" :material="finishes.matteCeramic()" />
      <vx-cylinder :size="2.82" :height="0.08" :material="{ color: '#44322b' }" />
      <vx-geometry :graph="rosette" :parameters="{ blade: [1, length, 1] }"
        anchor="origin" :material="{ color: 0xffffff, roughness: 0.54 }" />
    </vx-stack>
  </Vuetrex>
  <div class="vx-controls">
    <label>Blade length
      <input v-model.number="length" type="range" min="0.55" max="1.2" step="0.05">
      <output>{{ length.toFixed(2) }}×</output>
    </label>
    <label>Leaves
      <input v-model.number="count" type="range" min="8" max="130" step="2">
      <output>{{ count }}</output>
    </label>
  </div>
</template>
