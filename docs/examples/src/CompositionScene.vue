<script setup lang="ts">
import { computed, ref } from 'vue'
import { compose, connectors, studioLook, Vuetrex } from '@vuetrex/vuetrex'
import { serviceRecipe, type Snapshot } from './serviceRecipe.js'
import Equipment from './Equipment.vue'

const look = studioLook('porcelain')
const links = [
  { id: 'lookup', from: 'gateway', to: 'cache' },
  { id: 'miss', from: 'cache', to: 'catalog' },
  { id: 'checkout', from: 'gateway', to: 'orders' },
  { id: 'availability', from: 'catalog', to: 'inventory' },
  { id: 'reserve', from: 'orders', to: 'inventory' },
]

// #region plan
const running = ref(true)
const snapshot = computed<Snapshot>(() => ({
  services: [
    { id: 'cache', status: running.value ? 'running' : 'stopped', pods: [40, 26] },
    { id: 'catalog', status: 'running', pods: [13, 18] },
    { id: 'inventory', status: 'running', pods: [30, 25, 28] },
    { id: 'orders', status: 'running', pods: [22, 24] },
    { id: 'gateway', status: 'running', pods: [52, 46] },
  ],
  links,
}))
const plan = computed(() => compose(serviceRecipe, snapshot.value).fragment)
// #endregion plan

// #region routes
const routes = computed(() => connectors.edges(plan.value.connections, {
  keyBy: ({ item }) => item.id,
  from: ({ item }) => item.from,
  to: ({ item }) => item.to,
}).route({ strategy: 'bezier', elevation: 0.25 })
  .stroke({
    color: ({ item }) => item.from === 'cache' || item.to === 'cache' ? 0xbd481f : 0x116276,
    width: 0.075, markerStart: 'dot', markerEnd: 'arrow',
  }))
// #endregion routes
</script>

<template>
  <Vuetrex height="clamp(240px, 70vw, 380px)">
    <vx-camera fit="content" :direction="[0.13, 0.76, 1]" :padding="0.075" :duration="0" />
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :color="0xeeeae2" />
    <vx-composer v-bind="look.composer" :ambient-occlusion="{ intensity: 0.32, radius: 0.35, power: 1.3 }" />
    <!-- #region equipment -->
    <Equipment v-for="node in plan.nodes" :key="node.id"
      :id="node.id" :placement="node.placement"
      :load="node.data.rate / 100" :selected="node.id === 'cache'" />
    <vx-connectors :graph="routes" />
    <!-- #endregion equipment -->
  </Vuetrex>
  <div class="vx-controls">
    <button @click="running = !running">{{ running ? 'Stop cache' : 'Start cache' }}</button>
    <output>{{ plan.nodes.length }} services · {{ plan.connections.length }} links</output>
  </div>
</template>
