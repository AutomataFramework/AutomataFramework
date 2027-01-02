# Queue

This file on Framework’s main branch sets the order and status across repositories. Update it when a step changes. Keep individual tasks, dependencies, tests and review results in the [roadmap details](superpowers/roadmap-details.md).

Spec A is complete (92/92 units) at `148a04d9eb193238f3d89bd6b4ad0d0c28ac805a`. Automated verification for Gate A passed. On 2026-12-27 the owner dropped the Gate A sign-off pause. The current unattended run stops after `M4B.8c` for the owner’s review.

**Current stop.** The public work for M4B phases 0–8 is complete. The [outside bridge audit](superpowers/audits/m4b-8-bridge.md) awaits the private run and owner sign-off. Keep its findings to aggregate counts and public unit identifiers. Return any required fork or public package edit as a new public unit with a regression test, then repeat the run.

## Low-rework six-phase roadmap

The owner approved this order on 2027-01-02. It supersedes the earlier sequencing below, including the editor start date in the [Rust simulation and builder design](superpowers/specs/2027-01-02-rust-simulation-and-builder-design.md).

### Phase A. Finish M4B and the outside bridge

`M4B.6e` closed per-view upscaling and the Phase 7 gate (#897). `M4B.8a` opened the extension seams (#901), `M4B.8b` exercised them from an outside package (#902), and the generic look seams cover figure shaders, pixel grid transitions and outlines (#903). `M4B.8c` closes the public work with the tarballs, B1–B16 checklist and empty audit. The private run remains due. Finish the ordered dither filter and the end-of-A hygiene work, including the split of `modern/src` and `shared/src`, before B1.

### Phase B. Consolidate passes, then build streaming internals

**B1** consolidates GPU passes and unlocks WebGL2 `medium-hdr`. **B2** measures that result and builds the stores, pack format 1, memory ledger, decode pool, upload queue and `sectorDepths` in the [content streaming and loading design](superpowers/specs/2027-01-02-content-streaming-and-loading-design.md). Show mockups on real devices for owner approval of the loading screens (`O9`) and cutscene skip prompt and hold ring (`20-q`). Wire the approved screens in D.

### Phase C. High-end visuals and high-fidelity figures

Build CC0 KTX2 PBR materials with detail normals and trim sheets. Use B1’s mip pyramid for roughness-cone SSR and frosted glass. Add Beer-Lambert water, soft lit particles with curl motion, backlit foliage and impostors, shadowed froxel shafts, bounded relighting of dirty probes, PCSS and cascade blending. Figures gain physical skin scattering (SSS), eyes, hair cards, FACS morphs and wrinkle normals.

### Phase D. Big structural refactor

Adopt one plain-English API for games and tests (`Game`, `createGame`, `startGame`, `openTestGame`), kits (`Kit`, `defineKit`, `StandardKits3D`, `StandardKits2D`), lifecycle (`onStart`, `onStep`, `onFrame`, `onAfterFrame`) and modes (`modes`, `onEnter`, `onExit`, `whenMode`, `clearOnExit`). Use `trait`, `flag`, `parts` and `.each` for entities, `store`, `signal` and `trait` for state, and `stage`, `definePrefab` and `defineScene` for presentation and authoring.

Ship six runtime packages. Keep `core` free of `three`. Use `core-rust` for simulation, `render` for 2D, 2.5D and 3D, `extensions` and `extensions-rust` for optional features including a lazily loaded destruction carve module, and `shell` for the game shell. One crate-first Rust workspace supersedes `packages/rust-baker`. Connect B2 streaming, loading and cutscene UI once to the new API. Refresh `create-automata`, all 22 skills and the API documentation together.

### Phase E. Optimize on real hardware

Tune Rust/WASM SIMD128 and compressed `.wasm` size. Apply the 1.5× speedup bar and the physics embedding gate. Require `waiting === 0` after warm-up and target 60 fps on the Samsung S25, sixth-generation iPad Mini, iPhone SE, iPhone Pro Max and Apple M1.

### Phase F. Release and build the visual editor in parallel

**F1** prepares `M5.0`. Art-direct the public examples in six languages, including `examples/streaming`. Close `RL-8` and Gate RL, lock the final golden pictures and ship the four-route site v2. The fresh-agent check and first npm publication require owner approval.

**F2** builds the full visual editor one F1 example at a time. Replay each example from code, JSON and the editor and require identical results before moving to the next example.

## Rendering record

The [M4A.0 rendering spec](superpowers/specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md#102-the-units-in-order) covers **21 units** (`M4A.0a`–`M4A.0s`, with `f` and `q` split in two). Only `M4A.0p` refreshes the bake encoding. [Decisions D1–D12](superpowers/specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md#112-locked-decisions) are locked. Under D12 Option 2, each rendering unit needs independent visual review before merge. Captures stay provisional until the owner reviews them together after `M4B`.

The [M4A.1 and M4A.4 spec](superpowers/specs/2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md#102-the-units-in-order) covers **34 units**. The 30 units of `M4A.1` cover characters, clips from datasets, cloth and public figure seams. The four units of `M4A.4` cover the photo camera and headless compass. [Decisions D1–D16](superpowers/specs/2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md#122-locked-decisions) are locked.

After Gate M4A, the [M4B spec](superpowers/specs/2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md#142-the-units-in-order) covers **54 units** across Tier 3, Vintage, Modern phases 2–8 and the outside bridge. [Decisions D1–D20](superpowers/specs/2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md#152-locked-decisions) are locked.

`A-27` ported camera direction (#400), camera settling (#403) and cutscene runners (#407). These have merged alongside the camera step checks (#369), skip guard (#374) and walker (#380).

`RL-0` through `RL-4`, `RL-6` and `RL-7` run beside M4. `M4A.0d` unlocks `RL-5` once the lamp contract test passes on `main`. `RL-8` runs with the M5 examples. Close Gate RL before approving the public 2D sample game spec.

## Framework refactor record

Phase 1 of the framework refactor is complete. `A-06`–`A-13a` have merged through #527.

[Gate 1](superpowers/audits/gate-1/README.md) passed at `4736cd98`. Three WebKit tests cannot pass on Windows, and the report lists them.

Phases 2 and 3 are complete. [Gate 2](superpowers/audits/gate-2/README.md) passed at `a0fb9409`. The report lists the timing limits and the phone check due at `[!]` Gate A.

Phase 4 includes `A-29` (#620) for meshes, images, rays, gizmos and pane picking. `A-30c` (#624) added live previews and screen checks to the A-30b development bridge (#623).
`A-31` (#625) added tool modules and content commands on top of A-30b (#623). `A-31b` (#627) added web and itch.io exports. `A-32` (#628) added asset settings and target budgets. `A-32a` (#629) added extension discovery, target filtering, ordered build steps, saved stores and player flags. `A-32b` (#630) added inspector buttons, `automata press` and extension monitor channels.
`A-33` (#631) added the [outside package tests](../tests/consumers/packed.test.ts) on A-32b (#630). They cover all eleven checks in §7.4, including one build step across check, export and dev.

`A-33a` (#632) checks that all 17 projects open, accept a live edit, preserve it across a close and reopen and replay with and without it. The 13 gallery examples now register a small scene for the placement.

`A-35` added the [skill router](../skills/automata-core/SKILL.md), discovery index and offline documentation search on A-34. Fresh-agent acceptance remains with R1.

`A-34` added the [contributor route](../CONTRIBUTING.md), [guides](guides.md), [API reference](api/) and open-source boundary checks.

`A-33b` applied the [final package and export names](superpowers/audits/a-33b/README.md). Gate A item 11 covers the [data names](superpowers/audits/a-33b/README.md#data-names) that stay unchanged.

A-28b (#621) added [walking links, obstacles and optional navigation meshes](examples/navigation3D.json). Agents start using them in M4A and M4B.7.

`A-31c` added panel and button skins after A-32 (#628). Gate A listed the Beacon Bay frames for visual review.

A-25b added 2D cameras, planes, tilemaps and the layers pane on A-25j (#589).

A-26b added the camera adapter. The [follow rig](../packages/examples-3d/camera/public/config/follow.json) at `/camera/?rig=follow` was also on the Gate A visual review list. The camera adapter and A-28b share the exact `math` 0.2.0 override.

## Before the refactor

[Step 23](superpowers/roadmap-details.md#step-23--3d-reset-r1r5) is complete through `R5-6` (#464) and `RF-1` through `RF-13`. At `65cf8ee4`, `main` includes #487–#495. The owner approved [Gate RF](superpowers/specs/2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md#units) on all six routes, including the refreshed `/figure/` (#492). `M0.4c` (#493), `M0.4d` (#494) and `M0.4e` (#495) have merged.

`M0.4f` covered CI on `main` and publication of a fresh npm `preview` before `M1`.

## Earlier milestone plan

The [A-01 characterization lock](../tests/characterization/README.md) records the M1 baseline at `148aaf22`. A-01a (#498), the [A-01b renderer report](superpowers/audits/a-01b/README.md) (#502) and A-01c (#499) have merged. The [M4 rendering rows](superpowers/roadmap-details.md#m4-rendering-after-gate-a) follow Gate A.

1. **[Framework Architectural Refactor](superpowers/specs/2026-12-22-framework-architectural-refactor-design.md)**. Spec A R13 is complete with 92 units (`A-01`–`A-35`, including subunits) and three gates. The 2026-12-23 amendment (`A14`–`A16`) moves phase 3 (`A-21`–`A-25i`) from PixiJS and a custom GPU layer to one pinned `three` renderer for 2D and 3D. Its audit split `A-21` and `A-24a`, which adds `A-21b`, `A-21c` and `A-24d`. The 2026-12-24 amendment (`A17`) gives 2D and 3D one sprite quad, the shading modes `lit`, `unlit` and `raw` on every material and draw, and one light model, so a lit 2D game uses a look and no separate 2D light pipeline is built. It adds `A-24e`, `A-25j` and `A-25k` and gives `A-25c` other work under its old id. A second amendment of 2026-12-24 (`A18`–`A22`) adds `A-13b` and `A-33b`, and its plan audit splits `A-26b` out of `A-26`. `A-13b` holds game state in Nano Stores that each simulation owns, with `nanostores` 1.5.5 and `@nanostores/deepmap` 1.0.0 in `core`, keeps every `A-01` state hash equal, and keeps smooth motion and the lookup of `player` working for a thing in a store. `A-26b` draws cameras with `@pmndrs/klipp` 0.20.1 behind one adapter, only for a rig that names a part of it, and keeps the saved camera numbers the framework's own. `A-31` adds `create_content`, `delete_content` and the optional `scaffold_code`, and `A-35` teaches them. `A-33b` sets the final package names to `base-figures`, `characters` and `world-builder` and drops each redundant `3D` suffix right before `A-34`. A fourth part of that day (`A23`) makes 2D physics opt-in through `@automataframework/physics/2d` on `@dimforge/rapier2d-deterministic-compat` 0.21.0, which the owner approved. It names the types of a body `static`, `rigidbody` and `kinematic` in 2D and in 3D, still reads `fixed` and `dynamic`, and makes the floating capsule the one default character controller of both, with a side view and a top-down mode in 2D. `A-25d` does the physics under its old id, the new `A-25l` does the controller, and every `A-01` hash stays equal. A sixth part of that day (`A24`) adds `A-24f` right after `A-24d` and before Gate 2. Its command `automata dev` prints a QR code for the local network (`--lan`) or for an HTTPS tunnel (`--tunnel`), with a token for each start, content writes off by default and device reports in the terminal. It uses the approved `uqr` 0.1.3, which reaches no game. `A24` also adds three small extension hooks to phase 5: build and watch steps in `A-31`, and saved extension state and presentation flags in `A-32a`. It sends every general upgrade of characters, cloth, splats, surfaces, light, fracture, volumes and screen passes to the public `M4A` and `M4B`. The 2026-12-25 amendment (`A25`) sets a dataset-first policy for 3D character animations in `M4A.1` and adds no unit before Gate A, so the count stays at 92 units. The owner approved `three` 0.188.0 for `A-21` and answered that `K16` binds the framework’s own code only, so the [recorded list](superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md#k16-and-the-renderer-library) of WebGL2 extensions is allowed for the library. Golden pictures may be recorded again in `A-22` and `A-24d` after an independent visual review and the owner’s sign-off, while state hashes, replays and bake digests stay bit-identical through Gate A. `A-24e` and `A-24b` wait for the owner’s sign-off of the 3D pictures of `A-24d`. Ask the owner before each new package named in §8.6. Use presets only (`A12`) and implement the five contract bundles (`A13`) in `M1`–`M3b`. `A-26` ports rail cameras (#396). `A-27` ports camera direction (#400), camera settling after cutscenes (#403) and cutscene runners (#407). After Gate A, [A26](superpowers/specs/2026-12-22-framework-architectural-refactor-design.md#a26-radial-lights-and-grounded-sprite-shadows) adds opt-in radial lights and grounded sprite shadows outside those 92 units.
2. **Finish 3D**. Apply reusable garment rules to swappable male and female base templates. Port the two remaining paused drafts after Gate A (M4A.4): photo cameras and filters (#398) and the headless compass (#405). Run Modern Phases 2–8 independently of Lantern Yard. Confirm each phase’s budget with the owner (K20) and review its measurements at its own gate. Under `A24`, cloth and secondary motion ship as the first real extension, on `@pixiv/three-vrm-springbone` 3.7.0 with an optional WebGPU compute sheet, and the heavy cloth solver on the processor is dropped. Only private render looks, private palettes and atlases, and private character and damage extensions stay outside this repository, and `M4B.8` validates them against the public seams. Under `A25`, 3D character animations default to clean-room MIT build-time BVH retargeting from commercial-safe CC0, CC-BY 4.0 or MIT mocap datasets, keyed through `HumanBone` and `BoneMap` onto the base figure template and written as a deterministic GLB and `clip3D` metadata, with each dataset’s licence verified at its original source, starting with curated 100STYLE CC-BY 4.0 locomotion clips (attributed in `THIRD_PARTY_NOTICES.md`, raw archives outside the repository, never copying non-commercial research code), searching online for an openly licensed dataset first for every additional animation, and keeping procedural poses and IK for runtime overlays and fallback.
3. **Test the custom look privately**. Swap in the owner’s look and base figure and verify them in play.

<a name="2d-batch-pre-11-to-13a-and-14c-parked"></a>

4. **Rebuild the public 2D and 3D examples alongside the editor tools**. Reopen 2D on the shared engine. Use the [2D archive](superpowers/roadmap-details.md#2d-archive) for background. Give each example one thing to teach. Every public example supports all six framework languages (`en`, `es`, `pt`, `ja`, `zh` and `ko`) with complete translated message files that `automata check` verifies. The internal `packages/examples-3d/*` stay at `["en"]` through Gate A so that the `A-01` baseline hashes stay frozen.
5. **Remake the public 3D sample game and build a public 2D sample game**. The 3D remake replaces Lantern Yard as the public game. The 2D sample game is a side-view platformer with an overworld and stages (`A24`): connected stage nodes, regular and secret exits, and midpoint checkpoints. Its twist is a satire of capitalism. It is bright, cheerful, classic platforming by default. When the player misses a debt payment deadline, the tone, lighting and music shift into a loan-shark hunt across the stage. It is a playable vertical slice first, with lit pixel art, `floatingCapsule` in `sideView` on the opt-in Rapier 2D of `A23`, one-way ledges, pushable crates, dynamic lights and torches, water reflections, `FeelTable`, and `pacing` with a music tension shift. It also shows tilemaps and terrains, sprite clips, lit and unlit 2D and 2.5D sprites and all six languages. Keep `xikhar/pixelcore` at `8c77ab40` as the 2D art, feel and craft reference for the `author-2d-scene` skill, the feel table, palette snap, water reflection, platformer feel and this game. Move the rebuilt examples and both games to Examples. Update the AutomataFrameworkSite copy so that it presents 2D, 2.5D and 3D equally.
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

For each active feature, merge the implementation, a small playable public example with a readme, its Site preview and feature map updates. Every public example ships complete message files in all six framework languages (`en`, `es`, `pt`, `ja`, `zh` and `ko`), and `automata check` passes on them. Keep the checks green. Review new screens as mockups first. Test gameplay on small phone, tablet and computer, including supported orientations, touch, keyboard, mouse, gamepad and accessibility checks. Keep the visual review, real-device approval and follow-up tests in the linked rows. Preview approval does not authorize deployment.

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
