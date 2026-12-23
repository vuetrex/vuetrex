---
title: Live data and components
description: Turn changing application data into reusable 3D Vue components.
---

# Live data and components

Pick a node and pause the incoming load. Fail the selected node. Its six bars turn orange
as the remaining five take its requests. The total stays constant until you resume.
Recover the node to redistribute the traffic again.

<LiveExample name="Visuals" title="An operations floor · six edge nodes" />

The blue cover marks the selection. Each lit bar represents roughly one sixth of a node's
100 requests per second capacity. The menu gives the exact rate. These are simulated readings,
so no network connection is needed.

## Distribute load

`incoming` generates a rate for each node. One optional ID, `offline`, is enough to
represent a single failure. The example computes a new snapshot from those two inputs.

<<< ../examples/src/Visuals.vue#snapshot{ts}

Integer division can leave a few requests over. The first available nodes share the remainder
one request at a time. The timer skips hidden tabs and the component clears it on unmount.
With reduced motion the example waits for **Resume**.

Use `Visuals.vue` as `src/App.vue` and place `Equipment.vue` beside it in a [configured project](/guide/).
Then [rearrange the same devices](/guide/layouts) or [connect them](/guide/connections-and-focus).

## The problem: the scene becomes one large template

A `v-for` is enough for five boxes. It becomes hard to reason about when every service needs a platform, a label,
several pods, health colors, and click behavior. The usual Vue solution also works in Vuetrex: make one domain idea a
component.

## First, keep the source data ordinary

For a real feed, the following excerpts use a panel with individual pods. The event source
belongs to the application. Subscribe on mount and close it on unmount.

```ts
import { ref } from 'vue'
interface Service {
  id: string
  status: 'healthy' | 'degraded'
  pods: Array<{ id: string; ready: boolean }>
}

const services = ref<Service[]>([])

eventSource.addEventListener('snapshot', event => {
  services.value = JSON.parse(event.data)
})
```

Vuetrex does not require a special store or stream format. WebSockets, server-sent events, Pinia, computed values, and
plain refs all work because the scene starts as a Vue render tree.

![A new service snapshot passes through a keyed Vue component into a measured scene; the degraded service changes color while retaining its identity.](/images/scene-from-state.svg)

## Give one service a visual vocabulary

The panel takes one service. In a larger application, share the type with your data module.

```vue
<!-- ServiceNode.vue -->
<script setup lang="ts">
defineProps<{
  service: {
    id: string
    status: 'healthy' | 'degraded'
    pods: Array<{ id: string, ready: boolean }>
  }
}>()
</script>

<template>
  <vx-panel
    :id="service.id"
    :size="1.5"
    :depth="0.9"
    :lines="[service.id, service.status]"
    :material="{
      color: service.status === 'healthy' ? 0x2a5cb2 : 0x8b4d42,
      roughness: 0.45,
    }"
    :hover="{ emissive: 0x4c7fb2, emissiveIntensity: 0.5, scale: 1.03 }"
  >
    <vx-row :gap="0.04">
      <vx-box
        v-for="pod in service.pods"
        :key="pod.id"
        :size="0.24"
        :height="0.12"
        :material="{ color: pod.ready ? 0x2f7a3a : 0xa4322a }"
      />
    </vx-row>
  </vx-panel>
</template>
```

The component owns the **representation of one service**. It does not decide which services are visible or where the
whole fleet belongs.

## Compose domain components like Vue components

```vue
<Vuetrex height="520px">
  <vx-layer :gap="0.7">
    <vx-row :gap="0.5">
      <ServiceNode
        v-for="service in frontendServices"
        :key="service.id"
        :service="service"
      />
    </vx-row>

    <vx-row :gap="0.5">
      <ServiceNode
        v-for="service in backendServices"
        :key="service.id"
        :service="service"
      />
    </vx-row>
  </vx-layer>
</Vuetrex>
```

Vue components used inside `<Vuetrex>` retain the outer app context, including props, provide/inject, and reactive
state. Their rendered `vx-*` children are handled by the Vuetrex renderer instead of the DOM renderer.

## Preserve identity across snapshots

Streaming systems often replace the entire array on each snapshot. Vue's `:key` and Vuetrex's `id` solve different
parts of identity:

| Value | Purpose |
|---|---|
| `:key="service.id"` | Lets Vue retain the component while arrays change |
| `:id="service.id"` | Lets cameras and connectors address the scene node |
| `name` | Optional, unique readable name for a node |
| `text` | Visible caption on a mesh |

Use domain IDs for both `key` and `id`. Array indexes make focus and animation jump to the wrong resource after insertion or sorting.

Imagine the next snapshot inserts `checkout` before `orders`:

| Snapshot | Services in array order | Node with ID `orders` |
|---|---|---|
| Before | `gateway`, `orders` | Second item, healthy |
| After | `gateway`, `checkout`, `orders` | Third item, degraded |

With `:key="service.id"`, Vue updates the existing `orders` component even though its array position changes. Its
`:id="service.id"` still lets a camera or connector target `orders`. The new `checkout` node is the only new identity.

## Keep state transitions declarative

```vue
<vx-box
  :height="0.08 + service.errorRate * 0.5"
  :material="{
    color: service.errorRate > 0.05 ? 0xa4322a : 0x2f7a3a,
    emissive: selected ? 0x116b80 : 0x000000,
  }"
  @click="selectedId = service.id"
/>
```

When a bound value changes, Vuetrex updates the corresponding Three.js object. Structural changes from `v-if` and
`v-for` are batched, then parent layouts and camera bounds are recalculated.

## When to add a recipe

Stay with computed values and components while the scene policy remains local. Move to a
[composition recipe](/guide/composability) when selection, aggregation, placement, and emitted links need to be reused,
tested, generated, or changed independently from representation components.
