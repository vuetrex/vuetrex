<script setup>
import { previewUrl } from './preview.js'
import { withBase } from 'vitepress'
import { scenes } from './gallery.js'

function pageUrl(href) {
  const [path, anchor] = href.split('#')
  return withBase(path + (path.endsWith('/') ? '' : '.html') + (anchor ? '#' + anchor : ''))
}
</script>

<template>
  <div class="gallery">
    <a v-for="[name, label, href, topic] in scenes" :key="name" :href="pageUrl(href)">
      <img width="640" height="360" loading="lazy" alt="" :src="previewUrl(name)">
      <strong>{{ label }} ↗</strong>
      <span>{{ topic }}</span>
    </a>
  </div>
</template>

<style scoped>
.gallery { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%, 16rem),1fr)); gap: 2rem 1.25rem; }
.gallery a { display:grid; text-decoration:none; gap:.25rem; }
.gallery a:hover strong { text-decoration: underline; }
.gallery span { color: var(--vp-c-text-2); font-size: .88rem; }
.gallery img { width:100%; height:auto; aspect-ratio:16/9; object-fit:contain; background:var(--vp-c-bg-soft); border-radius:.5rem; margin-bottom:.35rem; }
</style>
