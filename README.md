# Vuetrex [![npm version](https://img.shields.io/npm/v/@vuetrex/vuetrex)](https://www.npmjs.com/package/@vuetrex/vuetrex)

Build reactive Three.js scenes with Vue components. Use `v-for` to turn application data into geometry and Vue event handlers to update the scene.

Vuetrex is in beta. The API may change before 1.0.

## Install

Use Node.js 24 or newer. In a Vue application, install Vuetrex and its three required peers. Keep any existing versions that satisfy these ranges.

```sh
pnpm add @vuetrex/vuetrex 'vue@^3.5.42' 'three@^0.186.0' 'gsap@^3.15.0'
# or
npm install @vuetrex/vuetrex 'vue@^3.5.42' 'three@^0.186.0' 'gsap@^3.15.0'
```

Vuetrex installs `troika-three-text` automatically. For TypeScript, add matching Three.js declarations with `pnpm add -D @types/three@^0.186.0`.

## Configure Vite

Add the scene element predicate to your existing Vue plugin in `vite.config.ts` so Vue passes `vx-*` tags to the Vuetrex renderer.

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { isVuetrexElement } from '@vuetrex/vuetrex/compiler'

export default defineConfig({
  plugins: [vue({
    template: { compilerOptions: { isCustomElement: isVuetrexElement } },
  })],
})
```

## Build a reactive scene

Paste this into `App.vue`. Click the gateway to toggle its status colour.

```vue
<script setup>
import { ref } from 'vue'
import { Vuetrex } from '@vuetrex/vuetrex'

const healthy = ref(true)
</script>

<template>
  <Vuetrex height="300px">
    <vx-box
      id="gateway"
      text="gateway"
      :size="1.2"
      :height="0.45"
      :material="{ color: healthy ? 0x168568 : 0xc34332 }"
      @click="healthy = !healthy"
    />
  </Vuetrex>
</template>
```

Continue with the [scene guide](docs/guide/index.md), [examples](docs/examples/index.md) or [API reference](docs/api/index.md).

## Develop locally

Use the pnpm version pinned in `package.json`. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [workshops](http://127.0.0.1:5173/) or [documentation](http://127.0.0.1:5174/docs/). Run `pnpm build` before `pnpm test:esm-project` to verify the packed library in a consumer project.
