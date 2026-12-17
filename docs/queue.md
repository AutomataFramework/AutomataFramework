# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

**Now** — Initial cleanup is complete across Framework, Examples, Editors and Site. The preview checks passed. Step 10a is paused for mockup approval.

**Approved** — Core steps 1 through 10 and screen fill (10c). The [approval record](superpowers/history.md) and [core rows](superpowers/roadmap-details.md#core) retain earlier reviews and open follow-ups. The core examples are still in preview.

## Order after cleanup

**Before 10a** — Examples #108 merged with Framework pinned to `0.0.1-preview.237.sha-a9ddddc`. Checks confirmed the touch button arc (#249) and full-screen slow-device notices (#250). The panes in Change it live and One more episode passed upright and sideways checks. The controls strip stayed visible in full screen. See the [screen fill follow-ups](superpowers/roadmap-details.md#screen-fill).

1. **[10a — Game helpers](superpowers/roadmap-details.md#game-helpers)** is partly built. Framework merged the rule manager (`10a-events`) into `main` in #257. Error focus (`10a-ef`) and time formatting (`10a-mm`) followed in #258. The remaining UI helpers, **Little helpers** and a separate **Game rules** example focused on `10a-events` await owner approval of mockups at real device sizes. Ask design questions before Fable writes any new specs. Resume Little helpers from `d205d6d`, the saved head of Examples #101, which closed unmerged. Then finish the Site previews, tests and owner walk.
2. **[10b — Multiplayer](superpowers/roadmap-details.md#multiplayer)** starts after 10a. Finish local join and play first, then online rooms with Colyseus and deterministic rollback. Show each in a public example. Ask the owner before spending money.
3. **[CG — Publish the core examples](superpowers/roadmap-details.md#core-launch)** together only after the core reviews and approvals are complete, `10-skills` and `10-safe` have merged, and the owner explicitly approves deployment.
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
