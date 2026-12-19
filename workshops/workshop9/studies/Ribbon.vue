<script setup lang="ts">
import { geo } from '@/lib-components/index.js'
import { Euler } from 'three'

defineProps<{ value: number }>()

// Each fin has a porcelain body, an ink seam and a cobalt edge.
// Rotate the whole assembly in its own frame before distributing copies.
const fin = geo.join([
  geo.box({ width: .074, height: .58, depth: 1.65 })
    .transform({ translate: [0, 0, -.17] }).material('body'),
  geo.box({ width: .074, height: .58, depth: .045 })
    .transform({ translate: [0, 0, .68] }).material('seam'),
  geo.box({ width: .074, height: .58, depth: .29 })
    .transform({ translate: [0, 0, .85] }).material('edge'),
]).transform({ rotate: geo.param('pitch', [0, 0, 0]) })

const ribbon = fin.distribute({
  points: Array.from({ length: 112 }, (_, i) => {
    const a = i * 2 * Math.PI / 112
    return {
      position: [2.48 * Math.sin(a), .48 * Math.sin(2 * a), 2.48 * Math.cos(a)] as const,
      rotation: new Euler(a, a, 0, 'YXZ'),
    }
  }),
})
const materials = {
  body: { color: 0xd4dae5, roughness: .55 },
  seam: { color: 0x131e38 },
  edge: { color: 0x244cff, roughness: .35 },
}
</script>

<template>
  <vx-geometry :graph="ribbon" :materials="materials"
    :parameters="{ pitch: [value * Math.PI / 180, 0, 0] }" />
</template>
