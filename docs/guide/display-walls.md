---
title: Display walls
description: Put live Canvas 2D, SVG, or existing image content onto flat and curved display surfaces.
---

# Display walls

Try the [café](/guide/connections-and-focus#publish-ports-from-a-reusable-component).
The sign above the awning is a flat display wall. Open `Cafe3D.vue` in the source view and change
the string passed to `context.fillText` to give the café a different name.

## The problem: geometry alone does not show detailed metrics

A 3D topology is useful for structure and movement. Dense text, charts, legends, and trends are often clearer on a 2D
surface. A display wall combines both: it is a Vuetrex scene node whose screen is backed by a canvas texture.

## Add a display wall

Mount this component inside `<Vuetrex>` with `:request-rate="150"` and `:error-rate="0.02"`.
Replace the two numbers with live metrics when the display is in place.

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { VxDisplaySurface } from '@vuetrex/vuetrex'

const props = defineProps<{
  requestRate: number
  errorRate: number
}>()

const surface = computed<VxDisplaySurface>(() => ({
  background: '#232323',
  paint({ context, width, height }) {
    context.fillStyle = '#ffffff'
    context.font = '700 48px sans-serif'
    context.fillText('LIVE TRAFFIC', 64, 82)

    context.fillStyle = '#4c7fb2'
    context.font = '600 88px sans-serif'
    context.fillText(`${props.requestRate}/s`, 64, 190)

    context.fillStyle = props.errorRate > 0.05 ? '#a4322a' : '#2f7a3a'
    context.fillRect(64, height - 100, width * props.errorRate, 24)
  },
}))
</script>

<template>
  <vx-display-wall
    name="operations-display" id="operations-display"
    shape="curved"
    :radius="7.2"
    :arc="110"
    :height="4.8"
    :thickness="0.14"
    :segments="128"
    :surface="surface"
  />
</template>
```

The display surface repaints reactively. Structural props such as shape, size, and segment count rebuild geometry;
surface changes repaint existing textures.

## Choose flat or curved geometry

`shape="flat"` uses `width`, `height`, and `thickness`. `shape="curved"` uses `radius`, `arc` in degrees, `height`, and
`thickness`. Curved displays default to 128 radial segments for a smooth profile, and their radial ends are closed by
solid frame caps.

```vue
<vx-display-wall
  shape="flat"
  :width="8"
  :height="4"
  :thickness="0.16"
  :surface="surface"
/>
```

Each surface accepts one or more of:

| Field | Purpose |
|---|---|
| `background` | CSS color painted before content |
| `paint` | Draw with the Canvas 2D API |
| `svg` | Rasterize inline SVG over the canvas |
| `canvas` | Draw an existing canvas or image source |

## Place the wall like other content

Wrap the display in a placed group when a recipe or scene component owns its transform:

```ts
import { markRaw } from 'vue'
import { Quaternion, Vector3 } from 'three'

const wallPlacement = markRaw({
  position: new Vector3(0, 2.2, -5.8),
  orientation: new Quaternion(),
  scale: new Vector3(1, 1, 1),
})
```

```vue
<vx-group :placement="wallPlacement">
  <OperationsDisplay :metrics="metrics" />
</vx-group>
```

The wall then participates in camera bounds as one scene subtree.

## Keep the wall a representation component

The parent scene should decide where a wall belongs and which metrics it receives. The wall component should own
typography, chart drawing, and surface arrangement. This is the same separation used for services and deployments:
spatial policy outside, visual language inside.

Do not render untrusted SVG strings without sanitizing them first.
