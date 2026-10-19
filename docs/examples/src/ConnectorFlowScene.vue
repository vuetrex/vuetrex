<script setup lang="ts">
import { computed, ref } from 'vue'
import { Vuetrex, connectors, particles } from '@exceeder/vuetrex'

const flowing = ref(true)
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
    .route({ strategy: 'bezier', elevation: 0.28 })
    .stroke({
      color: ({ item }) => item.critical ? 0xd4a12a : 0x4c7fb2,
      width: 0.022,
      markerEnd: 'arrow',
    })

  return flowing.value
    ? routes.flow(route => particles
        .path(route.points, { key: route.key, item: route.item, count: 16 })
        .appearance({ color: 0xa0ffff, size: 0.045 })
        .motion({ speed: 0.75 }))
    : routes
})
</script>

<template>
  <div>
    <div class="example-controls">
      <button @click="flowing = !flowing">
        {{ flowing ? 'Pause flow' : 'Show flow' }}
      </button>
    </div>

    <Vuetrex
      height="380px" :settings="{ gap: 0.7 }"
    >
      <vx-row :gap="0.7">
        <vx-box id="gateway" text="gateway" :material="{ color: 0x555555 }" />
        <vx-box id="orders" text="orders" :material="{ color: 0xa4322a }" />
        <vx-box id="payments" text="payments" :material="{ color: 0x555555 }" />
      </vx-row>
      <vx-connectors :graph="graph" />
    </Vuetrex>
  </div>
</template>

<style scoped>
.example-controls {
  padding: 0.7rem;
  background: #f0f0f0;
}

button {
  border: 1px solid #b8b8b8;
  border-radius: 6px;
  padding: 0.4rem 0.7rem;
  color: #2c3e50;
  background: #ffffff;
  cursor: pointer;
}
</style>
