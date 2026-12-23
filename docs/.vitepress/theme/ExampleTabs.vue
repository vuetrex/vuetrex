<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'

const props = defineProps({
  title: { type: String, default: 'Live example' },
  source: { type: String, default: '' },
  files: { type: Object, default: () => ({}) },
  hero: Boolean,
})

const examples = computed(() => props.source && !Object.keys(props.files).length
  ? { 'App.vue': props.source } : props.files)
const selected = ref('')
const filename = computed(() => selected.value in examples.value ? selected.value : Object.keys(examples.value)[0])
const sourceId = useId()
const expanded = ref(false)
const viewer = ref()
const code = ref()
const feedback = ref('')
let resetFeedback

function choose(name) {
  selected.value = name
  feedback.value = ''
  code.value?.scrollTo(0, 0)
}

async function copy() {
  const name = filename.value
  try {
    await navigator.clipboard.writeText(examples.value[name])
    if (!code.value || name !== filename.value) return
    feedback.value = 'Copied'
  } catch {
    if (!code.value || name !== filename.value) return
    const range = document.createRange()
    range.selectNodeContents(code.value)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
    feedback.value = 'Selected. Copy with ⌘C or Ctrl+C.'
  }
  clearTimeout(resetFeedback)
  resetFeedback = setTimeout(() => { feedback.value = '' }, 3000)
}

const canExpand = ref(false)
const fullscreen = ref(false)
function syncFullscreen() { fullscreen.value = document.fullscreenElement === viewer.value }

async function toggleFullscreen() {
  try {
    if (fullscreen.value) await document.exitFullscreen()
    else await viewer.value.requestFullscreen()
  } catch {
    canExpand.value = false
  }
}

onMounted(() => {
  canExpand.value = !!document.fullscreenEnabled
  document.addEventListener('fullscreenchange', syncFullscreen)
})
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncFullscreen)
  clearTimeout(resetFeedback)
})
</script>

<template>
  <section class="vx-example-tabs" :class="{ hero }" :aria-label="title">
    <div class="vx-example-tabs__result" ref="viewer">
      <slot />
      <button v-if="canExpand" type="button" class="vx-expand" @click="toggleFullscreen"
        :aria-label="fullscreen ? 'Exit fullscreen' : 'View scene fullscreen'"
        :title="fullscreen ? 'Exit fullscreen' : 'View scene fullscreen'">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"
          fill="none" stroke-width="1.8" stroke-linecap="round">
          <path v-if="fullscreen" d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
          <path v-else d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
        </svg>
      </button>
    </div>
    <div class="vx-example-tabs__bar">
      <span v-if="!hero">{{ title }}</span>
      <button type="button" :disabled="!filename" :aria-expanded="expanded" :aria-controls="sourceId" @click="expanded = !expanded">
        <span class="vx-brackets" aria-hidden="true">&lt;/&gt;</span>
        {{ expanded ? 'Hide source' : 'Show complete source' }}
      </button>
    </div>
    <div v-show="expanded" :id="sourceId" class="vx-example-tabs__source">
      <div v-if="filename" class="vx-files">
        <button v-for="(_, name) of examples" :key="name" type="button"
          :aria-pressed="name === filename" @click="choose(name)">{{ name }}</button>
        <span role="status">{{ feedback }}</span>
        <button type="button" @click="copy">Copy file</button>
      </div>
      <pre v-if="expanded && filename" ref="code" tabindex="0" :aria-label="filename"><code>{{ examples[filename] }}</code></pre>
    </div>
  </section>
</template>

<style scoped>
.vx-example-tabs {
  margin: 1.35rem 0 2rem;
  background: var(--vp-c-bg-elv);
  border: 1px solid var(--vp-c-divider);
  border-radius: .5rem;
  overflow: clip;
}
.vx-example-tabs.hero { margin: 0; }
.vx-example-tabs__result {
  position: relative;
  min-height: 16rem;
  background: var(--vp-c-bg-soft);
}
.vx-example-tabs__result:fullscreen {
  display: flex;
  flex-direction: column;
  overflow: auto;
}
.vx-example-tabs__result:fullscreen :deep(.custom-renderer-wrapper) {
  flex: 1;
  height: calc(100dvh - 9rem) !important;
  min-height: 16rem;
}
.vx-example-tabs__result:fullscreen :deep(.city-view) { height: calc(100dvh - 9rem); }
.vx-expand {
  position: absolute;
  inset: .75rem .75rem auto auto;
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-1);
  border-radius: 50%;
}
.vx-expand:hover { color: var(--vp-c-brand-1); }
.vx-example-tabs__bar, .vx-files {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 .875rem;
  padding: .15rem 1rem;
  border-top: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
  font-size: .8125rem;
  line-height: 1.45;
}
.vx-example-tabs__bar > span { padding: .5rem 0; }
.vx-example-tabs__bar button, .vx-files button {
  min-height: 2.625rem;
  font-weight: 575;
  color: var(--vp-c-brand-1);
}
.vx-example-tabs__bar button, .vx-files span { margin-left: auto; }
.hero .vx-example-tabs__bar button { margin-left: 0; }
.vx-example-tabs__bar button:hover, .vx-files button:hover { text-decoration: underline; }
.vx-brackets { margin-right: .35rem; font-family: var(--vp-font-family-mono); }
.vx-files button[aria-pressed] {
  border-bottom: 2px solid transparent;
  color: var(--vp-c-text-2);
  font: .8125rem var(--vp-font-family-mono);
  overflow-wrap: anywhere;
}
.vx-files button[aria-pressed=true] {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-text-1);
}
.vx-example-tabs__source pre {
  margin: 0;
  padding: 1.125rem;
  max-height: min(62vh, 36rem);
  overflow: auto;
  background: var(--vp-code-block-bg);
  color: var(--vp-c-text-1);
  font: .8125rem/1.7 var(--vp-font-family-mono);
  tab-size: 2;
  outline-offset: -3px;
}
.vx-example-tabs__source code { font: inherit; }
@media (max-width: 40rem) {
  .vx-example-tabs__bar > span { display: none; }
  .vx-example-tabs__bar button { margin-left: 0; }
}
</style>
