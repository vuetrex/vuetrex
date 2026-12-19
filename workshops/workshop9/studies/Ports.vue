<script setup lang="ts">
import { computed } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { connectors, particles } from '@/lib-components/index.js'

const props = defineProps<{ value: number }>()
function place(x: number, y: number, z: number) {
  return { position: new Vector3(x, y, z), scale: new Vector3(1, 1, 1), orientation: new Quaternion() }
}
const sockets = Array.from({ length: 9 }, (_, i) => ({
  id: 'socket-' + i,
  placement: place(2.25, 0, (i - 4) * .64),
}))
const hub = computed(() => place(-2.2, props.value / 100, 0))
const wiring = connectors.edges(sockets, {
  keyBy: ({ item }) => item.id,
  from: 'hub',
  to: ({ item }) => item.id,
}).route({ strategy: 'bezier', fromPort: 'right', toPort: 'left' })
  .stroke({ color: 0x234aff, width: .026, markerEnd: false })
  .flow(route => particles.path<typeof sockets[number]>(route.points, { count: 6, distribution: 'even' })
    .appearance({ color: 0xff561f, size: .32, shape: 'disc', blending: 'normal' }).motion({ speed: 1.2 }))
</script>

<template>
  <vx-group :placement="hub" fit="none">
    <vx-box id="hub" :size="1.3" :height=".85" :depth="1.7" :material="{ color: 0x234aff }" />
  </vx-group>
  <vx-group v-for="socket in sockets" :key="socket.id" :placement="socket.placement" fit="none">
    <vx-box :id="socket.id" :size="1.35" :height=".5" :depth=".49" :material="{ color: 0x8496b6 }" />
  </vx-group>
  <vx-connectors :graph="wiring" />
</template>
