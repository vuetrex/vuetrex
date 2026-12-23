<script setup lang="ts">
import { ref } from 'vue'
import { finishes, studioLook, Vuetrex } from '@vuetrex/vuetrex'
import { elements } from './Roof.js'

const rise = ref(0.75)
const useClay = ref(true)
const studio = studioLook('porcelain')
const limestone = finishes.matteCeramic({ color: '#eee6d4' })
const glazing = finishes.glazedCeramic({ color: '#294453' })
const patina = finishes.satinMetal({ color: '#43827e', metalness: 0.55 })
const clay = finishes.matteCeramic({ color: '#b44926' })
</script>

<template>
  <Vuetrex height="360px" :settings="{ backgroundColor: 0xffffff }" :elements="elements">
    <vx-camera :direction="[3.8, 4.9, 9]" :padding="0.08" :duration="0" />
    <vx-lighting v-bind="studio.lighting" />
    <vx-environment v-bind="studio.environment" />
    <vx-floor v-bind="studio.floor" :fade-start="8" :fade-end="20" />
    <vx-composer v-bind="studio.composer" />
    <vx-row :gap="0.26">
      <vx-stack v-for="hall in ['flat', 'gable']" :key="hall" :gap="0">
        <vx-box :size="2.04" :depth="2.94" :height="0.06" :material="glazing" />
        <vx-box :size="2.15" :depth="3.1" :height="0.12" :material="limestone" />
        <vx-box :size="1.82" :depth="2.7" :height="0.24" :material="limestone" />
        <vx-row :gap="0">
          <template v-for="bay in 5" :key="bay">
            <vx-box :size="0.08" :depth="2.7" :height="0.9" :material="limestone" />
            <vx-box :size="0.26" :depth="2.48" :height="0.9" :material="glazing" />
          </template>
          <vx-box :size="0.08" :depth="2.7" :height="0.9" :material="limestone" />
        </vx-row>
        <vx-box :size="1.96" :depth="2.85" :height="0.09" :material="limestone" />
        <vx-roof v-if="hall === 'gable'" :size="1.96" :depth="2.85" :height="rise"
          :material="useClay ? clay : patina" @click="useClay = !useClay" />
      </vx-stack>
    </vx-row>
  </Vuetrex>
  <div class="vx-controls">
    <label>Roof rise
      <input type="range" v-model.number="rise" min="0.15" max="1.25" step="0.05">
      <output>{{ rise.toFixed(2) }}</output>
    </label>
    <button type="button" @click="useClay = !useClay">Use {{ useClay ? 'patina' : 'clay' }}</button>
  </div>
</template>
