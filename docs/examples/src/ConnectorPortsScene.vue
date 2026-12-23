<script setup lang="ts">
import Equipment from './Equipment.vue'
import { computed, ref } from 'vue'
import {
  studioLook, Vuetrex,
  connectors,
  type ConnectorPort,
} from '@vuetrex/vuetrex'

interface PortPair {
  label: string
  from: ConnectorPort
  to: ConnectorPort
}

const choices: PortPair[] = [
  { label: 'Facing sides', from: 'right', to: 'left' },
  { label: 'Top surfaces', from: 'top', to: 'top' },
  { label: 'Front → back', from: 'front', to: 'back' },
  {
    label: 'Exact top corners',
    from: { x: 1, y: 1, z: 0.5 },
    to: { x: 0, y: 1, z: 0.5 },
  },
]

const selected = ref(0)
const ports = computed(() => choices[selected.value])
const graph = computed(() => connectors
  .edge(
    { node: 'producer', port: ports.value.from },
    { node: 'consumer', port: ports.value.to },
    { key: 'selected-ports' },
  )
  .route({ strategy: 'bezier', elevation: 0.25 })
  .stroke({ color: 0xc04925, width: 0.055, markerStart: 'dot', markerEnd: 'arrow' }))

const look = studioLook('porcelain')
</script>

<template>
  <Vuetrex height="340px">
    <vx-camera fit="content" :direction="[0.34, 0.64, 1]" :padding="0.14" :duration="0" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="2">
      <Equipment id="producer" :selected="true" :load="0.8" />
      <Equipment id="consumer" :selected="false" :load="0.35" />
    </vx-row>
    <vx-connectors :graph="graph" />
  </Vuetrex>
  <div class="vx-controls">
    <button v-for="(choice, i) in choices" :key="choice.label"
      :aria-pressed="selected === i" @click="selected = i">{{ choice.label }}</button>
  </div>
</template>
