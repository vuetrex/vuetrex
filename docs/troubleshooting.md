---
title: Troubleshooting
description: Separate compiler errors, missing scene elements, bad bindings, lost identity and rendering problems.
---

# Troubleshooting

First run the [single-box example](/guide/#render-one-object) in the same app. If that works,
restore one binding at a time and watch the first failure. Keep the browser console open.

## Find the failing layer

| Symptom | Check first | Repair |
| --- | --- | --- |
| Package or compiler import fails | Installed package, exports and version | Follow [scope migration](/migration) and install the matching package and peers. Remove source aliases. |
| Vue cannot resolve a component | [Exact tag list](/api/elements) and Vite plugin | Check spelling and [compiler setup](/guide/#tell-vue-which-tags-are-scene-elements), then restart Vite. A prefix wildcard can silently intercept Vue components. |
| Valid tags fail type checking | App tsconfig and package root import | Ensure the app includes `.vue` files and imports `Vuetrex`. Built-in types come from the root. Custom tags require [their own types](/guide/roof#register-the-tag). |
| Canvas missing or empty | WebGL support, client mount, default slot and computed CSS height | Test `height="320px"` with one `vx-box`. For a percentage height, size the parent first. Provide a static preview if WebGL is unavailable. |
| Mesh refuses a child | The child's rendered parent | Put visual parts beside one another in a `vx-stack` or `vx-group`. Fixed shapes accept declarations such as ports. |
| Changing settings does nothing | [Root lifecycle](/api/vuetrex) | `settings` and `elements` are read at mount. Use `vx-lighting`, `vx-floor` or another supported live binding. |
| Camera keeps resetting | Content fitting, keys and explicit camera controllers | Use one camera authority. For a fixed pose bind a [root orbit](/api/stage#camera-orbit-timelines) and omit `vx-camera`. Keep the root key stable. |
| Selection follows the wrong record | Array indices, duplicate IDs and caption text | Preserve the data key and the semantic ID through sorting. Use the hit's semantic ID for instances. |
| Link disappears | Endpoint IDs, direct ownership, port names and scope | Compare `inspectConnectors` with [runtime diagnostics](/api/stage#connections). Inspect unresolved reasons after layout. |
| Slider moves but graph stays still | Parameter key and source returned by the operator | Compare `inspectGeometry` bounds. Check token spelling and fallback. Use the returned graph. |
| Visuals slow down | Shadow maps, mirror pass, effects and resolution | Compare frame times with one effect removed at a time. Read [composer diagnostics](/api/composer#diagnostics-and-boundaries). |
| Animations multiply on navigation | Caller-owned timers, observers and frame listeners | Call the disposer returned by `stage.onEachFrame` and stop application work during unmount. |

## Repair a bad height and floor

Suppose the box stays short and the log mentions a floor fade. These can be independent errors.
A misspelled `:heigth` on a spatial node can escape runtime validation. Enable
[strict template checks](/guide/#type-check-scene-elements) and change it to `:height`.
A floor with `fade-start="10"` and `fade-end="5"` violates `0 ≤ start < end`.
Correct both bindings and verify the box rises and the floor fades toward the background.

```vue
<script setup lang="ts">
import { Vuetrex, type VxSceneError } from '@vuetrex/vuetrex'

function report(error: VxSceneError) {
  console.error(error.phase, error.tag, error.nodeId, error.property, error.correction)
}
</script>

<template>
  <Vuetrex height="320px" @scene-error="report">
    <vx-floor :fade-start="10" :fade-end="20" />
    <vx-box id="tower" :height="2" />
  </Vuetrex>
</template>
```

The development panel can retain the latest message after recovery. Dismissing it only hides
the message. Fix invalid constructor or tag registration and remount the element. See
[scene errors](/guide/scene-errors) for reporting phases and recovery limits.

### TypeScript reports TS2559 on a root event

In the current declarations, a root whose only binding is `@scene-error` or
`@composer-status` can produce a “no properties in common” error from `vue-tsc`.
Keep the event in kebab-case, include a real root prop such as the CSS height above
and type the handler parameter explicitly. The corresponding event types are
`VxSceneError` and `ComposerDiagnostics`. Keep strict template checks enabled.
