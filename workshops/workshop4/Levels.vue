<template>
  <canvas ref="plot" width="512" height="120" aria-label="Histogram of display luma from black to white" />
  <div><span>Black {{ black }}%</span><span>White {{ white }}%</span></div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import type { VxStage } from '@/lib-components'

const props = defineProps<{ stage: VxStage; preview: HTMLElement }>()
const plot = ref<HTMLCanvasElement>()
const black = ref('0.0')
const white = ref('0.0')
let stop: (() => void) | undefined
onMounted(() => {
  const source = props.preview.querySelector('canvas')
  const chart = plot.value?.getContext('2d')
  const sample = document.createElement('canvas')
  sample.width = 256
  sample.height = 160
  const ctx = sample.getContext('2d', { willReadFrequently: true })
  if (!source || !chart || !ctx) return
  const bins = new Uint32Array(256)
  let last = -Infinity
  stop = props.stage.onEachFrame(time => {
    if (time - last < 500) return
    last = time
    // The stage draws after animation callbacks. Sample the completed frame
    // before the browser presents and clears the WebGL drawing buffer.
    queueMicrotask(() => {
      if (!plot.value || !source.width || !source.height) return
      ctx.drawImage(source, 0, 0, sample.width, sample.height)
      const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data
      bins.fill(0)
      for (let i = 0; i < pixels.length; i += 4) {
        bins[Math.round(0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2])]++
      }
      const percent = (bin: number) => (100 * bins[bin] / (pixels.length / 4)).toFixed(1)
      black.value = percent(0)
      white.value = percent(255)
      const height = 116 / Math.log1p(Math.max(...bins))
      chart.clearRect(0, 0, 512, 120)
      chart.fillStyle = '#ccd2da'
      bins.forEach((count, i) => chart.fillRect(i * 2, 120, 2, -Math.log1p(count) * height))
    })
  })
})
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
canvas { width: 100%; background: #121417; border-bottom: 2px solid; border-image: linear-gradient(to right, black, white) 1; }
div { display: flex; justify-content: space-between; font: 11px ui-monospace, monospace; color: #bfc4ca; }
</style>
