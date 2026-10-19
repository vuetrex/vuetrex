---
title: Composer and image effects
description: Add supported bloom, ambient occlusion, grading, and vignette effects to a Vuetrex scene.
outline: deep
---

# Composer and image effects

The composer controls the final rendered image. It supports bloom, ambient occlusion, grading, vignette, antialiasing,
and protection for world annotations. These features are available now. For exact options and defaults, see the
[composer reference](/api/composer).

Lighting and materials still determine how objects look. Bloom adds a halo around a luminous surface; it does not
cast light onto nearby objects. Composer presets do not change your floor, camera, materials, or semantic colors.

## Start with a preset

Add one `vx-composer` declaration inside your scene. Its props are reactive, so a normal Vue binding can adjust an
effect without rebuilding your scene nodes.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Vuetrex } from '@exceeder/vuetrex'

const bloomStrength = ref(0.3)
</script>

<template>
  <label>
    Bloom strength
    <input v-model.number="bloomStrength" type="range" min="0" max="1" step="0.05" />
  </label>
  <Vuetrex height="420px">
    <vx-composer
      preset="luminous"
      :bloom="{ strength: bloomStrength }"
    />
    <vx-row :gap="0.5">
      <vx-box
        id="active"
        text="active"
        :material="{ color: 0x2a5cb2, emissive: 0x4c7fb2, emissiveIntensity: 2 }"
        :effects="{ bloom: 'include', bloomGain: 0.6 }"
      />
      <vx-box id="idle" text="idle" :material="{ color: 0x333333 }" />
    </vx-row>
  </Vuetrex>
</template>
```

| Preset | Starting treatment |
| --- | --- |
| `technical` | Effects off; use for dense operational diagrams |
| `studio` | Subtle ambient occlusion for contact and depth |
| `luminous` | Selected bloom for explicitly included emitters |
| `editorial` | Slight contrast/desaturation and a restrained vignette |

All presets start at balanced quality and exposure `1`. Override individual controls as needed. For example,
`preset="studio" :bloom="{ strength: 0.2 }"` combines studio contact shading with selected bloom.

## Choose which objects glow

Selected bloom is the default when you enable bloom. Include the emitting object explicitly with
`:effects="{ bloom: 'include' }"`. In this mode, `auto` contributes no emission. Use `exclude` for objects that should
never generate a halo. Group policies inherit, and the nearest explicit descendant policy wins.

Keep these controls separate:

- Material `emissiveIntensity` sets the visible source brightness.
- `effects.bloomGain` weights that source's halo without changing its visible core.
- Composer bloom `strength` and `radius` control the shared halo treatment.

For a database, include only its thin emitting bands; leave the opaque body excluded. For connectors, put `effects`
in their [named appearance](/guide/connections-and-focus#put-shared-presentation-in-the-template). A display wall has
separate `screen-style.effects`, `brightness`, and optional `bloomMask` controls so its screen and frame can differ;
see [screen emission](/api/composer#screen-emission).

Luminance bloom is opt-in: `:bloom="{ mode: 'luminance', threshold: 1 }"`. It can include bright floors and reflected
highlights. Selected bloom does not infer emitter membership from the floor's reflection texture.

## Keep labels and state readable

Use `:protect-annotations="true"` to redraw supported world annotations after image effects with world-depth
occlusion. DOM overlays remain outside the composer. Text baked into a display texture cannot be protected separately;
keep that screen's bloom off or mask out its text.

Always keep meaningful labels or shape cues for state. A glow should reinforce an alert, not be its only indication.

## Share settings across scenes

Composer options can live alongside materials in a stylesheet:

```ts
import { defineVxStyleSheet } from '@exceeder/vuetrex'

const styles = defineVxStyleSheet({
  common: { composer: { preset: 'technical' } },
  dark: { composer: { bloom: { mode: 'selected', strength: 0.3 } } },
})
```

Pass the sheet as `<Vuetrex :sheets="[styles]" scheme="dark">`. A `vx-composer` declaration overrides sheet values;
removing it reveals the current sheet settings. A programmatic `stage.setComposer()` override has the highest priority.
Nested effect fields merge; `false` disables an effect. See [merging and removal](/api/composer#merging-and-removal).

## Choose a rendering budget

Start with `quality="balanced"`. Low quality disables ambient occlusion; high quality increases effect resolution and
can use offscreen MSAA with `antialias="auto"`. `antialias="off"` disables both composer FXAA and MSAA. Pixel ratio is
also bounded by `max-pixel-ratio` and the selected quality tier.

`reduced-effects="system"` follows the user's reduced-motion preference and disables bloom and vignette. Use a bound
boolean to force or disable that policy. Geometry, labels, and data updates remain visible.

`enabled="false"` bypasses optional effects but retains output processing and antialiasing. To return to direct
rendering and release composer resources, remove all composer inputs, including stylesheet and programmatic inputs.

## Inspect the effective settings

```vue
<Vuetrex @composer-status="status => console.log(status.effective, status.fallbackReasons)">
  <vx-composer preset="studio" />
  <!-- scene content -->
</Vuetrex>
```

The status distinguishes requested settings from the effective pipeline. You can also read
[`stage.composerDiagnostics()`](/api/stage#composerdiagnostics). Parameter changes retain compatible passes;
changing pass topology replaces owned resources, and teardown disposes them.

For immutable fluent authoring and custom effects, continue with the [composer API](/api/composer#fluent-authoring).
Future ideas are kept separately in [contributor design notes](/design/composer-and-visual-styles).
