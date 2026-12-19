<script setup lang="ts">
import { Vuetrex, geo, particles } from '@exceeder/vuetrex'

const lots = [{ id: 'lot-a' }]
const building = geo.box()
const traffic = particles.path([[0, 0, 0], [1, 0, 0]], { count: 4 })
</script>

<template>
  <Vuetrex>
    <vx-environment preset="studio" enabled />
    <vx-lighting :key-intensity="4" shadow-quality="medium" />
    <vx-camera :direction="[8, 6, 11]" fit="content" />
    <vx-floor grid="false" fade-start="10" :fade-end="20" />
    <vx-composer preset="studio" enabled="true" :bloom="{ strength: 0.3 }" />
    <vx-group layout="grid" :size="{ x: 6, z: 4 }">
      <vx-layer elevation="0.4">
        <vx-row :gap="0.25">
          <vx-box id="a" size="2" :height="2" @click="e => e.vxNode.id">
            <vx-port name="out" face="right" />
          </vx-box>
          <vx-spacer width="1" />
          <vx-cylinder id="b" :material="{ color: 'blue' }" />
        </vx-row>
        <vx-connectors scope="lots" @click="(hit, event) => [hit.key, event.clientX]">
          <vx-edge key="a-b" from="a.out" to="b" :stroke-width="0.03" />
        </vx-connectors>
      </vx-layer>
      <vx-panel label-region="south" :lines="['Lots']">
        <vx-stack><vx-ring start-angle="-45"><vx-wedge thickness="0.2" /></vx-ring></vx-stack>
      </vx-panel>
      <vx-instances :items="lots" :key-by="lot => lot.id" />
      <vx-geometry :graph="building" anchor="base" />
      <vx-particles :graph="traffic" paused time-scale="1.5" />
      <vx-display-wall shape="flat" :surface="{ paint: p => p.context.clearRect(0, 0, p.width, p.height) }" />
    </vx-group>
  </Vuetrex>
</template>
