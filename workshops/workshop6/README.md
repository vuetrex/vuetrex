# Workshop 6 — LACUNA

A living-matter observatory: 3,136 articulated ceramic scales wrapped around a folded torus. Turquoise and ember light mark chemical activity. A Gray–Scott reaction–diffusion simulation generates the pattern; damped springs translate concentration into mechanical relief.

![LACUNA with two pacemakers, interacting excitation fronts, and persistent violet mineral ridges.](./preview.png)

## Run

Requires Node 24+ and pnpm. From the repository root:

```sh
pnpm dev:demos
```

Open **http://localhost:5173/workshops/workshop6/**.

Build a standalone static version from current local source, without publishing Vuetrex:

```sh
pnpm exec vite build --config workshops/workshop6/vite.config.mts
pnpm exec vite preview --config workshops/workshop6/vite.config.mts
```

The build output is `dist-workshop6/`. Its return link points to `/`; host it alongside the workshop gallery or adjust that link for an independent deployment.

## Experiment

- **Click a scale** to imprint a persistent pacemaker; **Imprint a pulse** picks a deterministic location. Each source keeps beating about every seven seconds at 1×, without further interaction.
- **Amber fronts** travel by local excitation rules. Activated cells become refractory for about two seconds, so approaching fronts extinguish on contact. Try two distant touches with rotation stopped.
- **Violet ridges** are permanent mineral deposits left where fronts cross active chemistry. They change local feed, kill, and diffusion permeability, and mature deposits can deflect later fronts. The surface accumulates the consequences of your interventions. **Regrow** clears this history.
- **Coral / Labyrinth / Mitosis** change feed and kill rates in the current simulation. Let each run for a minute; these are evolving systems, not instant visual filters.
- **Time dilation** controls chemical integration rate; **Mechanical relief** controls displacement.
- **Hold** freezes chemistry, springs, and specimen rotation. **Regrow** initializes another deterministic seed under the selected chemistry, clearing all pacemakers and deposits.
- Drag to orbit, scroll to zoom, switch between perspective and plan. Slow rotation can be disabled independently.
- **Field notes** explains the model. Reduced-motion preferences start the simulation held, with rotation disabled.

## Model and boundaries

`simulation.ts` owns a pure, deterministic Gray–Scott model plus a local excitable medium and permanent deposition field on a 112 × 28 periodic lattice. An isotropic nine-point stencil uses cardinal weights 0.2, diagonal weights 0.05, center weight −1; diffusion coefficients are 1 and 0.5. One bounded Euler step advances chemical time by one unit. Excitation advances every eight chemical steps. A front activates resting cardinal neighbors (or a sufficient combination of diagonal neighbors), then each cell passes through a 24-tick refractory cycle. Pacemakers restart every 80 ticks. Deposits accumulate only where a front encounters chemical B above 0.12. They never decay; regrow is the reset. Symmetric permeability weights impede diffusion across deposit gradients, and deposits also shift local feed/kill rates. This is an artistic extension of Gray–Scott, not the unmodified model. Real elapsed time accumulates fixed chemical steps, with a catch-up cap so background-tab resumes do not cause a spiral of work.

`observatory.ts` implements Vuetrex's public `ParticleBackend` contract, registered locally by `App.vue`. One immutable `ParticleSource` and one `<vx-particles>` host own two instanced batches with stable scale indices. Live controls never rebuild the graph or allocate per-scale hosts. All authored Three.js resources remain inside the backend and are disposed when the particle host unmounts. Telemetry is sampled at roughly 3 Hz; it does not trigger simulation graph updates.

The shell's three-lobed geometry is designed. Chemical concentration, excitation fronts, deposited ridges, color, and spring motion evolve. Geometry follows a fixed-connectivity shell; scales do not detach or mechanically push each other. This is an artistic chemical/mechanical simulation, not a biological or load-bearing architecture model. Chemistry is evaluated in periodic parameter space, rather than with the metric of the deformed surface.

## Verify

```sh
pnpm exec vitest run workshops/workshop6/simulation.spec.ts
pnpm exec vue-tsc --noEmit -p workshops/workshop6/tsconfig.json
pnpm exec vite build --config workshops/workshop6/vite.config.mts
```
