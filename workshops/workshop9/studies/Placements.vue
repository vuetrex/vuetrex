<script setup lang="ts">
import { computed } from 'vue'
import { Vector3 } from 'three'
import { geo, ring, row, sphere } from '@/lib-components/index.js'

const props = defineProps<{ value: number }>()
const towers = [3, 6, 4, 7, 9, 5, 3, 4, 6, 5, 7, 4].map((floors, id) => ({
  id: 'tower-' + id,
  model: geo.join([
    geo.box({ width: .43, depth: .43, height: floors * .2 }).material('core'),
    geo.box({ width: .62, depth: .62, height: .105 })
      .distribute({ pattern: 'line', count: floors + 1,
        start: [0, -floors * .1, 0], end: [0, floors * .1, 0] })
      .material('slabs'),
  ]),
}))
const placements = computed(() => {
  if (props.value === 1) return row(towers, {}, { gap: .72 })
  if (props.value === 2) return sphere(towers, { origin: new Vector3(0, 3.4, 0) }, { radius: 1.65 })
  return ring(towers, {}, { radius: 2.45, faceCenter: true })
})
</script>

<template>
  <vx-group v-for="(tower, i) in towers" :key="tower.id" :placement="placements[i]" fit="none">
    <vx-geometry :graph="tower.model" :materials="{
      core: { color: 0x202f46 }, slabs: { color: i === 4 ? 0x234aff : 0xcad2e0 },
    }" />
  </vx-group>
</template>
