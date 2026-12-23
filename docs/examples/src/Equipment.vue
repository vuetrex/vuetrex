<script setup lang="ts">
import { finishes, type Placement } from '@vuetrex/vuetrex'

defineEmits<{ click: [] }>()
defineProps<{ id: string, placement?: Placement, load: number, selected: boolean, offline?: boolean }>()
const shell = finishes.matteCeramic({ color: '#e4e2d9' })
const frame = finishes.matteCeramic({ color: '#858580' })
const dial = finishes.matteCeramic({ color: '#d6d1c4' })
const dark = finishes.matteCeramic({ color: '#252b30' })
const slate = finishes.matteCeramic({ color: '#39566c' })
const fault = finishes.matteCeramic({ color: '#de4827' })
const lit = { color: '#579a9c', emissive: '#53ddd6', emissiveIntensity: 0.7 }
</script>

<template>
  <vx-stack :id="id" :placement="placement" :gap="0" @click="$emit('click')">
    <vx-box :size="1.42" :depth="0.93" :height="0.07" :material="dark" />
    <vx-box :size="1.56" :depth="1.02" :height="0.12" :bevel="0.045" :material="frame" />
    <vx-row :gap="0.028">
      <vx-box :size="0.12" :depth="0.97" :height="0.21" :material="frame" />
      <vx-stack :gap="0.02">
        <vx-box v-for="n in 3" :key="n" :size="1.18" :depth="0.88" :height="0.056"
          :bevel="0.008" :material="dark" />
      </vx-stack>
      <vx-box :size="0.12" :depth="0.97" :height="0.21" :material="frame" />
    </vx-row>
    <vx-box :size="1.56" :depth="1.02" :height="0.18" :bevel="0.055"
      :material="selected ? slate : shell" />
    <vx-row :gap="0.075">
      <vx-stack :gap="0">
        <vx-cylinder :size="0.6" :height="0.065" :material="frame" />
        <vx-cylinder :size="0.45" :height="0.048" :material="offline ? fault : dark" />
        <vx-cylinder :size="0.32" :height="0.016" :material="offline ? fault : dial" />
        <vx-box :size="0.15" :depth="0.04" :height="0.014" :bevel="0.006" :material="dark" />
      </vx-stack>
      <vx-row :gap="0.06">
        <vx-box v-for="bar in 5" :key="bar" :size="0.065" :depth="0.54"
          :height="0.06" :bevel="0.01" :material="offline ? fault : bar <= Math.round(load * 5) ? lit : dark" />
      </vx-row>
    </vx-row>
  </vx-stack>
</template>
