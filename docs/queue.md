# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

**Now** — [Step 15](superpowers/roadmap-details.md#3d) starts with the [M1 spec #351](https://github.com/AutomataFramework/AutomataFramework/pull/351). Steps 14a and 14b and the Pre-15 cleanup are complete. Site Revival is complete (SR-1 through SR-4, AutomataFrameworkSite #201–#205).

**Owner gates** — The owner still needs to publish `@automataframework/extensions` once and configure its npm Trusted Publisher, run the live `site.yml` production deployment, decide what to do with stored waitlist sign-ups and playtest on physical devices.

**Approved** — Core steps 1 through 10 and screen fill (10c). The [approval record](superpowers/history.md) and [core rows](superpowers/roadmap-details.md#core) retain earlier reviews and open follow-ups.

## Order after cleanup

**Before 10a** — Examples #108 merged with Framework pinned to `0.0.1-preview.237.sha-a9ddddc`. Checks confirmed the touch button arc (#249) and full-screen slow-device notices (#250). The panes in Change it live and One more episode passed upright and sideways checks. The controls strip stayed visible in full screen. See the [screen fill follow-ups](superpowers/roadmap-details.md#screen-fill).

1. **[10a — Game helpers](superpowers/roadmap-details.md#game-helpers)** merged in Framework #242, #250, #257, #258, #266 and #271. **Game rules** merged in Examples #110 and Site preview #189. **Little helpers** merged in Examples #111 and Site preview #190. The slice-end walkthrough (`10a-w`), design review (`10a-d`) and owner's real-device walk (`10a-o`) remain.
2. **[10b — Multiplayer](superpowers/roadmap-details.md#multiplayer)** — Complete (`L-1a` through `L-3` and `O-1a` through `O-3`). **Play together** merged in Examples #118 and Site #197. **Play online** merged in Examples #119–121. AutomataFrameworkSite #198 (`O-3`) merged at `3df600a`. The `ci` run `50448293215` passed. The owner confirmed that the physical-device walk passed and skipped `O-deploy` for now. The Site keeps the zero-cost same-browser demo. See the [multiplayer spec](superpowers/specs/2026-12-17-step-10b-multiplayer-design.md#units) for the unit history.
3. **[CG — Publish the core examples](superpowers/roadmap-details.md#core-launch)** — **LIVE** at https://automataframework.com. The `site.yml` run `50449115035` deployed `3df600a`. All 15 core examples were verified live. Framework merged `10-skills` Units 1–3 in #268, expanded `find-an-example` to all 13 core examples in #275 and merged S10s-2 in #277. The paid `fresh-agent.yml` verification passed with `runs=5`. Framework merged `10-safe` in #273 and its Portuguese button fix in #278. Examples merged the `10-skills` index test (S10s-3) in #114. The owner must approve each further paid run.
4. **[14 → 14a → 14b — Game systems](superpowers/roadmap-details.md#game-systems)** are complete. [Step 14a](superpowers/specs/2026-12-19-step-14a-select-and-screens-design.md) covers K-0 through K-4, EX-UI-0 (#345), V-1 (#338), V-2 (#346), V-3 (#348), V-4 (#350) and V-5 (#342). [Step 14b](superpowers/specs/2026-12-19-step-14b-story-design.md) covers Y-0 (#323) and Y-1 through Y-4 (#339–#341 and #343), W-1 (#344), W-2 (#347) and W-3 (#349). The [game API follow-ups](superpowers/specs/2026-12-19-step-14-game-api-follow-ups-design.md) remain tracked separately.
5. **[Pre-15](superpowers/roadmap-details.md#3d)** is complete in [M0 #352](https://github.com/AutomataFramework/AutomataFramework/pull/352). Core owns the stage contract, frame statistics, fitting and per-game parts. The shell asks the stage to place overlays on the page.
6. **[15 onward — 3D](superpowers/roadmap-details.md#3d)** starts with smooth drawing (8-i), rendering and scenes. The scene format (15-scene) requires both Pre-15 and [9-data](superpowers/roadmap-details.md#core). Add figures, physics, worlds, cameras and cutscenes in order. After step 20 (Cutscenes), build Beautify (`1g`, rows `22-t` and `22-effects`) before step 21, the public 3D game (the owner's remake). Buying (`1f`, rows `22` and `EP-b`) stays under [Later work](superpowers/roadmap-details.md#after-3d) after step 21.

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
