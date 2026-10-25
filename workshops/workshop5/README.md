# Workshop 5 — Quiet machinery

Run `pnpm dev:demos` and open `/workshops/workshop5/`, or follow Workshop5 from the development hub.

Build a standalone teaser with `pnpm build:teaser`. Deploy the contents of `dist-teaser/` to any static host; `index.html` is the entry point. The build bundles the current local Vuetrex source, Vue, and Three.js, uses minified assets with relative URLs, and leaves the library's `dist/` output untouched. No npm publication is required. Run `pnpm preview:teaser` to check the production build at `http://127.0.0.1:5175/`.

A monochrome field instrument board inspired by the supplied reference: ivory chassis, black instrument wells, fine circular scales, a branching silver tree, and sweeping carbon cable fans. Plan is the initial near-vertical view; Relief reveals the tree, cable crossings, raised dial, and shallow panel construction. Click a panel or footer slider to smoothly focus it; Overview restores the full board. Drag to orbit and scroll to zoom.

- `App.vue` owns scene placement, material channels, lighting, and postprocessing. Instruments are static design fixtures; live metrics and animation can be added later.
- `surfaces.ts` holds keyed instrument records and Canvas 2D display surfaces for labels, charts, and dial engraving. These are real Vuetrex display walls, positioned horizontally in the scene.
- `geometry.ts` authors immutable procedural graphs for cable bundles, tendrils, terminal beads, routing traces, and the raised dial. Repeated ticks and terminal beads share prototypes. `tree.ts` supplies the workshop's silver miniature: seeded asymmetric branching, curved tapered limbs, small petioles, progressively smaller tip leaves, and terminal buds, using two shared prototypes.
- `SoftBox.ts` supplies a fixed rounded casing through the supported `MeshNode` extension, scoped to this scene's `vx-box` element. Vuetrex owns geometry, material, texture, and composer cleanup.

Lighting uses neutral key/fill and a studio environment. Ambient occlusion emphasizes contact, grayscale grading unifies the materials, and restrained vignette frames the board. Bloom and floor reflections are disabled.

On load, a two-second entrance staggers panel movement, tree growth, dial rotation, and cable fans unfolding from their roots. Replay restarts it. The cable graph stays immutable: reactive parameters update instance transforms without rebuilding tube topology. The animation respects reduced-motion preferences and cancels its tween and pending frame on unmount.

Validation:

```sh
pnpm exec vue-tsc --noEmit -p workshops/workshop5/tsconfig.json
pnpm exec vitest run workshops/workshop5/geometry.spec.ts workshops/workshop5/tree.spec.ts
```
