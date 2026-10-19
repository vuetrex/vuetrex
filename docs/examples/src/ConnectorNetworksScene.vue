<script setup lang="ts">
import { Vuetrex, connectors, particles } from '@exceeder/vuetrex'

const bus = connectors
  .bus('gateway', ['catalog', 'orders', 'payments'], { key: 'gateway-api-bus' })
  .route({ strategy: 'orthogonal', fromPort: 'right', toPort: 'left', elevation: 0.18 })
  .stroke({ key: 'underlay', color: 0x232323, width: 0.075, markerEnd: false })
  .stroke({ key: 'shaft', color: 0x4c7fb2, width: 0.022, markerEnd: 'arrow' })
  .flow(route => particles
    .path(route.points, { key: route.key, count: 28, distribution: 'even', spread: 0.025 })
    .appearance({ color: 0xa0ffff, size: 0.035, opacity: 0.7, blending: 'additive' })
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
  .route({ strategy: 'bezier', elevation: 0.34 })
  .bundle({ keyBy: ({ item }) => item.channel, width: 0.09, color: 0x333333 })
  .stroke({ color: 0x4c7fb2, width: 0.018, markerEnd: 'arrow' })

const graph = bus.join(bundle)
</script>

<template>
  <Vuetrex
    height="440px"
  >
    <vx-layer :gap="0.9">
      <vx-row :gap="0.9">
        <vx-box id="gateway" text="gateway" :material="{ color: 0x555555 }" />
      </vx-row>
      <vx-row :gap="0.65">
        <vx-box id="catalog" text="catalog" :material="{ color: 0x555555 }" />
        <vx-box id="orders" text="orders" :material="{ color: 0x2a5cb2 }" />
        <vx-box id="payments" text="payments" :material="{ color: 0x555555 }" />
      </vx-row>
      <vx-row :gap="0.65">
        <vx-box id="worker-a" text="worker A" :size="0.8" :material="{ color: 0x333333 }" />
        <vx-box id="worker-b" text="worker B" :size="0.8" :material="{ color: 0x333333 }" />
      </vx-row>
    </vx-layer>
    <vx-connectors :graph="graph" />
  </Vuetrex>
</template>
