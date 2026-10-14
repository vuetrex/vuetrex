---
title: Optional particle lifetimes
description: A small extension that restores aging, segment travel, and glowing cores within the particle pipeline.
---

# Optional particle lifetimes

Status: implemented. The built-in CPU and automatic connector GPU backends support these options.

Keep continuous route flow as the default. Restore the useful old behavior through three options on existing operators:

```ts
particles.path(route.points, { count: 240, spread: 0.035 })
  .motion({ speed: 0.5, lifetime: 8, travel: 'segment' })
  .appearance({ shape: 'glow', size: 0.06, color: 0xa0ffff })
```

Omit `lifetime` for today's constant-size, constant-opacity flow. Omit `travel` for full-route traversal. Choose `glow` independently of either motion option. No legacy mode, new operator, or second backend is needed.

## Public contract

| Addition | Type | Behavior |
|---|---|---|
| Motion `lifetime` | `ParticleField<number, Item>` | Positive finite seconds per repeating life; omission disables aging. Invalid values fail validation. |
| Motion `travel` | `ParticleValue<'path' \| 'segment'>` | Default `path`. `segment` selects a birth segment and hides the particle after reaching its end. Path sources only. |
| Appearance `shape: 'glow'` | Extend existing shape union | Old bright-core/soft-halo profile, multiplied by authored opacity and optional life fade. |

`segment` requires a lifetime and linear interpolation. Reject incompatible authoring rather than silently changing it. Lifetime also works on clouds, including CPU simulation; segment travel does not. Functional and fluent forms remain equivalent.

## One clock, fixed slots

Keep `count` as allocated particle capacity. Resolve lifetime, seed, birth position, and direction once per slot. Stagger birth times evenly or deterministically at random using the existing distribution setting. Begin in steady state, without an empty warm-up period.

For lifetime `L` and slot offset `o`, compute `age = mod(time + o, L)` and `lifeLeft = 1 - age / L`. Each cycle resets motion to the slot's birth state. Birth positions are stable across cycles; fresh random spawning is outside this proposal. The nominal renewal rate is the sum of `1 / L` across slots, independent of frame rate.

- **Path travel:** advance from the existing birth phase by signed speed times age, retaining route wrapping. Lifetime adds a visible fade/shrink cycle.
- **Segment travel:** select a birth position by distance along the route, record its segment and tangent, and advance within that segment. Hide at the downstream endpoint for positive speed, upstream for negative speed, until the next life. Vertical segments use distance along the tangent, avoiding the old X/Z clamp.
- **Clouds:** reset velocity, simulation offset, and simulation velocity at each birth. Force integration splits steps at life boundaries; a large clock jump resets at the latest birth and integrates only its remaining age within the existing step budget.

Multiply point size by `lifeLeft`; multiply opacity by the old fade expression:
`smoothstep(0, 0.12, lifeLeft) * min(1, lifeLeft * 6)`.
Hide expired/endpoint-stopped particles explicitly; minimum point-size clamping must not leave visible dots. Picking excludes hidden particles and samples the same age and position as rendering.

The glow profile reuses the old core and halo equations. Keep current fog, tone mapping, color-space conversion, and selected bloom. Bloom replacement must preserve shape coverage and lifetime opacity; it must not depend on matching one output statement's text.

## Realization

Extend compiled motion/appearance descriptors; keep GPU resources backend-owned. Add a small optional `lifetime.glsl` helper and a glow branch to the existing fragment shader. Segment motion uses static birth position, tangent, and distance-to-end attributes; full-route motion retains the route texture. Lifetime-enabled GPU frames still change only the clock uniform.

Share a pure age/visibility calculation between CPU updates and CPU picking. Extend GPU eligibility to the new analytic options; unsupported turbulence, orbit, and force combinations retain CPU execution. Explicit backend selection keeps its current precedence. Custom backends must implement these descriptors or report unsupported behavior.

Numeric lifetime/speed changes rewrite attributes without rebuilding geometry or routes. Travel/shape changes may change the shader variant and batch assignment. Keep the current batching model; a shared route atlas/pool is a separate measured optimization.

## Removal and ownership

For lifetime-enabled connector records removed while their host remains mounted, stop future births and let the current lives finish against a frozen route. Retain the backend until its last scheduled death, bounded by its maximum lifetime. Continuous records retain immediate removal.

Retired batches cannot be picked or affect layout bounds. Reintroducing the same key disposes its retired batch before creating its active replacement. Owner unmount, stage destruction, and record replacement dispose immediately; they never leave a deferred cleanup task behind. One existing bridge frame subscription advances both active and retiring batches and stops when both are empty.

## Scope and verification

This restores fading, shrinking, glowing cores, segment-local travel, and bounded draining. It deliberately does not reproduce frame-dependent spawning, old size constants, or the shared legacy ring buffer.

The implementation includes lifetime/glow, full-route and segment travel, and connector retirement. Verification covers defaults are unchanged; functional/fluent equivalence; deterministic age and reverse/vertical motion; CPU/GPU image parity at births, deaths, and endpoints; hidden-particle picking; bloom opacity; stable buffers under numeric updates; and disposal on retirement, replacement, and unmount.
