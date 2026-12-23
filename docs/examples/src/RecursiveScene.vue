<script setup lang="ts">
import { computed, ref } from 'vue'
import { finishes, studioLook, Vuetrex } from '@vuetrex/vuetrex'
import { quads } from './quads.js'

const shrink = ref(0.42)
const spacing = ref(0.5)
const look = studioLook('porcelain')
const materials = {
  cube: finishes.glazedCeramic({ color: '#365d71', roughness: 0.32 }),
  pipe: finishes.satinMetal({ color: '#d48054', metalness: 0.52 }),
}
const graph = computed(() => quads({
  size: 1.8,
  shrink: shrink.value,
  spacing: spacing.value,
}))
</script>

<template>
  <Vuetrex height="440px">
    <vx-camera fit="content" :direction="[0.56, 0.64, 1]" :padding="0.08" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-geometry :graph="graph" anchor="base" :materials="materials" />
  </Vuetrex>
  <div class="vx-controls">
    <label>Shrink
      <input v-model.number="shrink" type="range" min="0.3" max="0.52" step="0.01">
      <output>{{ shrink.toFixed(2) }}</output>
    </label>
    <label>Pipe length
      <input v-model.number="spacing" type="range" min="0.25" max="0.75" step="0.01">
      <output>{{ spacing.toFixed(2) }}</output>
    </label>
  </div>
</template>
