---
title: Vuetrex for coding agents
description: Choose a scene representation, generate a working Vue component and verify it against the installed package.
---

<script setup>
import { withBase } from 'vitepress'
</script>

# Vuetrex for coding agents

Start with [llms.txt](/llms.txt) for tasks and complete example files. Read [api.json](/api.json)
for the package version, exports, compiler entry, element inputs and graph operators.
Compare the installed package with the manifest before using a symbol. A pre-release
checkout and a published version can differ even when they share a version number.

## Set up one scene

1. Use a Vue 3 + Vite app, Node 24+ and pnpm. Follow [installation](/guide/#install-the-library)
   for the matching `@vuetrex/vuetrex` version and required Vue, Three.js and GSAP peers.
   For a build ahead of npm, use the [matching tarball](/migration#test-a-local-build).
2. In the existing Vite Vue plugin, set `template.compilerOptions.isCustomElement` to
   `isVuetrexElement` from `@vuetrex/vuetrex/compiler`. Copy the [exact configuration](/guide/#tell-vue-which-tags-are-scene-elements).
   Restart Vite. Import `Vuetrex` locally from the package root in each scene.
3. Start with <a :href="withBase('/source/BasicScene.vue')" download>BasicScene.vue</a> as `src/App.vue`. Put HTML, sliders
   and buttons outside the scene. Use CSS units for the root height and numeric world units
   inside. Mount on the client when using SSR.
4. Turn on `vueCompilerOptions.strictTemplates` in the app's TypeScript configuration.
   The package root supplies built-in tag types. The runtime still needs the Vite predicate.

## Choose the smallest working representation

| If the application needs… | Use | Start from |
| --- | --- | --- |
| Individual buildings with click, reorder and focus | A Vue component per keyed record. Give its spatial root an explicit ID. | [Component and parent](/guide/buildings) |
| Fixed parts that move between layouts | Change `vx-group` layout or animate explicit placements between destination layouts. | [Layout](/guide/layouts) |
| Many copies of one prototype | `vx-instances` with stable `key-by`. Read `event.vxInstance?.id` on a hit. | [Instances](/guide/large-scenes) |
| Branches, leaves or a generated city | Immutable `geo` sources and `vx-geometry`. Each host gets one spatial ID. | [Procedural geometry](/guide/procedural-geometry) |
| A permanent dependency | A keyed `vx-edge` directly under a source with an ID. | [Local edge](/api/graphs#connectors) |
| Live links with moving requests | Map records with `connectors.edges`. In `.flow()`, use `particles.path(route.points, …)`. | [Traffic](/guide/particles) |
| An independent path or cloud | `particles` source and `vx-particles`. | [Particle operators](/api/graphs#particles) |
| Studio lighting and surface changes | Bind the parts of `studioLook('porcelain')` to individual declarations. | [Lighting](/guide/lighting) |
| A new single-mesh shape | Extend `MeshNode`, share `createElementConfig` between Vite and the runtime, and type the custom tag. | [Pitched roof](/guide/roof) |

Verify the pixels as well as the types. A pickable grid can disappear into the floor.
[Raise the instances on a base](/guide/large-scenes) and check [particle contrast](/guide/particles)
at the intended camera distance. If service names matter, include visible HTML labels or enable
captions on the floor when using the porcelain preset.

**Every `InstanceEncoding<T>` requires both `transform` and `color`.** Return a Three.js `Matrix4` from `transform`. For monochrome pods supply `color: () => 0xffffff` so the shared material keeps its colour. `visible` and `effects` are optional.

In `api.json`, `recipes[name].files` gives the entry component first, followed by its local
dependencies. Copy **all** files into `src/`. Keep sibling filenames intact. The roof example
also requires its [Vite change](/guide/roof#register-the-tag). Raw files are served from
`/docs/source/` on the same site. When testing a local build, use the local origin.

## Generate valid bindings

- Use `runtime` for value imports and `typeExports` for type imports. Check `elements`
  for the exact tag and kebab-case inputs. Entries starting with `@` are event listeners.
  Type names inside signatures can be local aliases. Check the export list before importing.
- Read the [element parent rules](/api/elements) before nesting. Keep one declaration of
  each scene-wide kind. Use `vx-group` or `vx-stack` for visual children. A box is a leaf.
  `VxStylesheet` is a Vue component. There is no built-in `vx-sphere`. For a procedural
  sphere, use `geo.icosphere()` inside a geometry graph.
- Give Vue a stable `:key` and Vuetrex an explicit `:id`. Use captions for human labels.
  Store selected IDs outside the scene and bind `:camera="selected"`. Use `'scene'`
  for overview. An instance hit does not make its item a separate camera or connector target.
- Keep graph structure stable for slider and clock changes. Use a named parameter token
  and a matching key in `:parameters`. Rebuild a computed source when membership changes.
  The [functional and fluent forms](/api/graphs) return new sources. Save the result.
- Supply `settings` and `elements` before mount. Update lighting, materials and camera
  through reactive bindings. Avoid using remounts to apply ordinary changes.
- Return fresh centered geometry and `this.material` from a custom mesh factory.
  Release caller-owned textures, listeners, frame callbacks and timers on unmount.

## Verify the consumer

Run the app's equivalent of these checks from its directory.

```sh
pnpm list @vuetrex/vuetrex vue three gsap
pnpm exec vue-tsc --noEmit -p tsconfig.app.json
pnpm exec vite build
pnpm exec vite preview
```

Open the preview with WebGL enabled. Assert one visible canvas per scene and no unresolved
components, scene errors or failed assets. Exercise the initial state and both ends of each
control. Reverse records while selected and return to overview. For routes, check
[`stage.connectorDiagnostics()`](/api/stage#connections) after layout. Compare bounds
before and after a graph change with `inspectGeometry`.

Test narrow and wide viewports, reduced motion, route changes and remounts. A successful
build alone cannot verify the scene. Report the package version, commands, browser,
observed changes and any unverified behavior. For a failed binding use the
[repair checklist](/troubleshooting) before adding custom code.
