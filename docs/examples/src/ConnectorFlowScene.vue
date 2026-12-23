<script setup lang="ts">
import Equipment from './Equipment.vue'
import { computed, ref } from 'vue'
import { studioLook, Vuetrex, connectors, particles } from '@vuetrex/vuetrex'

const flowing = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches)
const speed = ref(0.85)
const links = [
  { id: 'gateway-orders', from: 'gateway', to: 'orders', critical: true },
  { id: 'orders-payments', from: 'orders', to: 'payments', critical: false },
]

const graph = computed(() => {
  const routes = connectors
    .edges(links, {
      keyBy: ({ item }) => item.id,
      from: ({ item }) => item.from,
      to: ({ item }) => item.to,
    })
    .route({ strategy: 'bezier', elevation: 0.25 })
    .stroke({
      color: ({ item }) => item.critical ? 0xb9401e : 0x166b7c,
      width: 0.052,
      markerEnd: 'arrow',
    })

  return flowing.value
    ? routes.flow(route => particles
        .path(route.points, { key: route.key, item: route.item, count: 8 })
        .appearance({ color: 0xffa226, size: 0.22 })
        .motion({ speed: speed.value }))
    : routes
})

const look = studioLook('porcelain')
</script>

<template>
  <Vuetrex height="300px">
    <vx-camera fit="content" :direction="[0.34, 0.64, 1]" :padding="0.14" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="1.7">
      <Equipment id="gateway" :selected="false" :load="0.33" />
      <Equipment id="orders" :selected="true" :load="1" />
      <Equipment id="payments" :selected="false" :load="0.5" />
    </vx-row>
    <vx-connectors :graph="graph" />
  </Vuetrex>
  <div class="vx-controls">
    <button :aria-pressed="flowing" @click="flowing = !flowing">{{ flowing ? 'Hide flow' : 'Show flow' }}</button>
    <label>Speed <input v-model.number="speed" type="range" min="0.2" max="2" step="0.05" :disabled="!flowing">
      <output>{{ speed.toFixed(2) }} units/s</output>
    </label>
  </div>
</template>
