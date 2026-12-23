---
title: Stage API
description: Configure scene rendering, camera framing, animation, and low-level access.
---

# Stage API

## Obtain the stage

`<Vuetrex>` emits `ready` once when the stage is mounted. The inner scene tree mounts
on the next Vue tick. Store the stage for later interactions. Measuring bounds inside
`onReady` is too early.

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { Vuetrex, type VxStage } from '@vuetrex/vuetrex'

const stage = shallowRef<VxStage>()
</script>

<template>
  <Vuetrex height="320px" @ready="stage = $event">
    <vx-box id="orders" />
  </Vuetrex>
  <button type="button" @click="stage?.sendCameraTo('orders')">Focus orders</button>
</template>
```

## Methods

The method excerpts below assume a mounted `stage: VxStage` (the unwrapped value of the ref above).

### `fitToContent(options?)`

Measures all authored scene roots in world space and frames them in the perspective camera.

```ts
stage.fitToContent({ padding: 1, duration: 0.35 })
```

```ts
interface VxFitOptions {
  padding?: number   // world units; default 0.75
  duration?: number  // seconds; default 0.6
}
```

Returns `false` when no measurable authored content exists. The options remain active for later automatic refits.

### `sendCameraTo(id)`

Frames a node's measured world bounds by semantic ID. Use `scene` to return to the complete fitted overview.

```ts
stage.sendCameraTo('orders')
stage.sendCameraTo('scene')
```

In most Vue components, bind the `<Vuetrex camera>` prop instead of calling this directly.

### `animateTo(id, props, options?)`

Animates the transform of a node addressed by semantic ID without exposing its Three.js object.

```ts
stage.animateTo('orders', { positionY: 0.4, scale: 1.08 }, {
  duration: 0.35,
  ease: 'power2.out',
})

stage.animateTo('monitor', {
  positionX: -0.35,
  positionY: 0.66,
  positionZ: 1.11,
  rotationAxis: 'x',
  rotationAngle: 0,
  pivot: [0, -0.42, 0.34],
}, { duration: 0.75, ease: 'power2.inOut' })
```

Translation targets are `positionX`, `positionY`, and `positionZ`. Scale targets are `scale`, `scaleX`, `scaleY`, and
`scaleZ`; per-axis values override the uniform `scale`. Rotation can be an absolute `quaternion` (a Three.js
quaternion, `[x, y, z, w]`, or an equivalent object), or an absolute local-axis orientation using `rotationAxis` and
`rotationAngle`. An axis can be `'x'`, `'y'`, `'z'`, or a vector. `quaternion` takes precedence when both forms are
present.

`pivot` is a point in the animated object's local coordinates. During rotation or scaling, Vuetrex compensates the
object's position so that point remains fixed in parent space. If translation is included in the same call, the pivot
moves by that translation while remaining the hinge for rotation and scale. This makes a panel rotate around an edge
without requiring an extra placement group.

Options are `duration`, `ease`, `delay`, and `onComplete`. `animateTo()` still performs an imperative realized-object
animation; a reactive placement update can overwrite it. Use one source of transform state when placement is changing
at the same time.

### `onEachFrame(callback)`

Registers a callback with the stage animation loop:

```ts
const stop = stage.onEachFrame((time, tick) => {
  // Reserve for integration work that cannot be expressed reactively.
})

stop()
```

The returned function unregisters the callback. Prefer reactive props for normal scene updates. A per-frame callback
couples application code to render frequency.

### `getScene()`

Returns the underlying `THREE.Scene`. This is an escape hatch for integrations that Vuetrex cannot represent.

Objects added directly are outside the logical Vuetrex tree. Vuetrex will not automatically measure, remove, connect,
or dispatch logical events through them.

### `setDiagnostics(mode)`

Enable a non-authored overlay for inspecting scene composition:

```ts
stage.setDiagnostics(true)

stage.setDiagnostics({
  groupBounds: true,
  footprints: true,
  connectionPorts: true,
  nodeIds: true,
})

stage.setDiagnostics(false)
```

Group bounds are green, measured layout footprints are cyan, current default connection ports are orange, and semantic
node IDs are labeled above content. Diagnostic objects are excluded from camera fitting, pointer events, and the
logical node tree. The same value can be supplied initially as `settings.diagnostics`.

### Connections

After layout, use `stage.connectorDiagnostics()` to check which authored links actually resolved.
The owner list groups failing keys and reasons by scope. Use the same scope and key to find a
single record. These excerpts assume a mounted network with scope `jobs` and edge key `read`.

```ts
const report = stage.connectorDiagnostics()
for (const owner of report.owners) {
  for (const failure of owner.unresolved) {
    console.warn(owner.scope, failure.key, failure.reasons)
  }
}
const link = stage.connections.get({ scope: 'jobs', key: 'read' })
const links = stage.connections.list({ scope: 'jobs' })
const ports = stage.connections.portsOf('db')
```

Read snapshots again after updates. Compare `routeBuildCount` and `decorationUpdateCount`
when profiling a style edit. See [the connector graph](/api/#connector-graph) for endpoint rules.

### `setComposer(options?)`

Applies a programmatic composer override above declarations and stylesheets. Returns a promise that settles after
the backend has loaded and configuration has been applied; inspect diagnostics for reported fallbacks or failures.

```ts
await stage.setComposer({ preset: 'studio', bloom: { strength: 0.2 } })
await stage.setComposer(undefined) // reveal any declaration or stylesheet settings
```

Removing this override returns to direct rendering only when no other composer input remains. See the supported
[composer API](/api/composer) for options, precedence, and custom-pass ownership.

### `composerDiagnostics()`

Returns an immutable snapshot of the requested and effective composer options, active pass keys, target size,
estimated owned target bytes, supported features, fallbacks, allocation/update counters, and the last pipeline error.
Use the root `composer-status` event for reactive status; it is deduplicated and never fires per frame.

```ts
const status = stage.composerDiagnostics()
console.log(status.effective, status.fallbackReasons)
```

## Camera orbit timelines

The root `camera` prop accepts a named node, `"scene"` for automatic fitting, or `{ orbit }` for an explicit pose.
To glide between buildings, bind a computed orbit to the selected building.

```vue
<Vuetrex :camera="{ orbit, duration: 1.2, ease: 'power2.inOut' }">
  <!-- scene content -->
</Vuetrex>
```

The first orbit applies immediately. Later orbit changes move the target, radius and height together
and take the shortest turn in azimuth. A new selection continues from the current pose.
Duration is in seconds and defaults to zero. The default GSAP ease is `power2.inOut`.
Reduced motion makes changes immediate. For deliberate full rotations use a timeline.

An explicit pose is applied before `ready` and remains in control when scene bounds or the viewport change.

```vue
<script setup lang="ts">
import { Vuetrex, type VxStage, type VxCameraOrbit } from '@vuetrex/vuetrex'

const orbit = {
  target: [0, 0, 0],
  height: 9,
  radius: 24,
  azimuth: -30,
} satisfies VxCameraOrbit

function startCameraOrbit(stage: VxStage) {
  stage.camera.timeline({ repeat: -1, yoyo: true })
    .to({ azimuth: 30 }, { duration: 60, ease: 'none' })
}
</script>

<template>
  <Vuetrex :camera="{ orbit }" @ready="startCameraOrbit">
    <vx-box />
  </Vuetrex>
</template>
```

`height` is absolute world Y; `radius` is horizontal distance from `target`. Azimuth is in degrees: zero is +Z,
and positive angles turn toward +X. With `ease: 'none'`, this example moves one degree per second.

`stage.camera.orbit(orbit)` applies another pose immediately. `.timeline({ repeat, yoyo, paused, defaults })`
creates a stage-owned GSAP timeline. Its fluent methods are `.to(values, options, position?)`, `.set(values, position?)`,
`.addLabel(name, position?)`, `.pause()`, `.resume()`, and `.seek(secondsOrLabel)`. `.kill()` ends the timeline.
Animate `azimuth`, `height`, and `radius`; set the target with `.orbit()`. Timeline positions and easing use GSAP semantics.

Timelines follow the stage clock, so `stopped` pauses their progress without a catch-up jump. Starting another camera
timeline or changing the root `camera` prop replaces the old animation. User camera interaction pauses it; explicitly
resuming continues the authored trajectory. Unmount disposes it automatically. `sendCameraTo('scene')` or
`fitToContent()` stops the animation and restores automatic framing. A `<vx-camera>` declaration also explicitly
requests fitting; do not combine it with an orbit you want to keep in control.

The underlying Three.js perspective camera is available on the concrete `VuetrexStage` as `renderCamera`.

## Ambient camera motion

Choose **one** declaration for stage-owned movement. These three lines are alternatives.

```vue
<vx-camera fit="content" motion="sway" />
<vx-camera fit="content" motion="figure-eight" />
<vx-camera fit="content" motion="orbit" />
```

Without a motion binding the camera remains still. `sway` traces a 10-degree side-to-side arc over 22 seconds. `figure-eight`
combines a six-degree horizontal arc with small height and distance offsets over 26 seconds. `orbit` completes one
continuous revolution every 72 seconds. Configure the shared controls with an object:

```vue
<vx-camera
  fit="content"
  :motion="{ preset: 'sway', amount: 12, duration: 24, resumeAfter: 2.5, fadeDuration: 1.5 }"
/>
```

Pointer orbit and wheel input immediately remove the ambient offset. Vuetrex follows the user's new pose while input
is active, waits `resumeAfter` idle seconds, then fades the preset back in around that pose. Content refitting and
named focus transitions use the same rebase behavior. Ambient motion follows the stage clock, stops on unmount, and
remains disabled when the system requests reduced motion. Do not combine a camera declaration with an explicit root
orbit or a custom camera timeline; those are alternative camera authorities.

## Settings

Pass settings through the `<Vuetrex :settings>` prop. See the [complete root reference](/api/vuetrex#settings)
for every setting, its default, and nested fog and diagnostic options. Settings are read at mount.

```ts
import type { VxSettings } from '@vuetrex/vuetrex'

const settings: VxSettings = {
  backgroundColor: 0x808080,
  color: 0x555555,
  highlightColor: 0x4c7fb2,
  captionColor: 0xffffff,
  connectorColor: 0xa0ffff,
  floorGrid: true,
  floorMirror: true,
  floorCaptions: true,
  shadows: true,
}
```

Use [`<vx-lighting>`](/api/#scene-declarations) for reactive light direction, colours, intensities, and shadow settings.

Use [`<vx-display-wall>`](/guide/display-walls) for background walls, live charts, and text.
Configure particle color, size, blending, and density on a `ParticleSource` inside connector `.flow()`.

The stage floor is world `Y = 0`; base-anchored objects extend upward from that plane. With `floorMirror` enabled, the
reflection, floor tint, grid, captions, lighting, and shadows are composed by one material on one surface at `Y = 0`.
There is no second, nearly coplanar floor layer, so camera rotation cannot make the two layers compete for depth.
When both floor fade settings are present, the floor remains unchanged inside `floorFadeStart`, blends toward the
background, and disappears at `floorFadeEnd`. Scene objects stay crisp because the fade applies only to the floor material.
See [Layout in 3D](/guide/layouts#start-at-the-ground-plane) for the coordinate convention.

## Lifecycle controls

The `<Vuetrex :stopped>` prop pauses and resumes the stage animation loop reactively.

```vue
<Vuetrex :stopped="paused">
  <!-- scene -->
</Vuetrex>
```

Unmounting `<Vuetrex>` destroys its logical root, event bindings, and scene resources owned by Vuetrex.
