---
title: Composer design notes
description: Contributor notes for composer limitations and possible future work.
outline: deep
---

# Composer design notes

This page is for contributors. For supported authoring APIs, use the [composer guide](/guide/composer) and
[composer reference](/api/composer).

Bloom, ambient occlusion, grading, vignette, annotation protection, antialiasing, screen emission controls, and custom
pass factories are implemented. They are current features, not proposals.

## Current boundaries

The built-in composer does not expose depth of field, LUTs, tone-mapping selection, or selection outlines.
Unknown options are rejected. Applications can supply their own effects through [custom passes](/api/composer#custom-passes).
The output pass follows the renderer's tone-mapping policy; it is not an authorable composer tone-mapping selector.

Selected bloom uses one shared blur. Its gain can vary by contribution, but there is no per-node blur radius or named
bloom-group API. Geometry, instances, and particles use whole-host membership rather than per-instance emission masks.

## Possible future work

These are design questions, not supported options or delivery commitments. No proposed component props are documented
here as usable code.

| Area | Question to resolve before adding an API |
| --- | --- |
| Focus-aware depth of field | How should a selected world-space anchor determine focus while preserving readable context and reduced-effects behavior? |
| Multiple bloom groups | Can a bounded pass and memory budget support different halo radii without allocating a pipeline per node? |
| Per-instance emission | How can membership vary inside a GPU batch while retaining keyed identity and efficient updates? |
| Reflected selected bloom | How should reflection buffers carry emitter membership without marking the entire floor as an emitter? |
| Exact display-space screen colors | How should untonemapped screens compose with world depth, reflections, and protected annotations? |

Changes should retain the existing separation between pure option resolution, stage-owned postprocessing resources,
and render-contribution adapters. See [Architecture](/architecture#optional-postprocessing).

## Historical design

The [archived composer design](https://github.com/vuetrex/vuetrex/blob/develop/docs/superpowers/specs/2026-10-02-composer-and-visual-styles-design.md)
preserves the original motivation, implementation sequence, and acceptance cases. It mixes earlier proposals with
implemented behavior and is excluded from the published documentation. Use the guide and API reference for current contracts.
