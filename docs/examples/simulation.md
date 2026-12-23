---
title: Seed a colony
description: Run a three-state cellular automaton in Vue and render its evolving surface with keyed instances.
---

# Seed a colony

Click a tile to send a pulse across the plate. Vermilion towers are firing, teal tiles are cooling
and the low graphite tiles are ready to fire. Pause and step through a collision.

<LiveExample name="SimulationScene" title="Brian’s Brain · a cellular automaton" />

## What moves the wave?

Each tick reads the last generation. A resting tile fires if exactly two of its eight neighbours
were firing. Firing tiles cool for one tick, then return to rest. The opposite edges are connected,
so a wave leaving the left edge returns from the right.

<<< ./src/colony.ts#rule{ts}

Try changing the condition to three neighbours. Reset to compare the same starting pattern.
A click inserts two adjacent firing tiles. The resulting wave depends on the cells already around them.

## Turn state into a surface

The simulation owns one number per cell. Vue observes each tile’s phase.
The instance encoding reads that number for height and colour. The renderer keeps the same keys
while the wave travels. The camera frames the whole plate even as the towers change height.

<<< ./src/SimulationScene.vue#encode{ts}

Open **Show complete source** and save both files together in the [starter project](/guide/).
Use `SimulationScene.vue` as `App.vue`. The timer starts paused with reduced motion.

**Common mistake.** Updating the same array while reading neighbours makes the result depend on
scan direction. Compute the whole generation first, then copy it to the reactive cells.

Next, [inspect how keyed instances survive a sort](/guide/large-scenes).
