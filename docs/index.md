---
layout: page
aside: false
sidebar: false
title: Reactive 3D scenes with Vue and Three.js
description: Raise a skyline with one Vue ref. Build interactive Three.js scenes from Vue components, data and procedural geometry.
---

<script setup>
import { withBase } from 'vitepress'
</script>

<div class="vx-home">
<header class="vx-intro" id="your-system-changed-did-the-diagram">
<p class="vx-kicker">Reactive &amp; Composable Vue · Visually Sophisticated Three.js</p>
<h1>Six buildings. <span>One Vue ref.</span></h1>
<p>Raise the skyline. Watch the cars keep moving.</p>
<div class="vx-start">
<a :href="withBase('/guide/')">Build it from one box →</a>
<a :href="withBase('/examples/')">Explore examples</a>
</div>
</header>

<LiveExample name="CityBlockScene" title="A block in motion" hero />

<div class="vp-doc vx-reading">

## How the slider works {#the-smallest-useful-scene}

Vuetrex turns Vue components into a Three.js scene. The slider writes to one ref, `skyline`.
Here’s the binding from `CityBlockScene.vue`.

<<< ./examples/src/CityBlockScene.vue#skyline{ts}

Only the middle number changes. That's the vertical scale of every building.
The street has its own geometry and the cars run on a separate clock.
[Follow the value into the geometry recipe](/examples/city-block#_3-let-vue-supply-the-changing-values).

## From a component to a city {#grow-only-when-the-problem-grows}

Start with [a box and a slider](/guide/). Turn the box into a [reusable building](/guide/buildings)
and change every roof with one edit. Give the model a light source, then design a roof
with your own [Three.js geometry](/guide/fixed-shape-extensions).

The moving block above takes the next step. It batches repeated parts, so each window can share a
shape without needing a Vue component of its own.

## Choose a path

- **Coming from Vue?** [Build the first scene](/guide/) using `ref`, `v-model` and a bound prop.
- **Coming from Three.js?** [Shape the light](/guide/visual-design#studio-lighting) or [write a custom mesh](/guide/fixed-shape-extensions).
- **Working with data?** [Simulate an outage](/guide/live-data) or [pick individual instances](/guide/large-scenes).
- **Coding with an agent?** [Start with the task index](/agents) for verified tags, recipes and checks.

</div>
</div>
