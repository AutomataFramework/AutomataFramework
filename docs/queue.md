# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

**Now** — Game helpers (10a) merged across Framework, Examples and Site preview with **Game rules** and **Little helpers**. Framework also merged `10-skills` (Units 1–3, all 13 core examples), Safe start (`10-safe`) and the pre-launch UI and test fixes (`10c-key`, `10-stick`, `10a-u`, `10c-pb`, `10c-long`, `10a-pp`, `10-cue`, `10c-menu`, `10-dq`). The `10-skills` starter-change check (S10s-2) merged in #277 and its paid `fresh-agent.yml` verification passed with `runs=5`: Claude made the change in 4 of 5 runs, OpenCode in 5 of 5, and the game's check passed after all ten. The `10-safe` Portuguese button fix merged in #278. The owner approved the Multiplayer (10b) spec and multi-screen mockup, and the independent design review passed. `L-1a` (#279), `O-1a` Core rollback (#280) and `O-1a` Colyseus `packages/rooms` (#282) are merged. Framework merged `L-1b` (local shell UI and tools) in #285 and #286. Next are Framework `O-1b` (online shell UI and rooms) and Examples `L-2` ("Play together") once the `L-1b` preview packages publish.

**Approved** — Core steps 1 through 10 and screen fill (10c). The [approval record](superpowers/history.md) and [core rows](superpowers/roadmap-details.md#core) retain earlier reviews and open follow-ups. The core examples are still in preview.

## Order after cleanup

**Before 10a** — Examples #108 merged with Framework pinned to `0.0.1-preview.237.sha-a9ddddc`. Checks confirmed the touch button arc (#249) and full-screen slow-device notices (#250). The panes in Change it live and One more episode passed upright and sideways checks. The controls strip stayed visible in full screen. See the [screen fill follow-ups](superpowers/roadmap-details.md#screen-fill).

1. **[10a — Game helpers](superpowers/roadmap-details.md#game-helpers)** merged in Framework #242, #250, #257, #258, #266 and #271. **Game rules** merged in Examples #110 and Site preview #189. **Little helpers** merged in Examples #111 and Site preview #190. The slice-end walkthrough (`10a-w`), design review (`10a-d`) and owner's real-device walk (`10a-o`) remain.
2. **[10b — Multiplayer](superpowers/roadmap-details.md#multiplayer)** has an owner-approved [spec](superpowers/specs/2026-12-17-step-10b-multiplayer-design.md) and multi-screen mockup for separate examples, first local couch play and then online rollback with Colyseus. Framework merged the Core `O1` creation-order fix (#270), `L-1a` core seats (#279), `O-1a` Core rollback (#280) and `O-1a` Colyseus `packages/rooms` (#282). Framework merged `L-1b` (local shell UI and tools) in #285 and #286. Framework `O-1b` is next for the online shell UI and rooms, including `onlineTooManyTries` and the same-browser guards. Examples builds "Play together" (`L-2`) once the `L-1b` preview packages publish and "Play online" (`O-2`) once the `O-1b` preview packages publish. Each example gets its own Site row. Ask the owner before spending money.
3. **[CG — Publish the core examples](superpowers/roadmap-details.md#core-launch)** together. Framework merged `10-skills` Units 1–3 in #268, expanded `find-an-example` to all 13 core examples in #275 and merged S10s-2 in #277. The paid `fresh-agent.yml` verification passed with `runs=5`. Framework merged `10-safe` in #273 and its Portuguese button fix in #278. Finish 10b and the core reviews, including real-device approvals. Examples merged the `10-skills` index test (S10s-3) in Examples #114. The owner must approve each further paid run, then explicitly approve deployment.
4. **[14 → 14a → 14b — Game systems](superpowers/roadmap-details.md#game-systems)** follow the live core launch. Build interactions and fair play, then menus and game screens, then story. Give each feature a playable example.
5. **[Pre-15 — Audit](superpowers/roadmap-details.md#3d)** follows 14b. Review the 3D design and record which findings must be fixed before each step. Keep private implementation details out of public findings.
6. **[15 onward — 3D](superpowers/roadmap-details.md#3d)** starts with smooth drawing (8-i), rendering and scenes. The scene format (15-scene) requires both Pre-15 and [9-data](superpowers/roadmap-details.md#core). Add figures, physics, worlds, cameras and cutscenes in order. Build the public test game last (21). [Later work](superpowers/roadmap-details.md#after-3d) stays separate.

<a name="2d-batch-pre-11-to-13a-and-14c-parked"></a>

The [2D roadmap](superpowers/roadmap-details.md#2d-archive) is historical. Leave existing packages in place. Dormant 2D examples require no work and block no step.

## What counts as done

For each active feature, merge the implementation, a small playable public example with a readme, its Site preview and feature map updates. Keep the checks green. Review new screens as mockups first. Test gameplay on small phone, tablet and computer, including supported orientations, touch, keyboard, mouse, gamepad and accessibility checks. Keep the visual review, real-device approval and follow-up tests in the linked rows. Preview approval does not authorize deployment.

## Game features in code and in editors

From step 15, alternate between a real private game and its editor tools. Keep the public examples for every feature.

1. Build a playable part of the game in code.
2. Play the scene and identify what the creator needs to control by hand.
3. Add only that editing capability.
4. Return to the same game scene, make the edit, reload and verify it in play. Repeat with the next playable part.

The game never needs an editor package or an editor build step.

Framework owns the public API, versioned JSON, runtime behavior, saves and replay. Run identical inputs through code alone, hand-written JSON and, when available, editor output. Compare behavior after save, reload and replay. Editors own selection, controls, undo and draft recovery. Use TOML only for local editor settings.

<a name="stage-2-editor-foundations"></a>

Before World ships, pass the [S2-world checks](superpowers/roadmap-details.md#world) on one 3D scene shared by plan, 3D and camera views. Design editing for touch on landscape tablets first and for computers. Landscape phones are optional for editing. Allow free placement and show measured gaps without automatic snapping.

## Reference

See [infrastructure](superpowers/roadmap-details.md#infrastructure) for cross-cutting work, [full stack integration](superpowers/roadmap-details.md#full-stack-integration) for completed foundations and the [archive](superpowers/roadmap-details.md#archive) for previous plans.
