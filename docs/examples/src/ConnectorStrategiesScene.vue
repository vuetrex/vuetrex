<script setup lang="ts">
import Equipment from './Equipment.vue'
import { studioLook, Vuetrex, connectors } from '@vuetrex/vuetrex'

import { computed, ref } from 'vue'
const rise = ref(0.25)
const routes = [
  { id: 'direct', strategy: 'direct', color: 0x2a5cb2 },
  { id: 'orthogonal', strategy: 'orthogonal', color: 0x147584 },
  { id: 'bezier', strategy: 'bezier', color: 0xc34b23 },
  { id: 'spline', strategy: 'spline', color: 0x555555 },
]

const graph = computed(() => connectors
  .edges(routes, {
    keyBy: ({ item }) => item.id,
    from: ({ item }) => `${item.id}-from`,
    to: ({ item }) => `${item.id}-to`,
  })
  .route({
    strategy: ({ item }) => item.strategy,
    elevation: ({ item }) => item.strategy === 'direct' ? 0 : rise.value,
    fromPort: 'right',
    toPort: 'left',
  })
  .stroke({
    color: ({ item }) => item.color,
    width: 0.05,
    markerEnd: 'arrow',
  }))

const look = studioLook('porcelain')
</script>

<template>
  <Vuetrex height="420px">
    <vx-camera fit="content" :direction="[0.28, 1.23, 1]" :padding="0.14" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-layer :gap="0.52">
      <vx-row v-for="(route, i) in routes" :key="route.id" :gap="2.6">
        <Equipment :id="route.id + '-from'" :load="(i + 1) / 4" :selected="true" />
        <Equipment :id="route.id + '-to'" :load="(i + 1) / 4" :selected="false" />
      </vx-row>
    </vx-layer>
    <vx-connectors :graph="graph" />
  </Vuetrex>
  <div class="vx-controls">
    <label>Elevation <input v-model.number="rise" type="range" min="0" max="1.2" step="0.05">
      <output>{{ rise.toFixed(2) }}</output>
    </label>
  </div>
</template>
