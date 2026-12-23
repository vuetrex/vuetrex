<script setup lang="ts">
import { computed, ref } from 'vue'
import { finishes, studioLook, Vuetrex, type VxMaterialProps } from '@vuetrex/vuetrex'

const look = studioLook('porcelain')
const surface = finishes.glazedCeramic({ color: '#316779' })
const attention = { color: '#d0532b', emissive: '#8b3210', emissiveIntensity: 0.3 }
const appearance = ref<'surface' | 'attention' | 'default'>('attention')
const wireframe = ref(false)
// Omit a field to restore its default. Return undefined to clear every override.
const material = computed<VxMaterialProps | undefined>(() => {
  if (appearance.value === 'default') return undefined
  return {
    ...surface,
    ...(appearance.value === 'attention' ? attention : {}),
    ...(wireframe.value ? { wireframe: true } : {}),
  }
})
</script>

<template>
  <Vuetrex height="300px">
    <vx-camera fit="content" :direction="[0.26, 0.46, 1]" :duration="0" :padding="0.12" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-row :gap="0.28">
      <vx-stack v-for="sample in ['edited', 'shared', 'default']" :key="sample" :gap="0">
        <vx-box :height="0.2" :size="1.7" :material="finishes.satinMetal()" />
        <vx-box :height="1.16" :size="1.5" :bevel="0.11"
          :material="sample === 'edited' ? material : sample === 'shared' ? surface : undefined" />
      </vx-stack>
    </vx-row>
  </Vuetrex>
  <div class="vx-controls">
    <label>Left sample
      <select v-model="appearance">
        <option value="surface">Shared surface</option>
        <option value="attention">Attention override</option>
        <option value="default">Stage defaults</option>
      </select>
    </label>
    <label><input v-model="wireframe" type="checkbox" :disabled="appearance === 'default'"> Wireframe</label>
  </div>
</template>
