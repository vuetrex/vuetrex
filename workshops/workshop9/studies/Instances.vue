<script setup lang="ts">
import { computed, shallowReactive, watchEffect } from 'vue'
import { Matrix4 } from 'three'
import type { InstanceEncoding, VxMouseEvent } from '@/lib-components/index.js'

const props = defineProps<{ value: number }>()
const emit = defineEmits<{ reading: [text: string] }>()
const cells = Array.from({ length: 625 }, (_, i) => {
  const r = Math.hypot(i % 25 - 12, Math.floor(i / 25) - 12)
  return { id: 'cell-' + (i + 1), load: Math.round(48 + 35 * Math.cos(r * .85) + 15 * Math.sin(i)) }
})
type Cell = typeof cells[number]
// Vue tracks Set.has per cell, so selection invalidates only the affected blocks.
const selected = shallowReactive(new Set([cells[313]]))
const ordered = computed(() => props.value ? [...cells].sort((a, b) => b.load - a.load) : cells)
const encoding: InstanceEncoding<Cell> = {
  transform(cell, i) {
    const h = .14 + cell.load * .021
    return new Matrix4().makeScale(.192, h, .192)
      .setPosition((i % 25 - 12) * .24, h / 2, (Math.floor(i / 25) - 12) * .24)
  },
  color: cell => selected.has(cell) ? 0xff591f : cell.load > 72 ? 0x234aff : 0xaab9d1,
}
function pick(event: VxMouseEvent) {
  if (!event.vxInstance) return
  const cell = event.vxInstance.item as Cell
  if (selected.has(cell)) return
  const [previous] = selected
  selected.delete(previous)
  selected.add(cell)
}
watchEffect(() => {
  const [cell] = selected
  emit('reading', cell.id + ' · ' + cell.load + '% load')
})
</script>

<template>
  <vx-instances :items="ordered" key-by="id" :encoding="encoding"
    :material="{ color: 0xffffff }" @click="pick" />
</template>
