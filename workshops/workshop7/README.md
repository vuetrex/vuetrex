# Workshop 7 — COMMON GROUNDS

A running café operations simulation using Alex's Blender café, unchanged, from `workshops/assets/cafe/`. Customers arrive, order, wait for coffee, collect it, reserve a seat or take it away, and leave. Camera framing uses a fixed snapshot of the café building bounds: arrivals, departures, and shift resets never trigger automatic camera fitting. Perspective/Plan buttons use stage-owned transitions; viewport resizing refits the fixed envelope. The opening scene starts two simulated minutes into a shift; **New shift** resets to opening time.

## Run

Node 24+ and pnpm, from the repository root:

```sh
pnpm dev:demos
```

Open http://127.0.0.1:5173/workshops/workshop7/.

```sh
pnpm exec vite build --config workshops/workshop7/vite.config.mts
pnpm exec vite preview --config workshops/workshop7/vite.config.mts --host 127.0.0.1 --port 5177
pnpm exec vitest run workshops/workshop7
pnpm exec vue-tsc --noEmit -p workshops/workshop7/tsconfig.json
```

The standalone build includes all referenced glTF buffers and textures. No library publication is required.

## Experiments

- Increase demand from 1.8 to 4 arrivals/minute. One barista cannot sustain it. Hire a second and watch the backlog clear.
- Admit a group of five. Ordering, preparation, and seating respond at different times.
- Enable machine trouble: preparation takes four times as long. Existing orders retain their progress.
- Try takeaway only. Existing seated customers finish; new customers leave with their drinks.
- Click a customer for their current state, drink, and elapsed time. Pause, switch between 1×/5×/12×, orbit, or inspect the floor plan.

## Model

`simulation.ts` has no Vue or Three.js dependencies. Independent seeded arrival, customer, and dwell-time streams make staffing interventions comparable. Poisson arrivals feed a FIFO register, then a parallel preparation queue, pickup, and eight exclusively reserved seats. Integration uses fixed 100 ms steps independently of rendering. Register service is seven seconds; espresso preparation is 19 seconds and latte 34 seconds (65% latte orders). A barista has one preparation slot. Patience is uniformly 160–340 seconds, including walking time; dwell time is 80–240 seconds. Full seating falls back to takeaway. Revenue is recorded only when coffee is collected: CAD 3.25/espresso, CAD 5.50/latte. These are illustrative assumptions.

A* routes navigate furniture footprints in the imported scene's metre coordinates. Counter footprints account for Blender object rotations. Agents are schematic: they do not avoid one another, animate skeletal limbs, or model party seating. The two-barista model assumes sufficient machine capacity for parallel preparation; it does not simulate individual group heads or steam wands. Group arrivals add five independent customers. The finite room caps active customers at 36; overflow counts as lost demand. Status rings and coat colours encode state; physical cups appear after pickup.

A seeded 20-minute run at 4 arrivals/minute produced:

| Scenario | Arrivals | Coffees collected | Walkouts | Mean time to coffee |
| --- | ---: | ---: | ---: | ---: |
| One barista | 84 | 38 | 29 | 217 s |
| Two baristas | 84 | 73 | 0 | 109 s |
| One barista, machine trouble | 84 | 2 | 64 | 170 s |

Mean time includes only customers who collect coffee: the low trouble-scenario average reflects survivorship, not good service. These are one seeded illustration, not statistical estimates.

## Blender asset review

The supplied export is usable as-is: ~140 KB of geometry buffer, 50 named objects, 14 materials, no missing external resources, recognizable furniture and baked room/menu textures. The eight chair transforms align with the simulation's seats. Original geometry, textures and transforms are preserved.

Recommended improvements, in order:

1. **Add semantic empties.** Use `Entrance`, `Register`, `Pickup`, `Barista01`, `Barista02`, and `Seat01`–`Seat08`. Give seats a forward axis toward their table. Export empties as glTF nodes. Currently these locations are explicit workshop coordinates; a future importer could discover markers instead.
2. **Split `Room` into `Floor`, `WallWest`, and `WallNorth`.** The current mesh joins walls and floor. Separate walls allow view-dependent cutaways, better picking, wall visibility controls, and independent occlusion proxies. Preserve the existing UVs and baked texture.
3. **Add simplified collision meshes or navigation markers.** Use a separate `Collision` collection for counter/table footprints and a walkable floor polygon. Current paths use hand-authored conservative bounds, with no chair or agent collision avoidance.
4. **Clarify material intent.** Room lighting is baked into a base-colour map, then lit again in Three.js. A colour/albedo bake plus separate AO texture would respond more predictably to live lighting. Tables currently have metallic factor 0.5; use 0 for dielectric wood/paint unless deliberately metallic. The glass material has no transmission extension; export a Principled material with glTF-supported transmission if transparent glazing is intended.
5. **Name and reuse resources.** Replace `Table.002` with `ServiceCounter` and the two dining tables with semantic names. Reuse linked chair/cup meshes where practical; the export currently has individual mesh records. Several objects have no assigned glTF material and fall back to the loader's default.
6. **Consider a single `.glb`.** The current external glTF is fully supported, but GLB makes asset transfer and deployment simpler. Retain metre scale, Y-up export, and the current coordinates. `bakeRoom.png` is unreferenced by this export and is not bundled.

## Vuetrex evaluation

| Capability | What this workshop exercises | Finding / boundary |
| --- | --- | --- |
| Reactive semantic instances | Six hosts: bodies, heads, two leg batches, cups, status rings; stable IDs, dynamic arrival/departure. All opt out of parent layout because instance encodings already use café coordinates | Built-in `vx-instances` suffices; no per-customer renderer hosts or custom backend |
| Instance picking | Customer body, head and ring select the same domain ID | Built-in `vxInstance` carries the semantic key |
| Imported scene ownership | Local `CafeAsset` extends spatial `GroupNode`; imported geometry/material/texture sets disposed once | No dedicated public glTF asset node; this local adapter is the principal integration gap |
| Scene services | Explicit camera orbit/timeline, declarative floor, lighting, studio environment, shadows | Camera fits only static building bounds; population updates cannot interrupt it. Viewport resizing retains the selected view. |
| Simulation separation | Pure fixed-step model; sampled snapshots enter the renderer | Simulation rules do not belong in renderer nodes or a particle backend |
| Animation throughput | Transform/color updates at stage cadence; topology retained between population changes | Each snapshot re-encodes instances and invalidates bounds; no performance claim without profiling |
| Imported semantics | Café asset is one spatial host | Named Blender subobjects are not automatically Vuetrex IDs, focus targets, ports, or independent event hosts |
| Cleanup | Stage frame subscription removed, imported resources deduplicated and disposed; late load/unmount handled | Resource disposal regression test included |

The workshop camera adapter uses the existing internal `cameraFrameForBounds` utility with the stage’s default 40° perspective projection; orbit and transition ownership use the public camera controller. Camera regression tests cover repeated arrivals, responsive framing, view changes and cleanup.

No core library changes. This tests the ordinary renderer and instance APIs, rather than hiding the simulation inside a bespoke Three.js particle backend. Future work: generic imported-asset support with marker extraction and object-level identity, optional fixed bounds for moving batches, navigation/collision support, and richer character animation.

## Verification in this environment

Focused simulation and resource ownership tests, workshop typecheck, and standalone Vite build are runnable without a browser. Initial local server startup was denied by the execution sandbox (`listen EPERM` on `127.0.0.1:5173`). Subsequent browser validation against the running server exposed and fixed a workshop layout error: independent instance batches were being placed in separate grid cells. Each batch now disables layout participation, keeping bodies, heads, legs, cups and rings at the same café origin. Perspective and floor-plan views were checked after reloading. Installed project CLI entry points were used directly because pnpm's automatic version switch could not verify its registry downloads in this environment.
