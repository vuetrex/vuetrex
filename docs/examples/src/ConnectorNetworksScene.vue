<script setup lang="ts">
import Equipment from './Equipment.vue'
import { studioLook, Vuetrex, connectors, particles } from '@vuetrex/vuetrex'

import { computed, ref } from 'vue'

const flowing = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches)
const workers = ref(true)
const bus = connectors
  .bus('gateway', ['catalog', 'orders', 'payments'], { key: 'gateway-api-bus' })
  .route({ strategy: 'orthogonal', fromPort: 'front', toPort: 'back', elevation: 0.18 })
  .stroke({ key: 'underlay', color: 0x232323, width: 0.075, markerEnd: false })
  .stroke({ key: 'shaft', color: 0x197889, width: 0.045, markerEnd: 'arrow' })
const moving = bus.flow(route => particles
    .path(route.points, { key: route.key, count: 12, distribution: 'even', spread: 0.025 })
    .appearance({ color: 0xfff3bc, size: 0.09 })
    .motion({ speed: 0.55 }))

const replicas = [
  { id: 'orders-worker-a', from: 'orders', to: 'worker-a', channel: 'orders-workers' },
  { id: 'orders-worker-b', from: 'orders', to: 'worker-b', channel: 'orders-workers' },
]

const bundle = connectors
  .edges(replicas, {
    keyBy: ({ item }) => item.id,
    from: ({ item }) => item.from,
    to: ({ item }) => item.to,
  })
  .route({ strategy: 'bezier', elevation: 0.25 })
  .bundle({ keyBy: ({ item }) => item.channel, width: 0.09, color: 0x993719 })
  .stroke({ color: 0xd76437, width: 0.05, markerEnd: 'arrow' })

const graph = computed(() => {
  const trunk = flowing.value ? moving : bus
  return workers.value ? trunk.join(bundle) : trunk
})

const look = studioLook('porcelain')
</script>

<template>
  <Vuetrex height="440px">
    <vx-camera fit="content" :direction="[0.34, 1.2, 1]" :padding="0.14" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-layer :gap="1.55">
      <Equipment id="gateway" :load="1" :selected="false" />
      <vx-row :gap="0.65">
        <Equipment v-for="id in ['catalog', 'orders', 'payments']" :key="id"
          :id="id" :load="0.66" :selected="id === 'orders'" />
      </vx-row>
      <vx-row :gap="0.65">
        <Equipment id="worker-a" :load="0.33" :selected="false" />
        <Equipment id="worker-b" :load="0.5" :selected="false" />
      </vx-row>
    </vx-layer>
    <vx-connectors :graph="graph" />
  </Vuetrex>
  <div class="vx-controls">
    <label><input type="checkbox" v-model="flowing"> Bus traffic</label>
    <label><input type="checkbox" v-model="workers"> Worker bundle</label>
  </div>
</template>
