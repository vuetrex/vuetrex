---
title: Compose a city block
description: Place six reusable Vue components, change every roof and follow a building through a reorder.
---

# Compose a city block

Turn on **Roof terraces**, pick a building, then press **Reverse order**. Watch which building the camera follows.

<LiveExample name="BlockScene" title="One building component · six lots" />

## Design one building

Start from the [single box](/guide/#render-one-object). Separate the body and roof into children of
a `<vx-stack>`. The stack measures their heights and places the roof above the body.
The roof moves automatically when the floor count changes.

This is the complete `Building.vue` used above.

<<< ../examples/src/Building.vue

Try changing the color of a roof part. The same component renders every building, so one edit
changes all six. The `terrace` prop lets the parent change the design while the app runs.

## Lay out six lots

The parent keeps the lots as ordinary Vue data. One record supplies a stable ID and a floor count. A `<vx-group>` measures its children and lays them out on the XZ plane.

In the parent source, find the `v-for`. Change the floor count of just one lot. Its body and
roof move together. The other five still use their own values.

## Keep the selected building in focus

| Value | Who uses it? | What happens on reorder? |
| --- | --- | --- |
| `:key="lot.id"` | Vue | The same component moves with its record. |
| `:id="lot.id"` on a spatial node | Vuetrex | The camera or a connector can still target the same building. |
| `name` | The stage registry | A separate human-readable name must be unique when set. |
| `text` on a mesh | The person reading a caption | A caption can change independently of the ID. |

Store the selected **ID**. The `Building` component explicitly passes its `id` prop to the root stack.
The `:camera` binding on `<Vuetrex>` follows that ID. Set the value to `'scene'`
to return to the overview. Index keys would let a different lot inherit the old slot's component state.

## Run the checkpoint

After [setting up Vite](/guide/#tell-vue-which-tags-are-scene-elements), save `Building.vue` beside
`src/App.vue` and replace `App.vue` with the parent below. Both files are available in the source view.

::: details Complete parent · BlockScene.vue
<<< ../examples/src/BlockScene.vue
:::

Try adding a seventh lot with a fresh ID. If a click focuses the wrong building, check
the rendered node's ID. Vue consumes `key` itself, so setting a key alone doesn't create an address.

[**Next → Light the model**](/guide/lighting) or [compare other spatial layouts](/guide/layouts).
