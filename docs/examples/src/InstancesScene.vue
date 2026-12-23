<script setup lang="ts">
import { computed, ref, shallowReactive } from 'vue'
import { CylinderGeometry, Matrix4 } from 'three'
import { finishes, studioLook, Vuetrex, type InstanceEncoding, type VxMouseEvent } from '@vuetrex/vuetrex'

const look = studioLook('porcelain')
const angle = Math.PI * (3 - Math.sqrt(5))
const seeds = Array.from({ length: 5000 }, (_, i) => {
  const r = Math.sqrt(i / 5000)
  const wave = Math.cos(i * angle * 6 + r * 22)
  return { id: String(i + 1), ripeness: Math.round(50 + 32 * wave + 18 * Math.sin(r * 26)) }
})
type Seed = typeof seeds[number]
const sorted = ref(false)
const ordered = computed(() => sorted.value
  ? [...seeds].sort((a, b) => b.ripeness - a.ripeness)
  : seeds)

// #region encoding
// Vue tracks set membership by ID. A new pick changes only two memberships.
const selected = shallowReactive(new Set(['612']))
const encoding: InstanceEncoding<Seed> = {
  transform(seed, i) {
    const r = Math.sqrt(i / seeds.length)
    const h = 0.28 + (1 - r * r) * 0.76 + seed.ripeness * 0.004
    const picked = selected.has(seed.id)
    const width = picked ? 0.12 : 0.063
    const height = picked ? h + 0.48 : h
    return new Matrix4().makeScale(width, height, width)
      .setPosition(3 * r * Math.cos(i * angle), height / 2, 3 * r * Math.sin(i * angle))
  },
  color(seed) {
    if (selected.has(seed.id)) return 0xff4b15
    if (seed.ripeness > 80) return 0xe3c277
    if (seed.ripeness > 54) return 0x9ead7d
    return seed.ripeness > 30 ? 0x58837d : 0x204852
  },
}
function select(id: string) {
  const [previous] = selected
  selected.delete(previous)
  selected.add(id)
}
function pick(event: VxMouseEvent) {
  if (event.vxInstance) select(event.vxInstance.id)
}
// #endregion encoding

const current = computed(() => seeds[Number([...selected][0]) - 1])
// The host owns geometry returned by a factory and disposes it on unmount.
const pod = () => new CylinderGeometry(0.43, 0.54, 1, 6)
</script>

<template>
  <Vuetrex height="clamp(280px, 84vw, 400px)" :camera="{ orbit: {
    target: [0, 0.7, 0], height: 9.6, radius: 5.1, azimuth: 24,
  } }">
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-stack :gap="0">
      <vx-cylinder :size="7.85" :height="0.32" :material="finishes.matteCeramic()" />
      <vx-instances :items="ordered" key-by="id" :encoding="encoding" :geometry="pod"
        :material="{ color: 0xffffff, roughness: 0.68 }" @click="pick" />
    </vx-stack>
  </Vuetrex>
  <div class="vx-controls">
    <button :aria-pressed="sorted" @click="sorted = !sorted">Sort by ripeness</button>
    <button @click="select(String(Number(current.id) % seeds.length + 1))">Next pod</button>
    <output>Pod {{ current.id }} · {{ current.ripeness }}% ripe</output>
  </div>
</template>
