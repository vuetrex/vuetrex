<script setup lang="ts">
import { computed } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { finishes, geo, type VxDisplayPaintContext } from '@vuetrex/vuetrex'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ id: string; width?: number; depth?: number }>(), { width: 2, depth: 1.4 })
const cream = finishes.matteCeramic({ color: '#fbefd8' })
const metal = finishes.satinMetal({ color: '#344956', metalness: 0.45 })

// Center the storefront on the same local origin as the six ports below.
const shop = computed(() => {
  const { width: w, depth: d } = props
  const glass = geo.box().transform({ scale: [w, 0.78, d], translate: [0, 0.39, 0] }).material('glass')
  const mullions = geo.box().transform({ scale: [0.055, 0.78, d + 0.04] }).material('frame')
    .distribute({ pattern: 'line', count: 6, start: [0.03 - w / 2, 0.39, 0], end: [w / 2 - 0.03, 0.39, 0] })
  const stripes = geo.box().transform({ scale: [w / 11, 0.1, 0.35], rotate: [0.34, 0, 0] })
    .material('canvas')
    .distribute({ pattern: 'line', count: 11, start: [-w * 5 / 11, 0.73, d / 2 + 0.12],
      end: [w * 5 / 11, 0.73, d / 2 + 0.12] })
    .parameterMap({ color: ({ index }) => index % 2 ? 0xffeed0 : 0xd44a27 })
  return geo.join([glass, mullions, stripes])
})
const sign = computed(() => ({
  position: new Vector3(0, 1.12, props.depth / 2 + 0.13),
  orientation: new Quaternion(), scale: new Vector3(1, 1, 1),
}))
function paint({ context, width, height }: VxDisplayPaintContext) {
  context.fillStyle = '#fff1c9'
  context.font = 'bold 90px sans-serif'
  context.textAlign = 'center'
  context.fillText('C A F É', width / 2, height * 0.77)
}
</script>

<template>
  <vx-stack v-bind="$attrs" :id="props.id" :gap="0">
    <vx-box :size="width + 0.2" :depth="depth + 0.2" :height="0.18" :material="cream" />
    <vx-geometry :graph="shop" anchor="origin" :materials="{
      glass: finishes.glazedCeramic({ color: '#326072' }), frame: cream, canvas: { color: 0xffffff },
    }" />
    <vx-box :size="width + 0.08" :depth="depth + 0.08" :height="0.34" :material="metal" />
    <vx-box :size="width + 0.18" :depth="depth + 0.18" :height="0.1" :material="cream" />
    <vx-box :size="width - 0.08" :depth="depth - 0.08" :height="0.025" :material="metal" />
    <vx-group :placement="sign">
      <vx-display-wall shape="flat" :width="1.22" :height="0.28" :thickness="0.055" :bezel="0.01"
        :texture-width="512" :texture-height="128" :frame-color="0x39424a"
        :surface="{ background: '#263644', paint }" />
    </vx-group>
    <vx-port name="mainDoor" :position="[0, 0.15, props.depth / 2]" :normal="[0, 0, 1]" />
    <vx-port name="backDoor" :position="[0, 0.15, -props.depth / 2]" :normal="[0, 0, -1]" />
    <vx-port name="sewer" :position="[-props.width / 3, 0.05, -props.depth / 2]" :normal="[0, 0, -1]" />
    <vx-port name="waterMain" :position="[props.width / 3, 0.15, -props.depth / 2]" :normal="[0, 0, -1]" />
    <vx-port name="electrical" :position="[-props.width / 2, 0.4, 0]" :normal="[-1, 0, 0]" />
    <vx-port name="internet" :position="[props.width / 2, 0.4, 0]" :normal="[1, 0, 0]" />
    <slot name="ports" />
    <slot name="connections" />
  </vx-stack>
</template>
