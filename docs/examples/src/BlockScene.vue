<script setup lang="ts">
import { ref } from 'vue'
import { studioLook, Vuetrex } from '@vuetrex/vuetrex'
import Building from './Building.vue'

const look = studioLook('porcelain')
const selected = ref('scene')
const terrace = ref(false)
const lots = ref([
  { id: 'maple', floors: 6 }, { id: 'cedar', floors: 8 }, { id: 'alder', floors: 5 },
  { id: 'ash', floors: 3 }, { id: 'linden', floors: 2 }, { id: 'elm', floors: 4 },
])
</script>

<template>
  <Vuetrex height="380px" :camera="selected">
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" />
    <vx-camera fit="content" :direction="[0.55, 0.68, 1]" :padding="0.15" :duration="0" />
    <vx-group :gap="0.34">
      <Building v-for="lot in lots" :key="lot.id" :id="lot.id"
        :floors="lot.floors" :terrace="terrace" :active="selected === lot.id"
        @click="selected = lot.id" />
    </vx-group>
  </Vuetrex>
  <div class="vx-controls">
    <button :aria-pressed="terrace" @click="terrace = !terrace">Roof terraces</button>
    <button @click="lots.reverse()">Reverse order</button>
    <select v-model="selected" aria-label="Focus building">
      <option value="scene">Overview</option>
      <option v-for="lot in lots" :key="lot.id" :value="lot.id">{{ lot.id }}</option>
    </select>
    <button :disabled="selected === 'scene'" @click="selected = 'scene'">Reset view</button>
  </div>
</template>
