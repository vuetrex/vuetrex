<script setup lang="ts">
import { Vuetrex, connectors } from '@exceeder/vuetrex'

const routes = [
  { id: 'direct', strategy: 'direct', color: 0x2a5cb2 },
  { id: 'orthogonal', strategy: 'orthogonal', color: 0x2f7a3a },
  { id: 'bezier', strategy: 'bezier', color: 0xd4a12a },
  { id: 'spline', strategy: 'spline', color: 0x555555 },
]

const graph = connectors
  .edges(routes, {
    keyBy: ({ item }) => item.id,
    from: ({ item }) => `${item.id}-from`,
    to: ({ item }) => `${item.id}-to`,
  })
  .route({
    strategy: ({ item }) => item.strategy,
    elevation: ({ item }) => item.strategy === 'direct' ? 0 : 0.22,
    fromPort: 'right',
    toPort: 'left',
  })
  .stroke({
    color: ({ item }) => item.color,
    width: 0.025,
    markerEnd: 'arrow',
  })
</script>

<template>
  <Vuetrex
    height="390px"
  >
    <vx-layer :gap="0.65">
      <vx-row v-for="route in routes" :key="route.id" :gap="1.8">
        <vx-box
          :id="`${route.id}-from`"
          :text="route.strategy"
          :size="0.78"
          :height="0.28"
          :material="{ color: 0x555555 }"
        />
        <vx-box
          :id="`${route.id}-to`"
          text="target"
          :size="0.78"
          :height="0.28"
          :material="{ color: 0x333333 }"
        />
      </vx-row>
    </vx-layer>
    <vx-connectors :graph="graph" />
  </Vuetrex>
</template>
