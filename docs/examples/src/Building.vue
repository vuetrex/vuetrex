<script setup lang="ts">
import { finishes } from '@vuetrex/vuetrex'

defineEmits<{ click: [] }>()
defineProps<{ id: string, floors: number, terrace: boolean, active: boolean }>()
const stone = finishes.matteCeramic({ color: '#e8dfcb' })
const glass = finishes.glazedCeramic({ color: '#365769' })
</script>

<template>
  <vx-stack :id="id" :gap="0" @click="$emit('click')">
    <vx-box :size="1.38" :height="0.2" :material="stone" />
    <template v-for="floor in floors" :key="floor">
      <vx-box :size="1.08" :height="0.23" :bevel="0.04" :material="glass" />
      <vx-box :size="1.22" :height="0.1" :material="stone" />
    </template>
    <vx-box :size="0.58" :height="0.21" :material="glass" />
    <vx-box :size="terrace ? 1.26 : 0.68" :height="0.1"
      :material="active ? { color: '#e45027' } : stone" />
  </vx-stack>
</template>
