<script setup lang="ts">
import { ref } from 'vue'
import { DoubleSide } from 'three'
import { finishes, studioLook, useCanvasTexture, Vuetrex } from '@vuetrex/vuetrex'

const look = studioLook('porcelain')
const modes = ['opaque', 'blend', 'mask'] as const
const opacity = ref(0.8)
const cutoff = ref(0.5)
const textured = ref(true)

// One component-owned texture. Each band goes from transparent to opaque.
const stripes = useCanvasTexture(ctx => {
  for (let x = 0; x < 128; x++) {
    ctx.fillStyle = `rgba(29, 92, 108, ${(x % 32) / 31})`
    ctx.fillRect(x, 0, 1, 128)
  }
}, { purpose: 'color', width: 128, height: 128 })
</script>

<template>
  <Vuetrex height="300px">
    <vx-camera fit="content" :direction="[0.2, 0.42, 1]" :duration="0" :padding="0.09" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="0.34">
      <vx-stack v-for="mode in modes" :key="mode" :gap="0">
        <vx-box :height="0.2" :size="1.7" :material="finishes.satinMetal()" />
        <vx-box :height="1.33" :size="1.45" :bevel="0.05"
          :material="{ color: textured ? '#ffffff' : '#235868', alphaMode: mode, opacity,
            alphaTest: cutoff, map: textured ? stripes : null, side: DoubleSide }" />
      </vx-stack>
    </vx-row>
  </Vuetrex>
  <div class="vx-controls">
    <label>Opacity <input v-model.number="opacity" type="range" min="0.1" max="1" step="0.05">
      <output>{{ opacity.toFixed(2) }}</output>
    </label>
    <label>Cutoff <input v-model.number="cutoff" type="range" min="0.1" max="0.9" step="0.05">
      <output>{{ cutoff.toFixed(2) }}</output>
    </label>
    <label><input v-model="textured" type="checkbox"> Stripes</label>
  </div>
</template>
