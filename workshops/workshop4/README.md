# Workshop 4 — Light Lab

Run `pnpm dev:demos` and open `/workshops/workshop4/`.

Light Lab opens in Porcelain with a higher key light, rotated softboxes and a white mirror floor at 40% reflection. These adjustments are local to the workshop. Graphite uses the standard `studioLook('graphite')` recipe. Switching finishes retains material edits on the three specimens. Reset restores the selected recipe and the original specimens.

- Click a sample or use the focus bar. Overview frames the whole scene.
- Use **Original lighting** to see the previous Workshop 4 rig, floor and composer on the same objects with the camera held fixed. **Show edits** returns to your settings.
- Move the key to place the shadow, then rotate the softbox environment to place reflections. Inspect the bright edge on the ceramic and the continuous strip on the aluminium.
- Toggle **Raised platform** under **Shadows & floor** to compare the deck with direct floor reflections. Graphite starts on the grid and Porcelain starts on the deck.
- Open **Levels** to sample the finished canvas twice a second. The horizontal axis is display luma from 0 to 255. Bar heights use logarithmic counts. Black and White report percentages in the two extreme bins of a downsampled frame. Individual colour channels can clip earlier. Closing the panel stops readback.
- **Composer** exposes quality, antialiasing, bloom, ambient occlusion, grading and vignette. Changing the composer preset resets its overrides. Invalid options retain the last valid preview. Reduced effects may suppress passes.
- **Scene settings** shows the active declaration inputs. See `docs/guide/visual-design.md` for the reusable setup.

Verify with `pnpm exec vue-tsc --noEmit -p workshops/workshop4/tsconfig.json` and `pnpm exec vitest run test/unit/verify-{composer,live-lighting,scene-declarations,geometry}.spec.ts`.
