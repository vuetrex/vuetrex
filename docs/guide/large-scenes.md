---
title: Large scenes
description: Structure deep operational scenes and use semantic GPU instancing for repeated leaves.
---

# Large scenes

Pick one of 5,000 seed pods or press **Next pod**. Choose **Sort by ripeness** and follow the
raised orange pod. Its position changes while its ID and ripeness stay the same.

<LiveExample name="InstancesScene" title="5,000 pods · keyed selection" />

One `vx-instances` host draws the seed head. `key-by="id"` connects each item to a GPU slot,
and `event.vxInstance.id` identifies the picked pod. Store that ID, since the array index
changes when you sort.

**Every `InstanceEncoding<T>` requires both `transform` and `color` callbacks.**
Even for identical pods in a single color, supply `color: () => 0xffffff` to keep the
shared material's color unchanged. `visible` and `effects` are optional.

If your pod grid responds to clicks but looks empty, check its height against the floor.
In a `vx-stack` with `:gap="0"`, place a shallow `vx-box` below the instances.
A 10 × 5 grid became legible on a 10.2 × 5.2 base with `:height="0.32"` in our test.
Check the result at the smallest viewport you support.

::: details How a pick changes height and color
<<< ../examples/src/InstancesScene.vue#encoding{ts}
:::

The reactive set tracks membership by ID. A selection changes the previous and next membership.
A sort affects many more transforms because position depends on the index.
Copy `InstancesScene.vue` as `src/App.vue` in a [configured project](/guide/).
To compare the trade-offs, try a [procedural spiral](/guide/procedural-geometry).

## The problem: a useful overview must survive zooming in

A scene with five services can give every pod its own Vue node and Three.js mesh. A scene with hundreds of services and
thousands of pods cannot spend the same amount of CPU, GPU, and interaction bookkeeping on every repeated glyph.

Keep individual scene nodes at the levels people inspect. Batch the repeated objects at the boundary.

## Design the hierarchy before optimizing geometry

```text
environment
  region
    namespace
      deployment
        service panel
          pod instances
```

At each level ask:

1. Does the user focus or inspect this object independently?
2. Does it establish a meaningful local layout?
3. Does it need children with different representations?

If yes, keep it as a keyed Vue/Vuetrex component. If hundreds of leaves share one geometry and material, consider
`<vx-instances>`.

## Keep repeated leaves semantic

`vx-instances` renders a keyed collection through one `THREE.InstancedMesh`. It retains the mapping from a GPU instance
back to the source item. Mount this child component inside `<Vuetrex>` and pass it a `pods` array.

```vue
<script setup lang="ts">
import * as THREE from 'three'
import type { InstanceEncoding, VxMouseEvent } from '@vuetrex/vuetrex'

interface Pod {
  id: string
  ready: boolean
  phase: string
}

const props = defineProps<{ pods: Pod[] }>()

const encoding: InstanceEncoding<Pod> = {
  transform(pod, index) {
    const column = index % 5
    const row = Math.floor(index / 5)
    return new THREE.Matrix4().compose(
      new THREE.Vector3((column - 2) * 0.18, 0.07, row * 0.18),
      new THREE.Quaternion(),
      new THREE.Vector3(0.14, 0.14, 0.14),
    )
  },
  color: pod => pod.ready ? 0x2f7a3a : 0xd56a54,
  visible: pod => pod.phase !== 'Terminated',
}

function inspectPod(event: VxMouseEvent) {
  const hit = event.vxInstance
  if (hit) console.log(hit.id, hit.item)
}
</script>

<template>
  <vx-instances
    :items="props.pods"
    key-by="id"
    :encoding="encoding"
    :material="{ color: 0xffffff, roughness: 0.42 }"
    @click="inspectPod"
  />
</template>
```

The default geometry is a rounded unit box. The transform matrix controls each instance's position, orientation, and
dimensions. Use a white shared material when per-instance colors should remain exact, because instance colors multiply
the material color.

## Why keys still matter in one mesh

An event stream may reorder pods on every snapshot. `key-by="id"` gives each surviving pod a stable GPU slot. A raycast
hit is exposed as:

```ts
interface InstanceHit<T> {
  id: string
  item: T
  instanceIndex: number
}
```

That allows one rendered mesh to remain selectable by domain identity.

## Update a few metrics in a large collection

Keep the item array and encoding stable while metrics change. Vue tracks which keys each callback reads.
For example, use this color callback in the pod encoding above.

```ts
import { reactive } from 'vue'

const load = reactive(new Map<string, number>())
const color = (pod: Pod) => (load.get(pod.id) ?? 0) > 80 ? 0xff591f : 0x234aff

// A new sample affects the color channel for the block containing pod-42.
load.set('pod-42', 93)
```

Vuetrex batches dependency tracking in blocks of 32 items. A single sample can reevaluate neighboring
colors, while transforms, visibility and effects retain their cached results. Keep callbacks pure and
read reactive values inside them. A shared value read by every color callback invalidates every color
block. For sparse selection, read `selected.has(pod.id)` from a reactive `Set` and update its membership.

For procedural geometry, put frequently changing fields in a final `.parameterMap(...)` on a stable graph.
Changes to those fields can reuse upstream distribution and prototypes. Replacing a graph or changing
distribution inputs requires a full evaluation. Reordering or replacing the instance array reconciles
keys and rebuilds the blocks. Spatial changes can still require a full bounds calculation.

## Know the current boundary

The first instancing implementation supports:

- One shared geometry and material
- Per-instance transform, color, and visibility
- Keyed slot retention
- Instance-aware click, double-click, enter, and leave events
- Bounds reporting to parent layouts and camera framing

It does not yet provide per-instance labels, materials, hover styling, nested children, or connector endpoints. Put
those features on the enclosing deployment or service component, or use individual nodes for the smaller subset that
requires them.

## Keep camera and detail policy separate

`fitToContent()` and named focus already use measured world bounds. A large scene can therefore change structure
without application-owned camera scale tables.

`Placement.lod` is reserved but does not currently control realization. Until a renderer-level LOD policy exists, use
application state to switch whole representations at meaningful thresholds:

```vue
<DeploymentSummary v-if="detail === 'overview'" :deployment="deployment" />
<DeploymentPods v-else :deployment="deployment" />
```

Prefer a few semantic detail modes over dozens of continuous geometry controls. This keeps the scene understandable to
users and describable by tools.

## Measure before batching everything

Instancing reduces draw calls but also removes per-item component boundaries. Use it where repeated leaves dominate.
Keep services, deployments, panels, displays, and important connector endpoints as normal nodes until profiling shows
they are the bottleneck.
