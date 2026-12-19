<script setup lang="ts">
defineProps<{ id: string }>()
</script>

<template>
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round">
    <g v-if="id === 'ribbon'" transform="translate(24 24) scale(1 .76) rotate(-25)">
      <ellipse v-for="n in 18" :key="n" cx="12" cy="0" rx="8" ry="5" :transform="'rotate(' + n*20 + ')'" />
    </g>
    <g v-else-if="id === 'placements'">
      <path d="m5 18 19-10 19 10-19 10z M5 24l19 10 19-10M5 30l19 10 19-10"/>
      <path d="m15 13 19 10m-20 0 19-10"/>
    </g>
    <g v-else-if="id === 'ports'">
      <rect x="4" y="16" width="10" height="16" rx="1"/>
      <g v-for="n in 3" :key="n">
        <path :d="'M14 24 C26 24 22 ' + (n*14-4) + ' 34 ' + (n*14-4)"/>
        <rect x="34" :y="n*14-8" width="9" height="8" rx="1"/>
      </g>
    </g>
    <g v-else-if="id === 'instances'">
      <g v-for="i in 4" :key="i">
        <path v-for="j in 4" :key="j" :transform="'translate(' + (24+(i-j)*5.5) + ' ' + ((i+j)*3+2) + ')'"
          d="m0 0 4 2-4 2-4-2z M-4 2v7l4 2 4-2V2M0 4v7" fill="var(--paper)"/>
      </g>
    </g>
    <g v-else-if="id === 'flow'" transform="translate(24 24)">
      <ellipse v-for="n in 3" :key="n" rx="20" ry="8" :transform="'rotate(' + n*60 + ')'" />
      <circle r="2.5" cx="20" fill="currentColor"/>
    </g>
    <g v-else>
      <path d="M24 4 42 14V34L24 44 6 34V14z M6 14l18 10 18-10M24 24v20"/>
      <path d="m24 11 6 3-6 3-6-3zm-12 13 6 3v7l-6-3zm18 3 6-3v7l-6 3z" fill="currentColor"/>
    </g>
  </svg>
</template>
