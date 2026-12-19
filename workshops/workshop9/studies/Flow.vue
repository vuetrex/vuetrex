<script setup lang="ts">
import { geo, particles } from '@/lib-components/index.js'

defineProps<{ value: number }>()
const path = Array.from({ length: 192 }, (_, i) => {
  const a = i * Math.PI / 96
  const r = 2 + Math.cos(3 * a)
  return [r * Math.cos(2 * a), 1.6 + Math.sin(3 * a), r * Math.sin(2 * a)] as const
})

// Sample a single trefoil twice. Each collar's local Y axis follows the path.
const stations = geo.curvePoints({ points: [...path, path[0]], count: 72,
  align: 'tangent', includeEndpoints: false })
const collars = geo.icosphere({ radius: .23, detail: 2 })
  .transform({ scale: [1, .24, 1] }).distribute(stations)
const current = particles.path(path, { closed: true, count: 2400, spread: .105, seed: 'ink' })
  .appearance({ color: 0x163fff, blending: 'normal', shape: 'disc',
    size: ({ random }) => .055 + random * .1 })
  .motion({ speed: 1.8 })
</script>

<template>
  <vx-geometry :graph="collars" anchor="origin" :participates-in-layout="false"
    :material="{ color: 0x7584a0 }" />
  <vx-particles :graph="current" anchor="origin" :participates-in-layout="false"
    :paused="value === 0" :time-scale="value / 100" />
</template>
