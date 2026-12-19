# Filigree · Workshop 8

Run the root dev server with `pnpm dev` and open `/workshops/workshop8/`. Drag to orbit, scroll to zoom, and raise **Breeze** to sway the outer twigs and leaves. **Reset view** restores the original close crop after orbiting or zooming.

The seeded crown has eight generations of tapering shoots. Long side leaders fork near their tips, with shorter sprays directly on the spine. Companion strands spiral away from thicker limbs and rejoin them at the forks. The generator batches the bark into one indexed mesh and the sparse folded leaves into another.

The lighting uses Vuetrex's directional key and fill. The soft olive background is a workshop-owned shader on an enclosing sphere.

Standalone build and type check:

```sh
pnpm exec vite build --config workshops/workshop8/vite.config.mts
pnpm exec vue-tsc --noEmit -p workshops/workshop8/tsconfig.json
```
