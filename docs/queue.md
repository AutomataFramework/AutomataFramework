# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

**Now** — **[Step 23 — 3D Reset](superpowers/roadmap-details.md#step-23--3d-reset-r1r5) ([#412](https://github.com/AutomataFramework/AutomataFramework/pull/412), Milestones `R1`–`R5`)**. The owner approved the [spec](superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md) and all ten defaults on 2026-12-20. #412 merged at `42764cb0`. Milestone R2 has six of nine units merged on `main` at `4b8d5dd6`: R2-1 (#423), R2-2 (#424), R2-3 (#425), R2-7 (#426), R2-4 (#428) and R2-5 (#429). #427 amended the spec so that Vintage defaults to a PS2- and PSP-era look on a native 640 × 360 grid with an optional palette and edges, recipe colours are `custom` by default (K10) and the `/looks/` target frames are approved (K24). R2-6 is next and stands up the live `/looks/` example. R2-8, R2-9 (which stands up `/sectors/` and retires `/3d/` and `/beautify/`) and Gate R2 follow. `main` also includes Pre-15, rendering and scenes, figure and bake tools, physics and worlds, camera and cutscene work and the first effects and Lantern Yard units. Site Revival (SR-1 through SR-4, AutomataFrameworkSite #201–#205) is complete and [live](https://automataframework.com) at `62cfe79`. Site work is paused until 3D and Extensions are complete.

**Owner gates** — Publish `@automataframework/extensions` to npm for the first time, configure its Trusted Publisher and decide how to handle stored waitlist sign-ups. Playtest on physical devices and measure on a real iPhone Pro Max and iPhone SE (K17). Approve Lantern Yard prop sources in writing and authorize any spend (K12). Approve a real-device-size settings mockup before adding the look toggle there (K14). Approve 640 × 360 day, dusk and night frames for Lantern Yard before R5-7 (K24). The owner approved the `/looks/` frames on 2026-12-20, before R2-4. Review Gate R1 through Gate R5 as listed below.

**Approved** — Core steps 1 through 10 and screen fill (10c). The [approval record](superpowers/history.md) and [core rows](superpowers/roadmap-details.md#core) retain earlier reviews and open follow-ups.

## Order after cleanup

**Before 10a** — Examples #108 merged with Framework pinned to `0.0.1-preview.237.sha-a9ddddc`. Checks confirmed the touch button arc (#249) and full-screen slow-device notices (#250). The panes in Change it live and One more episode passed upright and sideways checks. The controls strip stayed visible in full screen. See the [screen fill follow-ups](superpowers/roadmap-details.md#screen-fill).

1. **[10a — Game helpers](superpowers/roadmap-details.md#game-helpers)** merged in Framework #242, #250, #257, #258, #266 and #271. **Game rules** merged in Examples #110 and Site preview #189. **Little helpers** merged in Examples #111 and Site preview #190. The slice-end walkthrough (`10a-w`), design review (`10a-d`) and owner's real-device walk (`10a-o`) remain.
2. **[10b — Multiplayer](superpowers/roadmap-details.md#multiplayer)** — Complete (`L-1a` through `L-3` and `O-1a` through `O-3`). **Play together** merged in Examples #118 and Site #197. **Play online** merged in Examples #119–121. AutomataFrameworkSite #198 (`O-3`) merged at `3df600a`. The `ci` run `50448293215` passed. The owner confirmed that the physical-device walk passed and skipped `O-deploy` for now. The Site keeps the zero-cost same-browser demo. See the [multiplayer spec](superpowers/specs/2026-12-17-step-10b-multiplayer-design.md#units) for the unit history.
3. **[CG — Publish the core examples](superpowers/roadmap-details.md#core-launch)** — **LIVE** at https://automataframework.com. The `site.yml` run `50449115035` deployed `3df600a`. All 15 core examples were verified live. Framework merged `10-skills` Units 1–3 in #268, expanded `find-an-example` to all 13 core examples in #275 and merged S10s-2 in #277. The paid `fresh-agent.yml` verification passed with `runs=5`. Framework merged `10-safe` in #273 and its Portuguese button fix in #278. Examples merged the `10-skills` index test (S10s-3) in #114. The owner must approve each further paid run.
4. **[14 → 14a → 14b — Game systems](superpowers/roadmap-details.md#game-systems)** are complete. [Step 14a](superpowers/specs/2026-12-19-step-14a-select-and-screens-design.md) covers K-0 through K-4, EX-UI-0 (#345), V-1 (#338), V-2 (#346), V-3 (#348), V-4 (#350) and V-5 (#342). [Step 14b](superpowers/specs/2026-12-19-step-14b-story-design.md) covers Y-0 (#323) and Y-1 through Y-4 (#339–#341 and #343), W-1 (#344), W-2 (#347) and W-3 (#349). The [game API follow-ups](superpowers/specs/2026-12-19-step-14-game-api-follow-ups-design.md) remain tracked separately.
5. **[Pre-15](superpowers/roadmap-details.md#3d)** is complete in [M0 #352](https://github.com/AutomataFramework/AutomataFramework/pull/352). Core owns the stage contract, frame statistics, fitting and per-game parts. The shell asks the stage to place overlays on the page.
6. **[15 onward — 3D](superpowers/roadmap-details.md#3d)** — Specs M1–M6 merged in #351, #353, #354, #356, #364 and #363. The roadmap lists the merged units for M1, M2 through M2-7, M3, M4 cameras and sound through whole-wall fade (#409), M5 camera steps, walker and skip controls, and M6 effects, lighting, sample package and keeper. The scene format builds on Pre-15 and [9-data](superpowers/roadmap-details.md#core).
7. **[23 — 3D Reset: builders, real figures, Vintage and Modern](superpowers/roadmap-details.md#step-23--3d-reset-r1r5)** — At Gate R1 compare both figures as meshes and splats. At Gate R2 review sectors and Vintage in five atmospheres. At Gate R3 walk the rebuilt environments and check camera clearance around props. At Gate R4 review two authored characters moving and handing off an object. At Gate R5 Phase 1 play Lantern Yard in both looks and review measurements. Each later Modern phase needs its own measured review. Each milestone stands up its example route first, so the first preview link of a visual pull request opens a live build of what it changed (owner rule, 2026-12-20): `/looks/` in R2-6, R3's routes from R3-1 to R3-5, R4's in R4-5 and R4-6 with authored characters on `/figure/` from R4-4, and `/modern/` in R5-1. Move the rebuilt examples and game to Examples and update the Site before [Buying and EP-b](superpowers/roadmap-details.md#after-3d).

   Resume six paused drafts alongside Step 23. They cover rail cameras (#396), photo camera and filters (#398), camera direction (#400), camera settling after cutscenes (#403), the headless compass (#405) and cutscene runners (#407). Step 23 supersedes four closed M6 PRs covering particles (#388), modern lighting (#406), Lantern Yard gameplay (#410) and quay camera clearance (#411).

<a name="2d-batch-pre-11-to-13a-and-14c-parked"></a>

The [2D roadmap](superpowers/roadmap-details.md#2d-archive) is historical. Leave existing packages in place. Dormant 2D examples require no work and block no step.

## What counts as done

For each active feature, merge the implementation, a small playable public example with a readme, its Site preview and feature map updates. Keep the checks green. Review new screens as mockups first. Test gameplay on small phone, tablet and computer, including supported orientations, touch, keyboard, mouse, gamepad and accessibility checks. Keep the visual review, real-device approval and follow-up tests in the linked rows. Preview approval does not authorize deployment.

## Game features in code and in editors

Step 23 builds authoring through CLI commands, MCP tools and agent skills first. Leave Editors untouched and port no viewer or editor UI.

After Step 23, alternate between a real private game and its editor tools. Keep the public examples for every feature.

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
