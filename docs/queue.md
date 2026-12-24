# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

A-02 is in draft. Compare the A-01 corpus before marking the first module move ready.

A-05b is stacked on A-05a. Compare the A-01 corpus before marking the content changes ready for review.

A-05c is stacked on A-05b. Check replay hashes and tick times before moving games to the new engine in A-06.

A-06 is stacked on A-05c. Verify the tool output and A-01 hashes before moving input and effects in A-07.

A-07 is stacked on A-06. Verify explicit input, effect delivery and held buttons on load before moving drawing in A-08.

A-11 merged in #523. A-12 is in draft in #525, which targets `main`. Compare the A-01 corpus and run every example through its traits check before scenes start in A-13.

A-13 is in draft on top of A-12 (#525). Compare the A-01 corpus and check that a game without scenes or tweens keeps its hashes before sequences move to scenes.

## Before the refactor

[Step 23](superpowers/roadmap-details.md#step-23--3d-reset-r1r5) is complete through `R5-6` (#464) and `RF-1` through `RF-13`. At `65cf8ee4`, `main` includes #487–#495. The owner approved [Gate RF](superpowers/specs/2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md#units) on all six routes, including the refreshed `/figure/` (#492). `M0.4c` (#493), `M0.4d` (#494) and `M0.4e` (#495) have merged.

Only **`M0.4f`** remains before `M1`. Verify that CI passes on `main` and that the run publishes a fresh npm `preview`.

## Next milestones

The [A-01 characterization lock](../tests/characterization/README.md) records the M1 baseline at `148aaf22`. A-01a (#498), the [A-01b renderer report](superpowers/audits/a-01b/README.md) (#502) and A-01c (#499) have merged. The [M4 rendering rows](superpowers/roadmap-details.md#m4-rendering-after-gate-a) follow Gate A.

1. **[Framework Architectural Refactor](superpowers/specs/2026-12-22-framework-architectural-refactor-design.md)**. Spec A R13, as amended, covers 84 units (`A-01`–`A-35`, including subunits) and three gates. The 2026-12-23 amendment (`A14`–`A16`) moves phase 3 (`A-21`–`A-25i`) from PixiJS and a custom GPU layer to one pinned `three` renderer for 2D and 3D. Its audit split `A-21` and `A-24a`, which adds `A-21b`, `A-21c` and `A-24d`. `A-21` needs the owner’s approval of `three` and the owner’s answer on WebGL2 extensions (`K16`) before it merges. Golden pictures may be recorded again in `A-22` and `A-24d` after an independent visual review and the owner’s sign-off, while state hashes, replays and bake digests stay bit-identical through Gate A. `A-24b` waits for the owner’s sign-off of the 3D pictures of `A-24d`. Ask the owner before each new package named in §8.6. Use presets only (`A12`) and implement the five contract bundles (`A13`) in `M1`–`M3b`. `A-26` ports rail cameras (#396). `A-27` ports camera direction (#400), camera settling after cutscenes (#403) and cutscene runners (#407). Run Gate 1 and Gate 2 during the refactor. Stop at **Gate A** for the owner’s approval before resuming 3D.
2. **Finish 3D**. Apply reusable garment rules to swappable male and female base templates. Port the two remaining paused drafts after Gate A (M4A.4): photo cameras and filters (#398) and the headless compass (#405). Run Modern Phases 2–8 independently of Lantern Yard. Confirm each phase’s budget with the owner (K20) and review its measurements at its own gate.
3. **Test the custom look privately**. Swap in the owner’s look and base figure and verify them in play.

<a name="2d-batch-pre-11-to-13a-and-14c-parked"></a>

4. **Rebuild the public 2D and 3D examples alongside the editor tools**. Reopen 2D on the shared engine. Use the [2D archive](superpowers/roadmap-details.md#2d-archive) for background. Give each example one thing to teach.
5. **Remake the public 3D sample game**. This remake replaces Lantern Yard as the public game. Move the rebuilt examples and game to Examples and update the Site.
6. **Finish optional extensions and Release 0**. Include [Buying and EP-b](superpowers/roadmap-details.md#after-3d) after the examples and Site updates.

The owner still controls the first npm publish and Trusted Publisher setup for `@automataframework/extensions`, the waitlist decision, settings mockup approval (K14) and physical playtests on an iPhone Pro Max and an iPhone SE (K17). Site Revival (SR-1 through SR-4, Site #201–#205) is [live](https://automataframework.com) at `62cfe79`.

**Approved** — Core steps 1 through 10 and screen fill (10c). The [approval record](superpowers/history.md) and [core rows](superpowers/roadmap-details.md#core) retain earlier reviews and open follow-ups.

## Earlier milestones

**Before 10a** — Examples #108 merged with Framework pinned to `0.0.1-preview.237.sha-a9ddddc`. Checks confirmed the touch button arc (#249) and full-screen slow-device notices (#250). The panes in Change it live and One more episode passed upright and sideways checks. The controls strip stayed visible in full screen. See the [screen fill follow-ups](superpowers/roadmap-details.md#screen-fill).

1. **[10a — Game helpers](superpowers/roadmap-details.md#game-helpers)** merged in Framework #242, #250, #257, #258, #266 and #271. **Game rules** merged in Examples #110 and Site preview #189. **Little helpers** merged in Examples #111 and Site preview #190. The slice-end walkthrough (`10a-w`), design review (`10a-d`) and owner's real-device walk (`10a-o`) remain.
2. **[10b — Multiplayer](superpowers/roadmap-details.md#multiplayer)** — Complete (`L-1a` through `L-3` and `O-1a` through `O-3`). **Play together** merged in Examples #118 and Site #197. **Play online** merged in Examples #119–121. AutomataFrameworkSite #198 (`O-3`) merged at `3df600a`. The `ci` run `50448293215` passed. The owner confirmed that the physical-device walk passed and skipped `O-deploy` for now. The Site keeps the zero-cost same-browser demo. See the [multiplayer spec](superpowers/specs/2026-12-17-step-10b-multiplayer-design.md#units) for the unit history.
3. **[CG — Publish the core examples](superpowers/roadmap-details.md#core-launch)** — **LIVE** at https://automataframework.com. The `site.yml` run `50449115035` deployed `3df600a`. All 15 core examples were verified live. Framework merged `10-skills` Units 1–3 in #268, expanded `find-an-example` to all 13 core examples in #275 and merged S10s-2 in #277. The paid `fresh-agent.yml` verification passed with `runs=5`. Framework merged `10-safe` in #273 and its Portuguese button fix in #278. Examples merged the `10-skills` index test (S10s-3) in #114. The owner must approve each further paid run.
4. **[14 → 14a → 14b — Game systems](superpowers/roadmap-details.md#game-systems)** are complete. [Step 14a](superpowers/specs/2026-12-19-step-14a-select-and-screens-design.md) covers K-0 through K-4, EX-UI-0 (#345), V-1 (#338), V-2 (#346), V-3 (#348), V-4 (#350) and V-5 (#342). [Step 14b](superpowers/specs/2026-12-19-step-14b-story-design.md) covers Y-0 (#323) and Y-1 through Y-4 (#339–#341 and #343), W-1 (#344), W-2 (#347) and W-3 (#349). The [game API follow-ups](superpowers/specs/2026-12-19-step-14-game-api-follow-ups-design.md) remain tracked separately.
5. **[Pre-15](superpowers/roadmap-details.md#3d)** is complete in [M0 #352](https://github.com/AutomataFramework/AutomataFramework/pull/352). Core owns the stage contract, frame statistics, fitting and per-game parts. The shell asks the stage to place overlays on the page.
6. **[15 onward — 3D](superpowers/roadmap-details.md#3d)** — Specs M1–M6 merged in #351, #353, #354, #356, #364 and #363. The roadmap lists the merged units for M1, M2 through M2-7, M3, M4 cameras and sound through whole-wall fade (#409), M5 camera steps, walker and skip controls, and M6 effects, lighting, sample package and keeper. The scene format builds on Pre-15 and [9-data](superpowers/roadmap-details.md#core).

## What counts as done

For each active feature, merge the implementation, a small playable public example with a readme, its Site preview and feature map updates. Keep the checks green. Review new screens as mockups first. Test gameplay on small phone, tablet and computer, including supported orientations, touch, keyboard, mouse, gamepad and accessibility checks. Keep the visual review, real-device approval and follow-up tests in the linked rows. Preview approval does not authorize deployment.

## Game features in code and in editors

Keep Step 23 authoring in CLI commands, MCP tools and agent skills. Start editor work with the public example rebuild. For each example, follow the same loop.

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
