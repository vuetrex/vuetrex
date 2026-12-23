---
title: Light the model
description: Compare two studio looks and adjust the key light while keeping the same materials and geometry.
---

# Light the model

Rotate the key light. Follow the shadow of the ceramic cube, then switch to **Graphite**
and watch the floor pick up the silhouettes.

<LiveExample name="LightingScene" title="Studio lighting · metal, ceramic and a tinted lamp" />

## Move one light

Start with the [block from the previous lesson](/guide/buildings). Add
`const angle = ref(-42)` and `const shadows = ref(true)` to the script, then replace its lighting
declaration with the one from this study.

<<< ../examples/src/LightingScene.vue#light

Place this control **outside** the `Vuetrex` component, beside the terrace button.

```vue
<label>Key angle <input v-model.number="angle" type="range" min="-180" max="180"></label>
```

The slider changes the azimuth of the key light in degrees. The declaration updates the existing
rig. The camera, selected building and materials keep their state. Use only one `vx-lighting`
declaration per scene.

## Separate the light from the surface

| What to watch | What changes it |
| --- | --- |
| Sharp highlight on the cylinder | The softbox environment gives satin metal a bright strip to reflect. |
| Warm edge of the cube | A small bevel catches the light. The glaze softens the reflection. |
| Teal lamp | A tinted, alpha-blended material with a little emission. It doesn't cast light on the cube. |
| Floor | Porcelain uses a matte floor. Graphite adds a reflected view. |

For the full comparison, copy `LightingScene.vue` from **Show complete source** into
`src/App.vue`. The component computes `studioLook(finish.value)` and binds the returned
lighting, environment, floor and composer settings separately.

## Control the rendering cost

Toggle **Shadows** off to skip shadow maps. Contact shading may still be visible because the
[composer](/guide/composer) adds ambient occlusion. A mirror floor requires an additional
view of the scene. On a slower device try Porcelain, then remove the composer to compare.

If the metal looks flat, check the `vx-environment` binding before raising light intensity.
Environment rotation takes radians, while the key angle takes degrees.

[**Next → Design a Three.js roof**](/guide/roof) or [explore more finishes](/guide/stylesheet-materials).
