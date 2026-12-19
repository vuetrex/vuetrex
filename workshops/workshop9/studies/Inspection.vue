<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { geo, inspectGeometry, type GeometrySource } from '@/lib-components/index.js'

const props = defineProps<{ value: number }>()
const emit = defineEmits<{ reading: [text: string] }>()

// In a 3×3×3 cube, omit the centre and the six face centres.
const sites: [number, number, number][] = []
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1])
    for (const z of [-1, 0, 1])
      if (Math.abs(x) + Math.abs(y) + Math.abs(z) >= 2) sites.push([x, y, z])

function sponge(depth: number): GeometrySource {
  if (!depth) return geo.box({ width: .94, height: .94, depth: .94 })
  return sponge(depth - 1).distribute({ points: sites }).transform({ scale: 1 / 3 })
}
const model = computed(() => sponge(props.value).transform({ scale: 4 }))
watchEffect(() => {
  const report = inspectGeometry(model.value)
  emit('reading', [
    report.graph.nodes.length + ' graph nodes',
    report.recordCount.toLocaleString('en-US') + (report.recordCount === 1 ? ' box' : ' boxes'),
    report.prototypeCount + ' prototype',
  ].join(' · '))
})
</script>

<template>
  <vx-geometry :graph="model" :material="{ color: 0x3259ed, roughness: .6 }" />
</template>
