<template>
  <!-- Flat samples catch the contact shadows. A recessed foot leaves a thin dark reveal. -->
  <vx-group v-if="platform" :placement="at(0, 0, 0)">
    <vx-box :size="8.12" :depth="5.72" :height="0.11" :material="trim" />
  </vx-group>
  <vx-group v-if="platform" :placement="at(0, 0.11, 0)">
    <vx-box :size="8.32" :depth="5.92" :height="0.19" :bevel="0.07" :material="deck" />
  </vx-group>
  <vx-group :placement="at(0, base + 1.22, 2.55)">
    <vx-display-wall id="wall" shape="curved" :radius="5" :arc="89" :height="2.44" :thickness="0.12"
      :bezel="0.065" :frame-color="dark ? 0x596067 : 0x9e9d9a" :surface="surface"
      :texture-width="2048" :texture-height="640" :screen-style="screen" />
  </vx-group>
  <template v-for="sample in samples" :key="sample.id">
    <vx-group :placement="at(sample.x, base, sample.z)">
      <component :is="sample.shape" :size="1.94" :height="0.095" :material="trim" @click="emit('focus', sample.id)" />
    </vx-group>
    <vx-group :placement="at(sample.x, base + 0.095, sample.z)">
      <component :is="sample.shape" :id="sample.id" v-bind="sample.shape === 'vx-box' ? { bevel: 0.11 } : {}" :size="1.68" :height="sample.height"
        :material="sample.material" :effects="sample.effects" @click="emit('focus', sample.id)" />
    </vx-group>
  </template>
  <!-- The luminous sample has a pair of machined collars to show reflected light. -->
  <vx-group v-for="y in [0.10, 1.29]" :key="y" :placement="at(2.26, base + y, 0.08)">
    <vx-cylinder :size="1.75" :height="0.16" :material="trim" @click="emit('focus', 'glow-cylinder')" />
  </vx-group>
  <vx-group v-for="(color, i) in swatches" :key="color" :placement="at((i - 5) * 0.58, base, 2.34)">
    <vx-box :size="0.54" :depth="0.28" :height="0.045" :material="{ color, roughness: 0.64, metalness: 0 }" />
  </vx-group>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Quaternion, Vector3 } from 'three'
import type { VxDisplayPaintContext, VxNodeEffects, VxMaterialProps } from '@/lib-components'

const props = defineProps<{
  dark: boolean
  platform: boolean
  samples: Array<{ id: string; shape: string; x: number; z: number; height: number; material: VxMaterialProps; effects: VxNodeEffects }>
}>()
const emit = defineEmits<{ focus: [id: string] }>()
// Root layout starts at -0.1. Keep the contact plane at the stage floor (world Y = 0).
const at = (x: number, y: number, z: number) => ({
  position: new Vector3(x, y + 0.1, z), orientation: new Quaternion(), scale: new Vector3(1, 1, 1),
})
const base = computed(() => props.platform ? 0.30 : 0)
const deck = computed(() => ({ color: props.dark ? '#303338' : '#c2c4c6', roughness: 0.55, metalness: 0.04 }))
const trim = computed(() => ({ color: props.dark ? '#50545a' : '#b7babd', roughness: 0.34, metalness: 0.72 }))
const swatches = Array.from({ length: 11 }, (_, i) => Math.round(255 * i / 10) * 0x010101)
const screen = { brightness: 0.5, effects: { bloom: 'exclude' as const } }
const surface = computed(() => ({
  background: props.dark ? '#151b20' : '#edece7',
  paint({ context: ctx, width, height }: VxDisplayPaintContext) {
    // An unchanging reference pattern makes clipping and colour shifts easy to compare.
    ctx.scale(width / 2048, height / 640)
    const ink = props.dark ? '#e4e6e0' : '#293039'
    ctx.fillStyle = ink
    ctx.font = '500 52px Helvetica, sans-serif'
    ctx.fillText('Light Lab', 72, 92)
    ctx.font = '36px monospace'
    ctx.textAlign = 'right'
    ctx.fillText('04   /   MATERIAL STUDY', 1976, 88)
    ctx.globalAlpha = 0.24
    for (let x = 72; x <= 1976; x += 68) ctx.fillRect(x, 152, 2, 408)
    for (let y = 152; y <= 560; y += 68) ctx.fillRect(72, y, 1906, 2)
    ctx.globalAlpha = 1
    for (const [center, color] of [[0.27, '#689efd'], [0.53, '#23bf94'], [0.76, '#f06739']] as const) {
      ctx.beginPath()
      for (let i = 0; i <= 400; i++) {
        const t = i / 400
        const y = Math.exp(-(((t - center) / 0.15) ** 2))
        ctx.lineTo(72 + 1904 * t, 560 - 390 * y)
      }
      ctx.strokeStyle = ctx.fillStyle = color
      ctx.lineWidth = 7
      ctx.stroke()
      ctx.globalAlpha = 0.14
      ctx.fill()
      ctx.globalAlpha = 1
    }
  },
}))
</script>
