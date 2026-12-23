<script setup lang="ts">
import { computed, ref } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, defineVxStyleSheet, finishes, studioLook } from '@vuetrex/vuetrex'
import Cafe3D from './Cafe3D.vue'

const rotated = ref(true)
const wide = ref(false)
const placement = computed(() => ({
  position: new Vector3(-1.7, 0, 0),
  orientation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rotated.value ? Math.PI / 4 : 0),
  scale: new Vector3(1, 1, 1),
}))
const services = {
  position: new Vector3(2, 0, 0),
  orientation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 10),
  scale: new Vector3(1, 1, 1),
}
const styles = defineVxStyleSheet({ common: { connectors: {
  network: { routeStrategy: 'bezier', strokeColor: '#c54a26', strokeWidth: 0.058, elevation: 0.25, markerStart: 'dot' },
  water: { routeStrategy: 'orthogonal', clearance: 0.32, strokeColor: '#1264b1', strokeWidth: 0.054, elevation: 0.12, markerEnd: 'dot' },
} } })
const look = studioLook('porcelain')
const shell = finishes.matteCeramic({ color: '#f8ebd6' })
const steel = finishes.satinMetal({ color: '#435466', metalness: 0.55 })
const enamel = finishes.glazedCeramic({ color: '#146597' })
</script>

<template>
  <Vuetrex height="380px" :sheets="[styles]">
    <vx-camera fit="content" :direction="[0.45, 0.61, 1]" :padding="0.15" :duration="0" />
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-group :placement="placement">
      <Cafe3D id="cafe" :width="wide ? 2.6 : 1.8">
        <template #ports>
          <vx-port name="delivery" face="front" :at="[0.8, 0.2]" />
        </template>
        <template #connections>
          <vx-edge key="internet" from="cafe.internet" to="router.fiber" appearance="network" />
        </template>
      </Cafe3D>
    </vx-group>
    <vx-layer :placement="services" :gap="0.96">
      <vx-stack id="pump" :gap="0">
        <vx-port name="outlet" :position="[-0.4, 0.44, 0]" :normal="[-1, 0, 0]" />
        <vx-box :size="1.12" :height="0.2" :material="shell" />
        <vx-cylinder :size="0.96" :height="0.14" :material="steel" />
        <vx-cylinder :size="0.8" :height="0.57" :material="enamel" />
        <vx-cylinder :size="0.96" :height="0.1" :material="steel" />
        <vx-cylinder :size="0.46" :height="0.2" :material="shell" />
        <vx-box :size="0.61" :depth="0.1" :height="0.08" :material="enamel" />
      </vx-stack>
      <vx-stack id="router" :gap="0">
        <vx-port name="fiber" :position="[-0.66, 0.3, -0.24]" :normal="[-1, 0, 0]" />
        <vx-port name="dock" :position="[-0.66, 0.3, 0.24]" :normal="[-1, 0, 0]" />
        <vx-box :size="1.24" :depth="0.84" :height="0.19" :material="steel" />
        <vx-box :size="1.32" :depth="0.9" :height="0.25" :bevel="0.06" :material="shell" />
        <vx-row :gap="0.066">
          <vx-box :size="0.055" :height="0.58" :material="steel" />
          <vx-box v-for="i in 5" :key="i" :size="0.082" :depth="0.3" :height="0.025"
            :material="i < 4 ? { color: '#d75426', emissive: '#ac2700' } : steel" />
          <vx-box :size="0.055" :height="0.58" :material="steel" />
        </vx-row>
      </vx-stack>
    </vx-layer>
    <vx-connectors scope="utilities" appearance="water">
      <vx-edge key="water-cafe" from="pump.outlet" to="cafe.waterMain" />
      <vx-edge key="delivery-cafe" from="router.dock" to="cafe.delivery" stroke-color="#cc8400" />
    </vx-connectors>
  </Vuetrex>
  <div class="vx-controls">
    <button @click="rotated = !rotated">{{ rotated ? 'Straighten cafe' : 'Rotate cafe 45°' }}</button>
    <button @click="wide = !wide">{{ wide ? 'Narrow cafe' : 'Widen cafe' }}</button>
  </div>
</template>
