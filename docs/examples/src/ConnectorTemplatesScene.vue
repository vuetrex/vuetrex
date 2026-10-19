<script setup lang="ts">
import { computed, ref } from 'vue'
import { Quaternion, Vector3 } from 'three'
import { Vuetrex, defineVxStyleSheet } from '@exceeder/vuetrex'
import Cafe3D from './Cafe3D.vue'

const rotated = ref(true)
const wide = ref(false)
const placement = computed(() => ({
  position: new Vector3(-1.8, 0, 0),
  orientation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rotated.value ? Math.PI / 4 : 0),
  scale: new Vector3(1, 1, 1),
}))
const services = { position: new Vector3(2, 0, 0), orientation: new Quaternion(), scale: new Vector3(1, 1, 1) }
const styles = defineVxStyleSheet({ common: { connectors: {
  network: { routeStrategy: 'bezier', strokeColor: '#4c7fb2', strokeWidth: 0.035 },
  water: { routeStrategy: 'orthogonal', clearance: 0.35, strokeColor: '#2a5cb2', strokeWidth: 0.025 },
} } })
</script>

<template>
  <div>
    <div class="template-controls">
      <button @click="rotated = !rotated">{{ rotated ? 'Straighten cafe' : 'Rotate cafe 45°' }}</button>
      <button @click="wide = !wide">{{ wide ? 'Narrow cafe' : 'Widen cafe' }}</button>
    </div>
    <Vuetrex height="380px" :sheets="[styles]">
      <vx-group :placement="placement">
        <Cafe3D id="cafe" :width="wide ? 2.6 : 1.8">
          <template #ports>
            <vx-port name="delivery" face="front" :at="[0.8, 0.2]" />
          </template>
          <template #connections>
            <vx-edge key="internet" from="cafe.internet" to="router" appearance="network" />
          </template>
        </Cafe3D>
      </vx-group>
      <vx-layer :placement="services" :gap="0.8">
        <vx-box id="router" text="Router" :height="0.5" :size="0.8" :material="{ color: '#2a5cb2' }" />
        <vx-box id="pump" text="Water" :height="0.5" :size="0.8" :material="{ color: '#333333' }" />
      </vx-layer>
      <vx-connectors scope="utilities" appearance="water">
        <vx-edge key="water-cafe" from="pump" to="cafe.waterMain" />
        <vx-edge key="delivery-cafe" from="router" to="cafe.delivery" stroke-color="#d4a12a" />
      </vx-connectors>
    </Vuetrex>
  </div>
</template>

<style scoped>
.template-controls { display: flex; gap: 0.6rem; padding: 0.75rem; background: #f0f0f0; }
button { padding: 0.4rem 0.7rem; border: 1px solid #b8b8b8; border-radius: 6px; color: #2c3e50; }
</style>
