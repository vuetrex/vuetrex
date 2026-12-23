<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { studioLook, Vuetrex } from '@vuetrex/vuetrex'
import Equipment from './Equipment.vue'

const look = studioLook('graphite')
const nodes = ['edge-1', 'edge-2', 'edge-3', 'edge-4', 'edge-5', 'edge-6']
const selected = ref('edge-2')
const offline = ref<string>()
const running = ref(false)
const tick = ref(0)

// Simulated incoming rates. The failed node's share moves to its peers.
const incoming = computed(() => nodes.map((_, i) =>
  54 + Math.round(21 * Math.sin(tick.value * 0.5 + i)),
))
const demand = computed(() => incoming.value.reduce((sum, rate) => sum + rate, 0))
// #region snapshot
const snapshot = computed(() => {
  const serving = nodes.filter(id => id !== offline.value)
  const lost = offline.value ? incoming.value[nodes.indexOf(offline.value)] : 0
  const extra = Math.floor(lost / serving.length)
  const remainder = lost % serving.length
  return nodes.map((id, i) => ({
    id,
    requests: id === offline.value ? 0
      : incoming.value[i] + extra + Number(serving.indexOf(id) < remainder),
  }))
})
// #endregion snapshot

let timer: number
onMounted(() => {
  running.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  timer = window.setInterval(() => {
    if (running.value && !document.hidden) tick.value++
  }, 1100)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <Vuetrex height="380px">
    <vx-camera fit="content" :direction="[0.45, 0.75, 1]" :duration="0" :padding="0.14" />
    <vx-lighting v-bind="look.lighting" shadow-quality="medium" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" :grid="false" :reflection="0.28" />
    <vx-composer v-bind="look.composer" quality="balanced" />
    <vx-group :gap="0.32">
      <Equipment v-for="node in snapshot" :key="node.id" :id="node.id"
        :selected="selected === node.id" :offline="offline === node.id"
        :load="node.requests / 100" @click="selected = node.id" />
    </vx-group>
  </Vuetrex>
  <div class="vx-controls">
    <label>Node
      <select v-model="selected">
        <option v-for="node in snapshot" :key="node.id" :value="node.id">
          {{ node.id }} · {{ node.id === offline ? 'offline' : node.requests + ' req/s' }}
        </option>
      </select>
    </label>
    <button @click="offline = offline ? undefined : selected">
      {{ offline ? 'Recover ' + offline : 'Fail ' + selected }}
    </button>
    <button @click="running = !running">{{ running ? 'Pause' : 'Resume' }}</button>
    <span>Total {{ demand }} req/s</span>
  </div>
</template>
