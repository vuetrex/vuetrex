---
title: Design a Three.js roof
description: Draw a gable in Three.js, register it as a custom shape, and update its height and finish from Vue.
---

# Design a Three.js roof

One hall has a flat roof. The other has an off-centre ridge. Raise the ridge, then click the
pitched roof to switch between clay and patinated metal.

<LiveExample name="RoofScene" title="An extruded roof · Three.js inside a Vue layout" />

## Use a shape in a stack

The only new element is `vx-roof`. The existing `vx-stack` still puts it on top of the walls.
Here is the essential binding inside the stack.

```vue
<vx-roof :size="1.96" :depth="2.85" :height="rise"
  :material="useClay ? clay : patina" @click="useClay = !useClay" />
```

The slider updates `rise`, which changes the geometry. A click changes only the material.
You can keep using standard layout, events and camera fitting because the roof extends
[MeshNode](/guide/fixed-shape-extensions#supported-subclass-contract).

## Register the tag

Start with [the first scene](/guide/). Copy the example's three files into `src/`, using
`RoofScene.vue` as your new `App.vue`. Keep `Roof.ts` and `elements.config.ts` beside it.
The small configuration file holds the tag name.

<<< ../examples/src/elements.config.ts

Replace the predicate in the app's `vite.config.ts`, then restart Vite.

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { sceneElements } from './src/elements.config.js'

export default defineConfig({
  plugins: [vue({
    template: { compilerOptions: { isCustomElement: sceneElements.isCustomElement } },
  })],
})
```

The predicate includes the built-in tags. At runtime, `Roof.ts` binds the new tag to a class
with `defineElements`, and the root receives the result via `:elements="elements"`.
The `GlobalComponents` declaration tells `vue-tsc` which props and events the custom tag accepts.
These three steps serve different tools. Missing one can leave a valid-looking tag without a renderer.

## Draw the ridge

The roof's profile is a two-dimensional Three.js `Shape`. Extrude it along Z, centre it,
then scale the finished geometry to the declared footprint **including the bevel**.

<<< ../examples/src/Roof.ts

Change the ridge's X coordinate from `0.35` to `0.5` to make the two slopes symmetrical.
Keep the geometry centred. The base class already raises it by half its height.

Return a fresh geometry with `this.material`. The node disposes the previous geometry on
replacement and releases its material on unmount. See [resource ownership](/guide/fixed-shape-extensions#resource-ownership)
before adding textures.

[**Next → Put the street in motion**](/examples/city-block).
