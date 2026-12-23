# Vuetrex [![npm version](https://img.shields.io/npm/v/@vuetrex/vuetrex)](https://www.npmjs.com/package/@vuetrex/vuetrex)

**Six buildings. One Vue ref.** [Try the skyline](https://vuetrex.dev/docs/) or [open its source](docs/examples/src/CityBlockScene.vue).

Vuetrex turns Vue templates into interactive Three.js scenes. Compose a block from buildings,
light it with a studio environment, then use geometry and particle graphs for repeated detail and motion.

[First scene](docs/guide/index.md) · [Examples](docs/examples/index.md) · [API](docs/api/index.md) · [For coding agents](docs/agents.md)

Vuetrex is in beta. If the matching build isn't on npm yet, [install a local tarball](docs/migration.md#test-a-local-build).
For changes from the previous scope, see [migration notes](docs/migration.md).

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

Replace `src/App.vue` with this small scene. Move the slider to change the height of a ceramic tower.

```vue
<script setup>
import { ref } from 'vue'
import { Vuetrex, finishes, studioLook } from '@vuetrex/vuetrex'

const height = ref(1.4)
const look = studioLook('porcelain')
const glaze = finishes.glazedCeramic({ color: '#397487' })
</script>

<template>
  <label>Height <input v-model.number="height" type="range" min="0.4" max="2.2" step="0.1"></label>
  <Vuetrex height="360px">
    <vx-lighting v-bind="look.lighting" />
    <vx-environment v-bind="look.environment" />
    <vx-floor v-bind="look.floor" />
    <vx-box :size="1.6" :height="height" :bevel="0.09" :material="glaze" />
  </Vuetrex>
</template>
```

The input lives in the DOM, outside the scene. The scene measures the box in world units.
[Add a roof and repeat the building](docs/guide/buildings.md) or [connect a set of services](docs/guide/connections-and-focus.md).

## Develop locally

Use the pnpm version pinned in `package.json`. From the repository root, run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [workshops](http://127.0.0.1:5173/) or [documentation](http://127.0.0.1:5174/docs/). Run `pnpm build` before `pnpm test:esm-project` to verify the packed library in a consumer project.
