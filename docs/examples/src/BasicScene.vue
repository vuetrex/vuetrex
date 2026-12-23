<script setup lang="ts">
import { ref } from 'vue'
import { finishes, studioLook, Vuetrex } from '@vuetrex/vuetrex'

const height = ref(1.4)
const look = studioLook('porcelain')
const glaze = finishes.glazedCeramic({ color: '#397487' })
</script>

<template>
  <Vuetrex height="320px" :camera="{ orbit: { target: [0, 0.8, 0], height: 3, radius: 4, azimuth: 32 } }">
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" />
    <vx-box :height="height" :size="1.6" :bevel="0.09" :material="glaze" />
  </Vuetrex>
  <div class="vx-controls">
    <label>Height <input v-model.number="height" type="range" min="0.4" max="2.2" step="0.1">
      <output>{{ height.toFixed(1) }}</output>
    </label>
  </div>
</template>
