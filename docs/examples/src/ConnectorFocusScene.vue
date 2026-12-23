<script setup lang="ts">
import Equipment from './Equipment.vue'
import { ref } from 'vue'
import {
  studioLook, Vuetrex,
  connectors,
  type ConnectorHit
} from '@vuetrex/vuetrex'

const nodes = ['orders', 'gateway', 'payments']
const camera = ref('scene')
const selectedConnector = ref('none')

const graph = connectors
  .edges([
    { id: 'gateway-orders', from: 'gateway', to: 'orders', color: 0xc34b23 },
    { id: 'gateway-payments', from: 'gateway', to: 'payments', color: 0x147584 },
  ], {
    keyBy: ({ item }) => item.id,
    from: ({ item }) => item.from,
    to: ({ item }) => item.to,
  })
  .route({ strategy: 'bezier', elevation: 0.25 })
  .stroke({ color: ({ item }) => item.color, width: 0.085, markerEnd: 'arrow' })

function focus(id: string) {
  camera.value = camera.value === id ? 'scene' : id
}

function selectConnector(hit: ConnectorHit) {
  selectedConnector.value = hit.pathPosition === undefined
    ? hit.key : `${hit.key} at ${Math.round(hit.pathPosition * 100)}%`
}

const look = studioLook('porcelain')
</script>

<template>
  <Vuetrex height="340px" :camera="camera">
    <vx-camera fit="content" :direction="[0.34, 0.64, 1]" :padding="0.12" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="1.45">
      <Equipment v-for="(id, i) in nodes" :key="id" :id="id" :load="(i + 1) / 3"
        :selected="camera === id || (camera === 'scene' && id === 'gateway')" @click="focus(id)" />
    </vx-row>
    <vx-connectors :graph="graph" @click="selectConnector" />
  </Vuetrex>
  <div class="vx-controls">
    <select v-model="camera" aria-label="Focus service">
      <option value="scene">All services</option>
      <option v-for="id in nodes" :key="id">{{ id }}</option>
    </select>
    <button @click="camera = 'scene'">Overview</button>
    <span role="status">Route · {{ selectedConnector }}</span>
  </div>
</template>
