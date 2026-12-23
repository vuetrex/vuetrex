---
title: Build your first scene
description: Install Vuetrex, configure Vue and use a slider to raise a ceramic tower in Three.js.
---

<script setup>
import { withBase } from 'vitepress'
</script>

# Build your first scene {#start-with-a-scene}

Move the slider. The top of the ceramic tower rises while its base stays on the floor.

<LiveExample name="BasicScene" title="One box · reactive height" />

<span id="the-problem-a-diagram-is-separate-from-the-app"></span>

The slider is HTML. The box is a Three.js mesh. One Vue ref keeps them in sync.

## Install the library

Start with a Vue 3 + Vite app and Node.js 24 or newer. For a new project, run
`pnpm create vite my-scene --template vue-ts` and `cd my-scene`.

Install Vuetrex and its three peers. Keep existing versions within these ranges.

```sh
pnpm add @vuetrex/vuetrex 'vue@^3.5.42' 'three@^0.186.0' 'gsap@^3.15.0'
pnpm add -D '@types/three@^0.186.0'
```

For npm, use `npm install` in place of `pnpm add`. The second command supplies Three.js types.
Vuetrex installs `troika-three-text` automatically.

::: info Using a checkout before release?
The examples target the [new package scope](/migration). If the matching version isn't on npm,
[install a local tarball](/migration#test-a-local-build) in place of the package name above.
:::

<span id="tell-vue-that-vx-tags-are-scene-elements"></span>

## Tell Vue which tags are scene elements

In `vite.config.ts`, set the predicate on the existing Vue plugin, then restart Vite.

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

Vue now passes `vx-box` to the scene renderer. A broad `startsWith('vx-')` test would also intercept
Vue components such as `vx-stylesheet` and hide typos. Use the [shared tag list](/guide/fixed-shape-extensions#shared-compiler-and-runtime-registration)
when you add custom shapes.

## Render one object

Replace `src/App.vue` with the component below or use **Show complete source** above.
Run `pnpm dev` and open the address Vite prints. If the starter CSS constrains the canvas, remove
the starter's `style.css` import from `src/main.ts`.

The examples use plain HTML controls. To match their appearance on this site, save
<a :href="withBase('/source/controls.css')" download>controls.css</a> in `src/` and add
`import './controls.css'` to `src/main.ts`. This optional stylesheet affects the controls only.

<<< ../examples/src/BasicScene.vue

The outer `<Vuetrex>` creates the canvas, camera and scene. Its `height` is a CSS dimension.
The inner `<vx-box>` takes a height in scene units. The floor is at Y = 0 and the box grows upward.
The studio settings supply a light and surfaces that catch it.

## Add an interaction

The smallest change is replacing a constant such as `:height="1.4"` with `:height="height"`.
In this excerpt the DOM control lives **outside** the scene.

```vue
<input v-model.number="height" type="range" min="0.5" max="3" step="0.1">
<Vuetrex height="360px">
  <vx-box :height="height" />
</Vuetrex>
```

Change the initial value in `ref(1.4)` and reload. Both the control and the mesh start at your new value.
Vue unwraps the ref in the template. Vuetrex updates the mesh and measures it again.

## Type-check scene elements

Importing `Vuetrex` from the package root supplies built-in scene tags to `vue-tsc`.
Enable `"vueCompilerOptions": { "strictTemplates": true }` at the top level of your application's
`tsconfig.app.json` and run `pnpm exec vue-tsc --noEmit -p tsconfig.app.json`.
Try `:heigth` for the box, check the error, then restore `:height`.
The Vite predicate handles compilation separately.

If nothing appears, check the [compiler setup](#tell-vue-which-tags-are-scene-elements),
give the wrapper a definite height, and check for WebGL support. When using SSR, mount the scene only on the client.
The type checker can't detect a tag mounted outside the scene.

## Add data and layout

[**Next → Build a block from one component**](/guide/buildings). Replace the single tower with
a keyed collection. Change one roof design and see six buildings update.

<span id="what-to-learn-next"></span>

## Connect objects and add live flow

For a data visualization, start with [the live operations floor](/guide/live-data).
Then [connect two nodes](/guide/connections-and-focus#choose-where-to-declare-a-relationship)
and [send particles along the route](/guide/particles).
