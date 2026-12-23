<script setup lang="ts">
import { computed, ref } from 'vue'
import { finishes, studioLook, Vuetrex, type VxHoverProps } from '@vuetrex/vuetrex'

const look = studioLook('graphite')
const surface = finishes.glazedCeramic({ color: '#347587' })
const enabled = ref(true)
const duration = ref(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.5)
const hovered = ref('none')
// These objects share a descriptor. Each object animates its own material.
const hover = computed<VxHoverProps | undefined>(() => enabled.value ? {
  color: '#d76840', emissive: '#a44715', emissiveIntensity: 0.3,
  roughness: 0.32, scale: 1.07, transition: duration.value,
} : undefined)
</script>

<template>
  <Vuetrex height="300px">
    <vx-camera fit="content" :direction="[0.38, 0.58, 1]" :duration="0" :padding="0.12" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="0.52">
      <vx-box :size="1.25" :height="1.13" :bevel="0.09" :material="surface" :hover="hover"
        @pointerenter="hovered = 'box'" @pointerleave="hovered = 'none'" />
      <vx-panel :size="1.68" :depth="1.25" :height="0.3" :material="surface" :hover="hover"
        @pointerenter="hovered = 'panel'" @pointerleave="hovered = 'none'" />
    </vx-row>
  </Vuetrex>
  <div class="vx-controls">
    <label><input v-model="enabled" type="checkbox"> Hover feedback</label>
    <label>Transition
      <select v-model.number="duration">
        <option :value="0">Immediate</option>
        <option :value="0.18">0.18 seconds</option>
        <option :value="0.5">0.5 seconds</option>
        <option :value="1.5">1.5 seconds</option>
      </select>
    </label>
    <output>Under pointer · {{ hovered }}</output>
  </div>
</template>
