---
title: Composer API
description: Supported image-effect options, presets, emission controls, fluent authoring, and custom passes.
outline: deep
---

# Composer API

These APIs are implemented and exported by `@vuetrex/vuetrex`. Start with the
[composer guide](/guide/composer) for a complete scene. [Contributor design notes](https://github.com/vuetrex/vuetrex/blob/develop/docs/design/composer-and-visual-styles.md)
contain future ideas rather than additional supported options.

## Configuration

Use one reactive `<vx-composer>` declaration per scene, stylesheet `composer` fields, or
`await stage.setComposer(options)`. All use `VxComposerOptions`. Multi-word template props accept kebab-case or
camelCase; bind objects and booleans explicitly.

| Option | Type | Default / behavior |
| --- | --- | --- |
| `preset` | `technical`, `studio`, `luminous`, `editorial` | `technical` when configuration exists |
| `enabled` | `boolean` | `true`; `false` bypasses optional effects and custom passes, retaining output processing and AA |
| `quality` | `low`, `balanced`, `high` | `balanced` |
| `maxPixelRatio` | finite number, `0.5..3` | `1.5`, further capped by quality and device pixel ratio |
| `reducedEffects` | `boolean` or `system` | `system`; reduction disables bloom and vignette |
| `output` | `{ exposure?: number, toneMapping?: VxToneMapping }` | Positive exposure, default `1`. Tone mapping defaults to `renderer`. |
| `bloom` | Effect option for `VxBloomOptions` | Preset-dependent |
| `ambientOcclusion` | Effect option for `VxAmbientOcclusionOptions` | Preset-dependent |
| `grading` | Effect option for `VxGradingOptions` | Preset-dependent |
| `vignette` | Effect option for `VxVignetteOptions` | Preset-dependent |
| `protectAnnotations` | `boolean` | `false`; redraw supported world annotations with depth-correct occlusion after effects |
| `antialias` | `auto`, `off`, `fxaa` | `auto` |
| `passes` | `readonly VxComposerPass[]` | `[]`; ordered custom pass factories |

An effect option is `false`, `true`, or a partial options object. `false` disables it; `true` enables the selected
preset's values or the effect defaults below. An object enables the effect and overrides its supplied fields.
An omitted effect inherits the selected preset. Numbers must be finite and within their documented bounds; unknown
properties and invalid values are rejected. `null` is not an option value; remove a template binding to restore inheritance.

## Presets

These are the current preset values, before explicit overrides:

| Preset | Bloom | Ambient occlusion | Grading | Vignette |
| --- | --- | --- | --- | --- |
| `technical` | Off | Off | Off | Off |
| `studio` | Off | Intensity `0.15`, radius `0.25` | Off | Off |
| `luminous` | Selected, strength `0.3`, radius `0.3`, threshold `0` | Off | Off | Off |
| `editorial` | Off | Off | Contrast `1.05`, saturation `0.95` | Strength `0.08`, offset `0.8` |

`output.toneMapping` accepts `renderer` (inherit the original renderer setting), `aces` (ACES Filmic),
`agx` (AgX), or `neutral` (Neutral). Switch curves with the same camera and materials, then adjust exposure.
The output pass applies the selected curve once. Removing the composer restores the original renderer settings.

Every preset uses exposure `1`, balanced quality, maximum pixel ratio `1.5`, system reduced-effects handling,
automatic AA, no custom passes, and no annotation protection. Presets do not change lighting, materials, floors, or camera poses.

## Effect options

Defaults apply when enabling an effect without a preset value for that field.

| Effect / field | Default | Range / meaning |
| --- | --- | --- |
| `bloom.mode` | `selected` | `selected` or `luminance` |
| `bloom.strength` | `0.3` | `0..2`; shared halo strength |
| `bloom.radius` | `0.3` | `0..1`; halo spread, not world units |
| `bloom.threshold` | `0` selected, `1` when selecting luminance mode | Nonnegative source luminance before exposure and bloom gain |
| `ambientOcclusion.intensity` | `0.2` | `0..1` |
| `ambientOcclusion.radius` | `0.25` | Positive world-unit radius |
| `ambientOcclusion.power` | `1` | Positive exponent applied before blending. Values above 1 deepen contact shadows. |
| `grading.contrast` | `1` | `0..2`; identity at `1` |
| `grading.saturation` | `1` | `0..2`; identity at `1` |
| `vignette.strength` | `0.1` | `0..0.3` |
| `vignette.offset` | `0.8` | `0..1` |

## Bloom membership

Spatial nodes accept `effects: VxNodeEffects`. Connector styles accept the same metadata separately from routing.

```ts
interface VxNodeEffects {
  bloom?: 'auto' | 'include' | 'exclude'
  bloomGain?: number
}
```

In selected mode, only `include` emits; `auto` emits nothing. In luminance mode, bright eligible contributions emit
unless excluded. Group membership and gain inherit independently; nearest explicit descendant values win.
`bloomGain` defaults to `1`, accepts `0..4`, and weights extracted emission without changing visible brightness.
Zero suppresses the halo; gain cannot override `exclude`.

Geometry, instance, and particle hosts support whole-host policy. Text and helper contributions are excluded by default.
Opaque non-emitters still occlude selected emitters. Blended surfaces do not occlude the selected mask, and reflected
emitter membership is not inferred from the floor texture. Unsupported custom shaders retain normal rendering and
report skipped emission through diagnostics. A shared blur means radius is scene-wide, not per node.

### Screen emission

`vx-display-wall` accepts a separate `screen-style` object:

| Field | Default | Meaning |
| --- | --- | --- |
| `brightness` | `1` | Finite `0..8` linear screen radiance multiplier |
| `effects` | Screen bloom excluded | Explicit screen membership and gain; independent of frame policy |
| `bloomMask` | No mask | Borrowed non-color `Texture`; black suppresses emission, white permits it; `null` clears it |

These fields change the screen contribution without rebuilding its geometry. Text baked into a screen texture is not
an independently protected annotation. The caller owns mask texture disposal. See [Display walls](/guide/display-walls).

## Quality and reduced effects

| Quality | Pixel-ratio cap | Bloom / AO auxiliary resolution | Other policy |
| --- | --- | --- | --- |
| `low` | `1` | Half-resolution bloom | AO disabled with a reported fallback |
| `balanced` | `1.5` | Half-resolution bloom, full-resolution AO | Automatic AA enables up to four offscreen MSAA samples, limited by the renderer |
| `high` | `2` | Full resolution | Automatic AA enables up to four offscreen MSAA samples, limited by the renderer |

The effective pixel ratio also respects `maxPixelRatio` and device pixel ratio. To permit ratio `2`, request both
`quality="high"` and `:max-pixel-ratio="2"`; quality alone does not raise the default requested limit of `1.5`.
`auto` enables FXAA and, at balanced or high quality, offscreen MSAA. `fxaa` enables FXAA without MSAA. `off` disables both.

`reducedEffects: 'system'` follows `prefers-reduced-motion`; `true` forces reduction and `false` opts out. Reduction
disables bloom and vignette, retaining other configured effects and AA. Enabled custom passes still run; applications
must decide whether those passes suit reduced-effects users.

## Merging and removal

Precedence, from lowest to highest:

1. Selected sheets, in order; within each sheet, `common` then the resolved light/dark scheme.
2. The `vx-composer` declaration.
3. The programmatic `stage.setComposer()` override.

The last defined preset selects the base; explicitly merged fields override that base. Nested objects merge defined
fields. `undefined` contributes nothing. Effect `false` clears previous effect overrides, while a later `true` restores
preset/default effect values. A later `passes` array replaces the earlier one; `[]` clears inherited custom passes.

Removing a declaration reveals stylesheet settings. `await stage.setComposer(undefined)` removes only the programmatic
override. Removing every input releases the composer and returns to direct rendering; `enabled: false` keeps output
processing and AA. The backend loads on demand and the stage owns its render targets, passes, resizing, and teardown.

## Fluent authoring

```ts
import { composer } from '@vuetrex/vuetrex'

const plan = composer({ preset: 'technical', quality: 'balanced' })
  .bloom({ mode: 'selected', strength: 0.25 })
  .ambientOcclusion({ intensity: 0.15 })
  .build()
```

Each method returns an immutable builder. Available methods are `.bloom()`, `.ambientOcclusion()`, `.grading()`,
`.vignette()`, `.pass()`, and `.build()`. Omitted effect arguments enable that effect. `build()` returns validated,
frozen options without allocating GPU resources. Bind the result with `<vx-composer v-bind="plan" />` or pass it to
`await stage.setComposer(plan)`.

`mergeComposerOptions(...layers)` performs the authored merge. `resolveComposerOptions(...layers)` also validates,
expands presets, and returns frozen resolved options; it returns `undefined` when no layer is supplied. Runtime
reduced-effects and quality fallbacks are visible through diagnostics.

## Custom passes

```ts
import { composer } from '@vuetrex/vuetrex'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { ColorifyShader } from 'three/addons/shaders/ColorifyShader.js'

const createTint = () => new ShaderPass(ColorifyShader)
const plan = composer().pass('tint', createTint, 'display').build()
```

A `VxComposerPass` has a unique, nonempty `key`, a `phase` of `linear` or `display`, and a
`create({ renderer, scene, camera })` factory returning a fresh Three.js `Pass`. `.pass()` defaults to the linear phase.
Linear passes run before output conversion; display passes run after grading/vignette. Order is preserved within each
phase. Passes consume the preceding color buffer and must avoid a second output conversion.

Keep factory references stable when only parameters change. Changing a factory, key, phase, or order rebuilds the
pipeline. The controller owns returned passes and disposes them on replacement or teardown; factories own cleanup if
they throw before returning. Failed construction disposes the partial candidate and retains the last working pipeline.
Custom GPU memory is excluded from the diagnostics estimate.

## Diagnostics and boundaries

`stage.composerDiagnostics()` returns requested/effective settings, active pass keys, target size, estimated owned
target bytes, supported features, fallback reasons, allocation/update counters, and the last error. The root
`composer-status` event reports changes, not every frame. See the [stage reference](/api/stage#composerdiagnostics).

The built-in composer has no depth-of-field, LUT, tone-mapping selector, or outline option. The output pass follows
the renderer's existing tone-mapping policy. Custom passes can extend the pipeline without making those effects
built-in APIs. Contributor proposals are tracked separately in [design notes](https://github.com/vuetrex/vuetrex/blob/develop/docs/design/composer-and-visual-styles.md).
