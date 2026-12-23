---
title: Data-driven particles
description: Build path flows, object clouds, and extensible particle simulations with immutable fluent graphs.
outline: deep
---

# Data-driven particles

Follow the requests between devices. Turn the flow off and check that the routes remain.
Turn it back on, then change the speed. Watch how long a request takes to reach the next device.

<LiveExample name="ConnectorFlowScene" title="Request traffic · particles on a routed path" />

A connector already knows its path. The minimal pattern below adds motion to one existing edge.
The scene must contain nodes with IDs `gateway` and `orders`.
In the live version, `.motion({ speed: speed.value })` reads the speed slider.
The example starts with flow off if you prefer reduced motion.

```ts
import { connectors, particles } from '@vuetrex/vuetrex'

const graph = connectors.edge('gateway', 'orders')
  .stroke({ width: 0.02, color: 0x325064 })
  .flow(route => particles.path(route.points, { count: 16 })
    .appearance({ size: 0.06, color: 0xf09c58 })
    .motion({ speed: 0.75 }))
```

Render `<vx-connectors :graph="graph" />` beside the nodes. If the endpoints move, the router
supplies a new path. Don't add a second particle host for this flow. See
[connectors and ports](/guide/connections-and-focus) for the wiring, or copy the files from
**Show complete source** into a [configured project](/guide/).

Check a moving frame against the actual background. A small bright dot can disappear over
a white floor. The live scene pairs a wider, darker line with eight particles of size
`0.22` per route. Try a darker floor if you still lose the dots between devices.

## Follow an independent path

Particle effects use the same authored-graph pattern as procedural geometry. `particles.*` creates an immutable
`ParticleSource`; one `<vx-particles>` node compiles and animates it. Functional operators and fluent methods create
the same graph and can be mixed freely.

```vue
<script setup lang="ts">
import { particles, Vuetrex } from '@vuetrex/vuetrex'

const requests = particles.path([
  [-3, 0.2, 0],
  [-1, 0.8, 0.4],
  [1, 0.4, -0.2],
  [3, 0.7, 0],
], {
  count: 180,
  spread: 0.035,
  seed: 'requests',
})
  .appearance({
    color: 0x4c7fb2,
    size: 0.075,
    opacity: ({ random }) => 0.45 + random * 0.5,
  })
  .motion({ speed: 1.2, turbulence: 0.025 })
  .named('request-flow')
</script>

<template>
  <Vuetrex height="320px">
    <vx-particles :graph="requests" anchor="origin" />
  </Vuetrex>
</template>
```

The built-in CPU backend uses one soft-point shader batch per compatible appearance. Particle positions and attributes
live in buffers; particles are not Vue nodes.

## Several data-bound paths

Use `particles.paths()` when each route corresponds to a metric or domain item. `count` receives a context containing
`item`, `key`, `index`, and `emitterIndex`, while
appearance and motion fields receive a stable particle context containing `item`, `index`, `emitterIndex`, `random`,
and `phase`.

```ts
const routes = services.map((service, index) => ({
  key: service.id,
  item: service,
  points: [service.source, [0, 1 + index * 0.1, 0], service.target],
}))

const traffic = particles.paths(routes, {
  count: ({ item }) => Math.round(item.requestsPerSecond / 5),
  spread: ({ item }) => item.errorRate * 0.1,
})
  .appearance({
    color: ({ item }) => item.healthy ? 0x4c7fb2 : 0xa4322a,
    size: ({ item }) => 0.05 + item.latencyMs / 8000,
    opacity: ({ random }) => 0.55 + random * 0.4,
  })
  .motion({
    speed: ({ item }) => 0.4 + item.requestsPerSecond / 300,
  })
```

Path motion uses world units per second. Standalone paths default to `interpolation: 'catmull-rom'` for a smooth
centripetal spline. Use `interpolation: 'linear'` on `particles.path()` or `particles.paths()` to follow the supplied
segments exactly, including sharp corners. Motion advances by distance, so unequal segment lengths do not change
particle speed. Set `closed: true` to include the closing segment back to the first point.
`distribution: 'even'` spaces particles along a path, while `'random'` creates a seeded irregular flow.

Connector `.flow()` defaults path emitters to linear interpolation because the connector router has already shaped
the route. This preserves orthogonal corners and keeps particles on the same path as the stroke. An explicit
`interpolation: 'catmull-rom'` opts back into smoothing. For a thin additive trace:

```ts
const flow = connectors.edge('source', 'target')
  .route({ strategy: 'orthogonal', elevation: 0, lane: 0 })
  .flow(route => particles.path(route.points, {
    interpolation: 'linear',
    count: Math.round(route.totalLength * 1000),
    spread: 0.005,
  })
    .appearance({ size: 0.018, opacity: 0.28, color: 0xa0ffff, blending: 'additive' })
    .motion({ speed: 0.5 }))
```

Import `connectors` and `particles` from `@vuetrex/vuetrex`. With zero spread the particle centers stay exactly on
the route; a small nonzero spread adds sparkle around it. TabA uses this graph API, with density expressed as
`count: Math.round(route.totalLength * 1000)` and spread configured on the particle source.
For particle-only connections, set `.stroke({ opacity: 0, markerEnd: false })`; a fully transparent stroke allocates
no mesh and cannot occlude particles.

## Optional lifetimes and glow

Continuous flow keeps constant size and opacity by default. Add a positive finite `lifetime` in seconds to repeat
fade/shrink cycles from stable birth positions. Lifetimes can be constants, parameters, or per-particle fields.
Slots begin staggered in steady state; `count` is fixed capacity, and renewal rate is the sum of `1 / lifetime`.

```ts
const sparks = particles.path(route.points, { count: 240, interpolation: 'linear', spread: 0.035 })
  .motion({ speed: 0.5, lifetime: 8, travel: 'segment' })
  .appearance({ shape: 'glow', size: 0.06, color: 0xa0ffff })
```

Omit `travel` for full-route motion with wrapping. `travel: 'segment'` requires a linear path and a lifetime: each slot
moves from its birth position toward its segment endpoint, then stays hidden until its next birth. Negative speed
travels toward the upstream endpoint; vertical segments behave the same way. Hidden particles cannot be picked.
`shape: 'glow'` adds a bright core and soft halo independently of lifetime or travel.

Clouds support lifetimes too. Each birth resets velocity and force simulation to the slot's stable birth state.
Large clock jumps restart at the latest birth and integrate its remaining age within a bounded step budget.
Connector automatic GPU motion supports lifetime and segment travel; frames still update only the clock uniform.
Numeric speed/lifetime updates keep existing buffers and routes when capacity and other descriptors stay compatible.

Removing a lifetime-enabled connector flow while its host remains mounted stops new births and lets current lives
finish on the frozen route. Draining output cannot be picked and does not affect layout bounds. Reintroducing its key,
replacing the record, or unmounting its owner disposes old resources immediately.

## Clouds around scene objects

A cloud target can be a local `[x, y, z]` position or the ID of another Vuetrex node. Named targets are resolved every
frame, so the cloud follows a moving object. With `radius: 'bounds'`, the cloud derives its ellipsoid from that object's
current bounds.

```ts
const databaseHalo = particles.cloud('database', {
  count: 420,
  radius: 'bounds',
  distribution: 'surface',
  seed: 'database-halo',
})
  .appearance({ color: 0x4c7fb2, size: 0.06, opacity: 0.5 })
  .motion({
    turbulence: 0.035,
    turbulenceScale: 1.8,
    orbit: { axis: [0, 1, 0], speed: 0.18 },
  })
```

Use `particles.clouds()` for several targets with independent keys, items, and radii. Cloud shapes are `sphere` and
`box`; distribution can fill the volume or stay on the surface.

## Basic forces

`.simulate()` enables stateful motion. The CPU backend supports gravity, attractors, vortices, drag, and a bounded
per-frame integration step.

```ts
const orbiting = particles.cloud('gateway', { count: 260, radius: 1.2 })
  .motion({ velocity: ({ random }) => [0, random * 0.08, 0] })
  .simulate({
    backend: 'auto',
    drag: 0.08,
    maxDelta: 0.04,
    forces: [
      { type: 'attractor', target: 'gateway', strength: 0.16, radius: 3 },
      { type: 'vortex', center: 'gateway', axis: [0, 1, 0], strength: 0.28, radius: 3 },
    ],
  })
```

For standalone `<vx-particles>`, `auto` selects the built-in CPU backend. Connector `.flow()` output automatically
uses GPU-evaluated motion for linear paths with speed, spread, and optional lifetime/segment travel. A static route texture preserves full XYZ segments,
constant travel speed, sharp corners, closed paths, and wrapping; frames update only a clock uniform. Appearance fields,
fog, and selected bloom are retained. Picking evaluates current positions on demand, and bounds conservatively cover
the entire path plus spread.

Explicit smoothing, velocity offsets, turbulence, orbit, stateful simulation, and paths exceeding 65,535 input vertices
continue on the CPU. A joined flow can use GPU paths alongside CPU emitters. Explicit `backend: 'cpu'` or a registered
backend takes precedence for the entire joined program. CPU simulation is intended for modest effects, not hundreds
of thousands of stateful particles.

## FBO and custom GPU backends

The graph does not expose render textures, texel layouts, or shader passes. Those belong to an execution backend. This
keeps authored effects portable: an FBO backend can interpret the same emitters, fields, motion, and force declarations
without changing components.

Register a backend once, then select it in a graph:

```ts
import { registerParticleBackend } from '@vuetrex/vuetrex'

registerParticleBackend('fbo', (program, context) => new MyFboParticleBackend(program, context))

const largeMetricField = source.simulate({ backend: 'fbo' })
```

A backend owns one Three.js `object`, implements `update()`, reports local bounds and particle hits, and disposes its
GPU resources. Custom backends must implement authored `lifetime`, `travel`, and `glow` descriptors or report unsupported
behavior. They can implement `reconcile(program, context)` for compatible in-place updates and `retire(timeSeconds)`
to stop births and return the final death time; without retirement support, removed output is disposed immediately.
The built-in backend includes the connector path optimization above; `cpu` remains the only built-in
explicit backend name; requesting an unregistered backend fails with an actionable error rather
than silently falling back.

## Reusable effects and composition

`defineParticles()` packages a parametrized effect. `defineParticleOutputs()` exposes several named sources. Module
outputs remain ordinary `ParticleSource` values, so all fluent methods remain available.

```ts
import { defineParticles, particles } from '@vuetrex/vuetrex'

const halo = defineParticles<{ target: string; color: number }>('halo', p =>
  particles.cloud(p.target, { count: 240, radius: 'bounds' })
    .appearance({ color: p.color, size: particles.param('size', 0.06) })
    .motion({ turbulence: 0.03 }),
)

const effects = halo({ target: 'api', color: 0x4c7fb2 })
  .join(halo({ target: 'worker', color: 0x2a5cb2 }))
  .named('service-halos')
```

Pass parameter values without rebuilding the graph:

```vue
<vx-particles
  :graph="effects"
  :parameters="{ size: selected ? 0.1 : 0.06 }"
  :paused="paused"
  :time-scale="1"
  :interactive="false"
/>
```

Available fluent methods are `appearance`, `motion`, `simulate`, `named`, `join`, and `pipe`. Their functional forms
are available on the `particles` namespace.

Particle systems are non-interactive by default so a dense cloud does not steal pointer hits from diagram objects.
Set `interactive` to receive node events and expose the hit particle as `event.vxInstance`.
