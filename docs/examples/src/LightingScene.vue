<script setup lang="ts">
import { computed, ref } from 'vue'
import { finishes, studioLook, Vuetrex } from '@vuetrex/vuetrex'

const finish = ref<'porcelain' | 'graphite'>('porcelain')
const look = computed(() => studioLook(finish.value))
const angle = ref(-42)
const shadows = ref(true)
const metal = finishes.satinMetal({ color: '#becad4' })
const enamel = finishes.glazedCeramic({ color: '#c95531', roughness: 0.3 })
const lamp = finishes.tintedGlass({ color: '#1b8989', opacity: 0.86,
  emissive: '#097d76', emissiveIntensity: 0.3 })
</script>

<template>
  <Vuetrex height="360px">
    <vx-camera fit="content" :direction="[0.38, 0.5, 1]" :padding="0.14" :duration="0" />
    <!-- #region light -->
    <vx-lighting v-bind="look.lighting" :key-azimuth="angle"
      :shadow-quality="shadows ? 'medium' : 'off'" />
    <!-- #endregion light -->
    <vx-environment v-bind="look.environment" :rotation="-1.05" />
    <vx-floor v-bind="look.floor" :grid="false" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="0.38">
      <vx-stack :gap="0">
        <vx-cylinder :size="1.6" :height="0.2" :material="metal" />
        <vx-cylinder :size="1.2" :height="1.58" :material="metal" />
        <vx-cylinder :size="1.04" :height="0.1" :material="metal" />
      </vx-stack>
      <vx-stack :gap="0">
        <vx-box :size="1.54" :height="0.14" :material="metal" />
        <vx-box :size="1.42" :height="1.26" :bevel="0.11" :material="enamel" />
      </vx-stack>
      <vx-stack :gap="0">
        <vx-cylinder :size="1.56" :height="0.2" :material="metal" />
        <vx-cylinder :size="1.4" :height="0.85" :material="lamp" />
        <vx-cylinder :size="1.46" :height="0.14" :material="metal" />
      </vx-stack>
    </vx-row>
  </Vuetrex>
  <div class="vx-controls">
    <button :aria-pressed="finish === 'porcelain'" @click="finish = 'porcelain'">Porcelain</button>
    <button :aria-pressed="finish === 'graphite'" @click="finish = 'graphite'">Graphite</button>
    <label>Key angle <input v-model.number="angle" type="range" min="-180" max="180">
      <output>{{ angle }}°</output>
    </label>
    <label><input v-model="shadows" type="checkbox"> Shadows</label>
  </div>
</template>
