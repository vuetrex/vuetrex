---
title: Composition recipes
description: Separate data selection, aggregation, arrangement, and scene output from Vue representation components.
outline: deep
---

# Composition recipes

The blue unit at the front is a cache. Follow its two copper links, then press **Stop cache**.
Watch the remaining services close the gap. Press **Start cache** to bring it back.

<LiveExample name="CompositionScene" title="Checkout services · a ring built from a snapshot" />

## The problem: the template starts deciding everything

A [layout](/guide/layouts) answers where to put the equipment. Stopping the cache raises
a second question. What should happen to the gateway’s lookup and the cache’s link to the catalog?

A **composition recipe** turns a data snapshot into a scene plan. This one keeps running services and links with two visible endpoints. It adds up each
service’s pod readings, arranges the survivors in a ring and gives Vue the new positions.
Five services and five links become four services and three links.

## Do not begin with a recipe

For a small scene, a computed list and a loop may be enough.

```vue
<vx-row>
  <ServiceNode
    v-for="service in activeServices"
    :key="service.id"
    :service="service"
  />
</vx-row>
```

Add a recipe when the selection and spatial rules need to be reused, tested, generated, or changed independently from
`ServiceNode`.

## Read the recipe as four questions

| Step | Question | Example |
| --- | --- | --- |
| `select` | What belongs in this view? | Running services |
| `aggregate` | What does each visible item mean? | Total requests across pods |
| `arrange` | Where does each item belong? | A place in a row or ring |
| `emit` | Which records should Vue receive? | Nodes, links and labels |

Each step has a matching method on the recipe.

```ts
interface RepresentationRecipe<T, Selected, Aggregated, Emitted> {
  select(data: T, context: CompositionContext): Selected
  aggregate(data: Selected, context: CompositionContext): Aggregated
  arrange(data: Aggregated, context: SpatialContext): Placement[]
  emit(data: Aggregated, placements: Placement[]): SceneFragment<Emitted>
  capabilities: Capability[]
}
```

## Build one recipe

Each meter tops out at 100 requests per second. The two cache pods handle 40 and 26
requests per second, so four of the six bars light up.

<<< ../examples/src/serviceRecipe.ts#snapshot{ts}

### Keep links with two visible endpoints

Look at `select` first. Removing just the cache would leave two links pointing to a missing
node. The set of visible IDs lets the recipe check both ends before it calculates placements.

<<< ../examples/src/serviceRecipe.ts#recipe{ts}

### Recompute the plan

The button changes one boolean, `running`. The `links` array lists all five connections, including the two for the cache. Vue updates the snapshot and calls `compose()` again.
You can test the returned nodes, connections and labels without a renderer.

<<< ../examples/src/CompositionScene.vue#plan{ts}

## Let Vue realize the plan

The parent chooses the color and shape of each cable. The recipe only needs to know
which services connect. To put requests in motion, [add particles to the same routes](/guide/particles).

<<< ../examples/src/CompositionScene.vue#routes{ts}

Each `Equipment` component passes its ID and placement to its root stack. One
`vx-connectors` host draws all the links. Keeping the service ID as the Vue key lets
a meter move around the ring while retaining the same reading.

<<< ../examples/src/CompositionScene.vue#equipment{vue}

Open **Show complete source** and save `CompositionScene.vue` as `src/App.vue` in a
[configured project](/guide/). Put `Equipment.vue` and `serviceRecipe.ts` beside it.
Try changing the ring radius in `arrange`. The devices move and the links follow.

## A placement moves a whole subtree

Every arrangement operator returns one placement per item:

```ts
interface Placement {
  position: Vector3
  orientation: Quaternion
  scale: Vector3
  visibility?: boolean
  lod?: number
}
```

Pass a placement to a `<vx-group>`. That group opts out of its parent's automatic layout and applies the transform in
the parent's local coordinate space. Its descendants can still contain normal rows, stacks, panels, and rings.

`lod` is reserved in the data contract but does not currently change rendering.

## Make arrangement respond to context

To add another view, replace the recipe’s `arrange` method and import `row` and `timeline` alongside `ring`.

```ts
arrange(snapshot, context) {
  switch (context.parameters?.pattern) {
    case 'comparison':
      return row(snapshot.services, context, { gap: 1.8 })
    case 'history':
      return timeline(snapshot.services, context, { gap: 1.1, rise: 0.08 })
    default:
      return ring(snapshot.services, context, { radius: 3 })
  }
}
```

Pass `{ parameters: { pattern: 'comparison' } }` as the third argument to `compose()` to
see a row. The context also accepts `time`, `selectedId` and a local `origin`.

## Reuse familiar reducers

`aggregate()` follows `Array.reduce`: it accepts items, a reducer, and an initial value. Existing domain reducers fit
naturally here. For richer pod records with latency and deployment fields, try the following reducers.

```ts
const worstLatency = aggregate(
  pods,
  (maximum, pod) => Math.max(maximum, pod.latencyMs),
  0,
)
```

Use `groupBy()` when the visible object is a group rather than an incoming record:

```ts
const deployments = groupBy(pods, pod => pod.deploymentId)
```

The recipe can place deployments while a nested component still renders their individual pods.

## Keep connector ownership semantic

A leaf component should not normally discover global links. The recipe emits which semantic nodes connect; the parent
scene chooses whether those links use particles, lines, direct routing, or orthogonal routing.

This also prevents links from changing layout: connection records are independent from visible node records.

## Understand the operator vocabulary

| Phase | Operators | Result |
|---|---|---|
| Select and summarize | `filter`, `groupBy`, `aggregate` | Items, groups, summaries |
| Arrange | `row`, `stack`, `ring`, `sphere`, `timeline`, `radialFocus` | `Placement[]` |
| Emit | `encode`, `connect`, `bundleBy`, `label` | `SceneFragment` |

The operators are regular typed functions, not a closed language. A domain-specific arrangement can call a built-in
operator and then adjust its placements.

```ts
function incidentSphere<T>(items: readonly T[], severity: (item: T) => number) {
  return sphere(items, {}, { radius: 4 }).map((placement, index) => {
    placement.scale.multiplyScalar(1 + severity(items[index]) * 0.35)
    return placement
  })
}
```

## Capabilities describe intended actions

Capabilities use a compact vocabulary: `select`, `inspect`, `focus`, `restart`, `pause`, and `animate`. They let a
toolbar, inspector, or machine-authored composition discover intended actions without exposing every floating-point
geometry parameter.

Capabilities are metadata, not authorization. The application still decides whether a user may perform the action and
how it reaches the underlying system.

## Scale composition by level

Do not create one recipe that knows every coordinate in a large scene. Compose by semantic level:

```text
system recipe
  -> region component
       -> service layout or recipe
            -> ServiceNode
                 -> panel and metric markers
                 -> vx-instances for repeated pods
```

Each level consumes meaningful data, creates a local spatial relationship, and preserves stable IDs. The next chapter
applies that model to [large scenes and instancing](/guide/large-scenes).
