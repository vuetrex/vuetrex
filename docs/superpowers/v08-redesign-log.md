# Documentation redesign log · 2026-12-21

Branch `docs/v0.8-redesign` in the isolated clone. Develop at `0ab491d` contains the scoped package and lighting merge. The original checkout's protected Git metadata prevented branch creation there. A local clone kept the work independent. The original checkout gained staged and unstaged changes during the session. Leave those intact and compare before any integration. The three existing December 15 planning files were local inputs and are excluded from the delivery patch.

Paths in this ledger start at the repository root. [Verification and screenshots](../../review/README.md).

| Task | Owner and files | Status and evidence | Next action |
|---|---|---|---|
| D01 | Lead, review/before, inventory.md, routes.json | Audited original examples, site map, source, smoke tests and comparison sites | Keep recorded baseline unchanged |
| D02 | Visual, docs/.vitepress/styles, ExampleTabs.vue, controls.css, materials and LightingScene | Rendered workshops 4–9 and demos A/E. Scores in review/visual.md | Check phone touch targets on hardware |
| D03 | Scene, CityBlockScene.vue, cityBlock.ts, BasicScene, Building, BlockScene, Cafe3D, BotanicalScene and InstancesScene | Pilot shared before expansion. Three skyline treatments, two returns and final pass. Unit tests in test/unit/verify-city-example.spec.ts and verify-botanical-examples.spec.ts | Preserve fixed overview through future edits |
| D04 | Teaching, README, guide, examples articles, navigation, layouts, live metrics and recursion | First scene through advanced chapters. Equipment tests and 244 preserved anchors | Time the learning path with a first-time user |
| D05 | API, docs/api, agents.md, troubleshooting.md, Roof, scripts/docs-index.mjs | Packed declarations and compiler checked. Machine guidance generated, references verified | Regenerate on any package version or public contract change |
| D06 | Lead, config.js, theme registration, LiveExample, SceneGallery, gallery.js, connector studies, simulation, colony tests and previews | 21 gallery routes, fallback, controls, source downloads and production path checked | Repeat capture for changed scenes |
| D07 | Independent QA, review/qa* and browser.cjs | Packed, browser, lifecycle, strict and adjacent CI probes. See review/qa.md | Rerun HTTP tests outside sandbox and real-GPU checks. No approved visual baseline |
| D08 | Two fresh consumers, review/qa-blind.md | Eight tasks per condition, then directed repairs and new contrast guidance | Expand sample for release claims |
| D09 | Lead, review/README.md, deployment.md, check-links.py, logs | Local build and artifact review complete. External release pending | Use clean base for patch review and preserve other working trees |

## Decision ledger

Documentation and tests authorized by the original request. No runtime, compiler, dependency or public metadata change made. [A1 r1 and A2 r1](../../review/proposals.md) await separate explicit decisions. B1–B4 deferred. No approvals or declines recorded. No publication, deployment, remote update, CI baseline approval or integration into develop authorized.

## Resume

Start with the [verification table](../../review/README.md). The original working tree has its own changes. Apply the handoff patch only to a clean branch based on the recorded commit. Run the package build before generator checks. Refresh the consumer using the pack script, then run the browser, directed interaction and gallery checks. Avoid concurrent builds while a browser reads the output. Retain failure evidence and rerun changed cases. Link any future decision to its specific proposal revision.
