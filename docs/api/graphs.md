---
title: Graph operators
description: Author immutable geometry, particle and connector sources, bind parameters and inspect changes.
---

# Graph operators

Build a source once and bind it to a host in the scene. Every operator returns a new source.
Store the returned value. Calling an operator and discarding the result leaves the scene unchanged.

| Need | Author | Mount | Complete example |
| --- | --- | --- | --- |
| One generated assembly | `geo` → `GeometrySource` | `vx-geometry` | [City block](/examples/city-block) |
| Points moving over time | `particles` → `ParticleSource` | `vx-particles` | [Path and field examples](/guide/particles) |
| Traffic between named endpoints | `connectors` → `ConnectorSource` | `vx-connectors` | [Routes](/guide/connections-and-focus) |

For Vue subtrees that each need an ID, use [component composition](/guide/buildings).
For one mesh repeated with keyed item hits, use [instances](/guide/large-scenes).
For a data transformation that computes placements before rendering, use a [composition recipe](/api/composition).

## Geometry

These two equivalent expressions read the same immutable input. Use either result as the
`graph` prop of `vx-geometry`. This excerpt also gives a browser-free check of the height edit.

```ts
import { geo, inspectGeometry, type ScaleLike } from '@vuetrex/vuetrex'

const block = geo.box()
const scale = geo.param<ScaleLike>('scale', [1, 1, 1])
const tower = block.transform({ scale })
const equivalent = geo.transform(block, { scale })
const parameters = { scale: [1, 2, 1] } satisfies Record<'scale', ScaleLike>

for (const source of [tower, equivalent]) {
  console.assert(inspectGeometry(source, parameters).bounds?.size[1] === 2)
}
```

```vue
<vx-geometry :graph="tower" :parameters="{ scale: [1, height, 1] }" anchor="base" />
```

Use `geo.box`, `geo.plane`, `geo.icosphere` or `geo.line` for prototypes. Apply `.distribute()` for
copies, `.parameterMap()` for per-record fields and `.material()` to name a channel. Combine sources
with `geo.join([...])`. See [operator options and modules](/guide/procedural-geometry).

A parameter can affect different work depending on where you use it. Scaling an existing prototype
can preserve its batch. Changing a count can change record membership. Replacing a primitive can
require new geometry. Use [inspection and diagnostics](/guide/procedural-geometry#inspection-and-diagnostics)
to distinguish authored structure from runtime cost.

## Particles

For a fixed path supply points in local coordinates. This excerpt uses world units per second
for speed. Bind `:parameters="{ speed }"` on `vx-particles` to change it.

```ts
import { particles } from '@vuetrex/vuetrex'

const path = particles.path([[-1, 0.5, 0], [1, 0.5, 0]], { count: 24 })
const velocity = particles.param('speed', 0.7)
const stream = path.motion({ speed: velocity }).appearance({ size: 0.05, color: 0xe09036 })
```

`particles.motion(path, { speed: velocity })` is the functional form of `path.motion({ speed: velocity })`.
Use `paths` for data-bound paths, `cloud` or `clouds` for volumes, and `.simulate()` for
[forces](/guide/particles#basic-forces). A standalone particle host starts at the authored origin,
with `time-scale` 1, `paused` false and picking off. Pausing the host does not pause the scene.

## Connectors

For one fixed link, nest a local edge under its source. This excerpt is a complete scene subtree.

```vue
<vx-row :gap="1">
  <vx-box id="app"><vx-edge key="read" to="db" /></vx-box>
  <vx-cylinder id="db" />
</vx-row>
```

To add traffic, remove the local edge and put `<vx-connectors scope="jobs" :graph="requests" />`
beside the row. The route supplies points after endpoint resolution. Moving the devices can now
change the path without a second copy of their coordinates.

```ts
import { connectors, particles } from '@vuetrex/vuetrex'

const link = connectors.edge('app', 'db', { key: 'read' })
const requests = link.route({ strategy: 'bezier', elevation: 0.3 })
  .stroke({ width: 0.02, color: 0x557483 })
  .flow(route => particles.path(route.points, { count: 12 })
    .appearance({ size: 0.05, color: 0xf09a40 })
    .motion({ speed: 0.7 }))
```

`connectors.route(link, options)` and `link.route(options)` create the same kind of graph.
Use `connectors.edges(records, mapping)` when data supplies endpoints. Stable keys identify edges,
and `scope` distinguishes owners. For multiple targets use `bus` or `buses`.
See [routing and decoration options](/api/#connector-graph).

## Check an update

- Choose named parameter tokens with `geo.param`, `particles.param` or `connectors.param`.
  Match the name exactly in the host's parameters. Missing values use a supplied fallback.
  A missing required value fails when evaluated. Extra keys can pass silently.
- Keep topology inputs such as the set of links in a separate computed source. Keep the
  slider or clock in the parameter object when the operator accepts a token. In data fields
  such as endpoint mappings, read the provided `{ item, index, key }` context.
- Compare `geometryGraphSignature`, `particleGraphSignature` or `connectorGraphSignature`
  for authored changes within a run. A signature alone cannot demonstrate GPU reuse.
  `inspectGeometry` evaluates records and bounds. `inspectConnectors` reports authored intent.
  Check [stage diagnostics](/api/stage#connections) for actual resolved routes.
