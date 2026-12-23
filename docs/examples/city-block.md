---
title: A block in motion
description: Connect one Vue ref to six buildings, animate traffic independently and keep the street still.
outline: deep
---

# A block in motion

Drag **Skyline** from minimum to maximum. Follow the vermilion car around the block as the buildings rise.

<span id="take-it-for-a-spin"></span>

<LiveExample name="CityBlockScene" title="A block in motion · six addresses" />

Pick a building or choose one from the menu. Return to **Overview**, switch to **Dusk**, then
change the occupancy under **Windows and traffic**. The lights make the occupied windows easier to see.

The [component lesson](/guide/buildings) gave each lot a stack of meshes. Here, repeated parts
share geometry. Three separate `vx-geometry` elements draw the street, the buildings and the traffic.
The slider controls just the buildings.

## 1. Build upward from the ground

Use X and Z as your map and positive Y as height. A procedural unit box is centred on its origin.
Lift it by half its height to put its base at Y = 0.

```ts
const building = geo.box().transform({ translate: [0, 0.5, 0] })
```

In the recipe's local coordinates, cars drive at Y = 0.16 and buildings start at Y = 0.24
on the raised pavement. The parent layer lifts the whole street above a base.
All three geometry elements use `anchor="origin"` and opt out of automatic layout,
so the road, buildings and cars share a coordinate system.

## 2. Repeat a recipe across lots {#_2-repeat-a-recipe-not-your-markup}

In `cityBlock.ts`, change the `floors` value for Maple House. Its slabs, fins and roof all
follow the new height. The other five addresses keep their own dimensions.

Each lot has a stable ID. The recipe assembles each building locally, then places it on the street.
It joins those six sources and applies one final scale parameter to the building records.

<<< ./src/cityBlock.ts#scale

A picked instance reports its lot through `event.vxInstance`. The example looks up the lot's
coordinates and points the camera there. A record in a geometry batch doesn't have a separate
scene node. Keep the [component approach](/guide/buildings#keep-the-selected-building-in-focus)
when every building needs an independent camera target or a connector port.

## 3. Let Vue supply the changing values

Here is the reactive part of `CityBlockScene.vue`.

<<< ./src/CityBlockScene.vue#skyline{ts}

The slider updates `skyline` via `v-model.number`. The buildings receive that computed object through
`:parameters="parameters"`. Its `skyline` key matches `geo.param('skyline', [1, 1, 1])`
in the recipe. Mistyping the key can leave the fallback scale in place.

| Change | Work the scene does |
| --- | --- |
| Skyline | Updates the vertical scale of existing building records. The window count stays fixed. |
| Occupancy | Adds or removes window geometry by rebuilding the building recipe. |
| Dusk | Changes lighting, environment intensity and materials. |
| Traffic | Changes the number of car records. At zero the traffic layer unmounts. |
| Speed or pause | Changes how distance advances while preserving the current distance. |

## 4. Distance becomes a car position

Each car starts partway around the same loop. This line from `trafficParameters` spaces them evenly.

```ts
const pose = carPose(distance + index * roadLength / count)
```

The component advances distance by elapsed time multiplied by speed. The pose supplies each car's
position and rotation as parameters, so moving a car leaves the street and building recipes untouched.
This loop models travel along four straight segments with instant turns. The cars have no collision
or overtaking rules.

With reduced motion, traffic starts paused. You can resume it manually. The clock skips updates
when the scene is offscreen or the tab is hidden. Unmounting cancels the frame callback and disconnects
the resize and visibility observers.

## The complete geometry recipe

After [configuring Vite](/guide/#tell-vue-which-tags-are-scene-elements), open **Show complete source**.
Use `CityBlockScene.vue` as `src/App.vue` and save `cityBlock.ts` beside it.
The `.js` import in the component resolves to the TypeScript file during the build.

::: details Geometry and traffic · cityBlock.ts
<<< ./src/cityBlock.ts
:::

## Make it your own

Replace the lot heights with daily energy demand. Keep the camera fixed and vary
the scale over the day. A person watching should be able to compare two hours without losing the street.

[Explore procedural geometry](/guide/procedural-geometry) or [try a simulation](/examples/simulation).
