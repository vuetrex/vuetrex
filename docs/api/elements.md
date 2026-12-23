---
title: Scene elements
description: Choose a renderer tag by task, check its parent, then inspect a working binding.
---

# Scene elements

Use `Vuetrex` from `@vuetrex/vuetrex` as the Vue root. Put scene elements in its default slot.
HTML controls live outside the root. A Vue component inside the scene can return a subtree
of scene elements. The tables describe the **rendered parent** after Vue expands components.

Set [the compiler predicate](/guide/#tell-vue-which-tags-are-scene-elements) even when TypeScript
recognizes the tags. The [API manifest](/api.json) lists each built-in tag’s template attributes
and event types. Its signatures describe what the type checker accepts. Follow the links below
for runtime constraints, defaults and lifecycle.

## Scene declarations

Place at most one of each under the root. They take no layout space. Their bindings update the
mounted scene. Removing one releases its configuration. See [lighting and floor defaults](/api/#scene-declarations).

| Tag | Task | Example in the scene |
| --- | --- | --- |
| `vx-camera` | [Fit the scene](/api/stage) | `<vx-camera :direction="[4, 5, 9]" :padding="0.2" />` |
| `vx-lighting` | [Set key and fill](/guide/lighting) | `<vx-lighting :key-intensity="3" shadow-quality="medium" />` |
| `vx-environment` | [Move reflections](/api/#scene-declarations) | `<vx-environment preset="softbox" :rotation="0.5" />` |
| `vx-floor` | [Change the floor](/api/#scene-declarations) | `<vx-floor finish="mirror" :reflection="0.3" />` |
| `vx-composer` | [Apply image effects](/api/composer) | `<vx-composer preset="studio" />` |

Camera padding and floor fades use world units. Environment rotation uses radians. Light angles,
camera orbit azimuth and ring start angles use degrees. Camera durations use seconds.

## Spatial containers

Use under the root or another container. The parent measures children in its local coordinate system.
Supply `:key` for Vue list identity and `:id` for addresses used by focus and connections.
See [layout and placement](/guide/layouts) for sizing and gap rules.

| Tag | Task | Example in the scene |
| --- | --- | --- |
| `vx-group` | [Switch layouts](/api/#containers) | `<vx-group layout="grid"><vx-box /></vx-group>` |
| `vx-row` | [Arrange along X](/guide/layouts) | `<vx-row :gap="0.2"><vx-box /><vx-cylinder /></vx-row>` |
| `vx-layer` | [Arrange along Z](/guide/layouts) | `<vx-layer><vx-box /><vx-box /></vx-layer>` |
| `vx-stack` | [Build upward along Y](/guide/buildings) | `<vx-stack :gap="0"><vx-box /><vx-cylinder /></vx-stack>` |
| `vx-ring` | [Arrange around Y](/guide/layouts) | `<vx-ring><vx-wedge v-for="i in 5" :key="i" /></vx-ring>` |
| `vx-panel` | [Label a group](/api/#panel) | `<vx-panel :lines="['Pump']"><vx-box /></vx-panel>` |

## Spatial leaves

Use under the root or a container. Put visual siblings in a container. Fixed meshes accept
declarations such as ports but cannot contain other meshes. Use world units for dimensions.
Set `anchor="base"` for generated content that should stand on the layout plane.

| Tag | Task | Example in the scene |
| --- | --- | --- |
| `vx-box` | [Make a rounded solid](/api/#shapes) | `<vx-box :size="2" :depth="1" :height="0.7" :bevel="0.04" />` |
| `vx-cylinder` | [Make a round column](/api/#shapes) | `<vx-cylinder :size="0.5" :height="2" />` |
| `vx-wedge` | [Shape a ring segment](/api/#shapes) | `<vx-wedge :thickness="0.2" />` inside a ring |
| `vx-spacer` | [Leave a measured gap](/api/#reserve-empty-space) | `<vx-spacer :width="1.2" />` |
| `vx-display-wall` | [Paint a display](/guide/display-walls) | `<vx-display-wall shape="flat" :surface="{ background: '#335557' }" />` |
| `vx-instances` | [Repeat a prototype](/guide/large-scenes) | `<vx-instances :items="pods" key-by="id" :encoding="encoding" />` |
| `vx-geometry` | [Batch a geometry graph](/api/graphs#geometry) | `<vx-geometry :graph="tower" anchor="base" />` |
| `vx-particles` | [Run an emitter](/api/graphs#particles) | `<vx-particles :graph="stream" :time-scale="0.5" />` |

## Connections

Use an explicit spatial ID for every referenced endpoint. Each key identifies one link in its scope.
For routing, appearance and hit testing see [connector contracts](/api/#connector-graph).

| Tag | Task | Example in the scene |
| --- | --- | --- |
| `vx-connectors` | [Own a network](/api/graphs#connectors) | `<vx-connectors scope="jobs" :graph="requests" />` under the root |
| `vx-edge` | [Declare a relationship](/guide/connections-and-focus) | `<vx-edge key="read" to="db" />` under a named source with explicit ID, or include `from` directly under `vx-connectors` |
| `vx-port` | [Pin an endpoint](/api/#connector-graph) | `<vx-port name="out" face="right" />` directly under its spatial owner with explicit ID |

The [shared stylesheet](/guide/stylesheet-materials) provider `VxStylesheet` is a Vue component
outside the scene. Custom tags such as [`vx-roof`](/guide/roof) require explicit registration.
