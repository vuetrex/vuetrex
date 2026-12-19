# Workshop 9 · Scene studies

Run `pnpm dev:demos` at the repository root and open [Scene studies](http://127.0.0.1:5173/workshops/workshop9/). Each study has a URL fragment. Drag the model or focus the viewer and use the arrow keys. **View source** shows the Vue component used in that study.

## A vocabulary for authoring

The common question is **what should survive an edit?** A prompt can describe the change and the invariant together. The last column suggests an observable check for a future tool.

| Study | Example request | What to verify |
| --- | --- | --- |
| [Reactive geometry](studies/Ribbon.vue) | Twist every fin another 15°. | The same three instance batches receive new transforms. |
| [Spatial recipes](studies/Placements.vue) | Arrange the towers on a sphere, facing out. | All twelve tower IDs and floor counts survive. |
| [Semantic connections](studies/Ports.vue) | Raise the hub by one unit. | Nine links still resolve. Their strokes and pulses follow the new paths. |
| [Keyed instances](studies/Instances.vue) | Order cells by load and keep my selection. | The selected record keeps its ID and GPU slot as it moves. |
| [Shared paths](studies/Flow.vue) | Freeze the current in the knot. | Particle positions stop changing. The 72 collars stay in place. |
| [Graph inspection](studies/Inspection.vue) | Show the deepest level under 1,000 boxes. | Depth two produces 400 boxes. Depth three produces 8,000. Both use one prototype. |

The distinguishing feature is the combination of data identity, spatial operators, named relationships and inspectable output in one Vue workflow. The individual visual effects are reproducible in other renderers. For documentation, lead with the operation and show what stays stable alongside what moves.

Cobalt draws attention to the subject of a change. Silver gives it context. Orange marks an individual signal or selection. The shared camera and light rig live in [App.vue](App.vue). The [catalog](catalogue.ts) holds the copy, controls and initial views.

## Verification

From the repository root with Node 24+ and pnpm:

```sh
pnpm exec vitest run workshops/workshop9
pnpm exec vue-tsc --noEmit -p workshops/workshop9
pnpm exec vite build --config workshops/workshop9/vite.config.mts
pnpm exec vite preview --config workshops/workshop9/vite.config.mts --host 127.0.0.1 --port 5179
```

The test mounts the catalog on a single stage with WebGL rendering and the floor texture disabled. It exercises the custom renderer, graph evaluation, scene changes and live controls. Use the preview to check lighting, shadows and pointer interaction.
