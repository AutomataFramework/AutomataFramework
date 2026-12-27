# Spec A: Framework Architectural Refactor (`v2` Clean Architecture)

- **Status:** All 92 units are complete. See the [queue](../../queue.md) for Gate A and the next milestones.
- **Amended 2026-12-23:** one `three` renderer for 2D and 3D takes the place of PixiJS and of the framework's own GPU layer (A14). Golden pictures may be recorded again for that swap, and numbers may not (A15). Outside packages are chosen by measurement (A16). Phases 0 and 1 had merged by then and phase 2 goes on as written. The amendment changes phase 3, phase 3b and the roadmap after Gate A. Its sources are `docs/superpowers/audits/three-renderer-spike/README.md` and `docs/superpowers/audits/dependency-replacement-audit/README.md`. Two independent audits then read the amendment, and one of them ran the pinned packages. Their findings are in section 3.11 and in the rules they led to. They split two units of phase 3, so the spec had 84 units then.
- **Amended 2026-12-24:** one sprite, three shading modes and one light model (A17). A sprite is a textured quad in the world, on a 2D stage and in a 3D scene alike. Every material and every drawn thing is `lit`, `unlit` or `raw`. The light of a 2D game is the light of a look, so the second light pipeline that the first drafts planned for `2d` is withdrawn. Its atmosphere, lamp and light node were never code. The amendment adds three units, A-24e, A-25j and A-25k, and changes the work of A-25c. A-24d and its record under rule P3 stay as they were written. The spec had 87 units then.
- **Amended 2026-12-24, second part:** five more owner decisions (A18 to A22). The state of a game is held in Nano Stores that belong to its simulation, which takes back rule S14 (A18). The camera library `@pmndrs/klipp` draws the camera behind one adapter, and the simulation keeps its own camera numbers (A19). One command makes a file of any content kind and one deletes it, and an optional `scaffold_code` writes the first lines of a system, a shader or a module (A20). Three packages and the shared names lose a `3D` that says nothing, in one unit right before the front door (A21). Every public example speaks all six languages, and a public 2D sample game stands beside the 3D one (A22). The amendment adds two units, A-13b and A-33b, and gives A-26, A-30a, A-31, A-34 and A-35 more work or one more need under their old ids. The spec had 89 units then.
- **Amended 2026-12-24, third part:** an independent plan audit read both parts of that day, and this part folds its findings in. A thing in a store keeps one name, so it still moves smoothly, and `findSubject` and `placeSubject` read and write through a store (rule S32, points 9 and 10). The nested store comes from `@nanostores/deepmap`, pinned at exactly 1.0.0, which the owner approved, because `nanostores` 1.5.5 marks its own `deepMap` as deprecated. The value that a store hands out is read only. The adapter of the camera library is a unit of its own, A-26b, and a rig asks for every part of the library by name. The MCP tools carry the plain names of the live ones. The spec had 90 units then.
- **Amended 2026-12-24, fourth part:** one more owner decision (A23). 2D physics is the 2D build of Rapier, and a game opts into it through the new entry `@automataframework/physics/2d`. A body is `static`, `rigidbody` or `kinematic`, in 2D and in 3D. The floating capsule is the one default character controller of both, with a side view and a top-down mode in 2D. So the pure TypeScript mover that the first form of section 3.8 planned is withdrawn: `PlatformerBody2D`, `PlatformerSettings2D`, `MovingPlatform2D` and `movePlatformer2D` were plans and never code. A-25d gets other work under its old id and is sized L. The controller is a unit of its own, A-25l. The spec had 91 units then.
- **Amended 2026-12-24, fifth part:** the plan audit read the fourth part, and this part folds its two blockers and ten follow-ups in. The bundle test of rule S33 reads the entry alone, because a drawn 2D game already holds `three`. A capsule holds its settings, its jump timers and its crush counter, and the save says where a scene character and a one-way mark stand. `jumpTiming` has its signature, and the 2D signs and the 2D gravity are written down. The download of the 2D build is measured, and the owner confirmed the yes with the measured numbers. No unit is added. The spec had 91 units then.
- **Amended 2026-12-24, sixth part:** one more owner decision (A24), with the four follow-ups of the review of the fifth part (`#564`). `automata dev` shows a running game on a phone or on another computer. It prints the address as a QR code, for the local network or through an HTTPS tunnel, and the terminal shows what each device reports. That is the new unit A-24f, with the package `uqr` at exactly 0.1.3, which the owner approved and which reaches no game. The public 2D sample game of A22 is a side-view platformer with an overworld and stages, and with a satire of debt: it is bright and cheerful until the player misses a payment deadline, and then a loan shark hunts the player across the stage. Phase 5 gains three small hooks, in A-31 and A-32a, so that an extension from outside needs no breaking change of `ExtensionManifest` later. Every general upgrade of characters, cloth, splats, surfaces, light, fracture, volumes and screen passes goes into the public M4A and M4B. Only private render looks, private palettes and atlases, and private character and damage extensions stay outside this repository, and M4B.8 proves that they plug in. The heavy cloth solver on the processor is dropped. `@pixiv/three-vrm-springbone` at exactly 3.7.0, with an optional sheet of cloth as a compute pass in TSL, moves cloth and hair, and it ships as the first real extension. The follow-ups give a 2D body its damping, name the three thresholds of `landed` in 2D, save the step counter with the capsule and put one more file on the list of body words. The spec had 92 units then.
- **Amended 2026-12-24, seventh part:** the plan audit read the sixth part, and this part folds its four blockers and eight follow-ups in. `presentationFlagOn` takes a `SimulationView` or a `Renderer`, `Module` has `presentationFlags`, and `safe` reads `flags` of the named type `FilterAccess`. An `extension.json` holds each flag whole, as it holds each monitor channel. A-31 runs build steps for `dev` and `check`, and A-31b runs them for `export`. A-24f tests its token and its write guard with no bridge, and A-30b now needs A-24f. A store or a flag of an extension is named `<id>:<name>`, with no dot. Beyond the own machine the token is in no page, the reports to the terminal are cleaned and capped, the tunnel starts before Vite, and `dev` takes `vite` from the project of the game. `stepDistance` is a setting with a default in 2D and in 3D, and the 3D counter has its place in the save. Build steps run in a fixed order and name their `outputs`. No finish of a face is in the public M4A.1. A second read of the audit found one more blocker and four more follow-ups, and they are folded in here too. A-31 orders the build steps of `automata.config.ts` alone, and A-32a, which makes `ExtensionManifest`, orders those of extensions. `automata dev` leaves the hot-reload socket of Vite unset, so each page uses its own origin, and the session cookie is `Secure` by the scheme of each request. The key `t` makes a new token and ends every earlier session that is not on the loopback. A step takes `stepDistance` from `distanceSinceStep` and keeps the rest. No unit is added. The spec had 92 units then.
- **Amended 2026-12-25:** one more owner decision (A25). The animation of a 3D character comes from a dataset first. The default source is motion capture under an open licence that allows commercial use: CC0, CC-BY 4.0 or MIT. A build step that the framework writes itself, under MIT and from the BVH format alone, reads the capture and fits it, through a `BoneMap3D` and `HumanBone3D`, to the skeleton and the rest pose of a base figure template. It writes a deterministic GLB and `clip3D` metadata: the GLB holds the fitted joint curves, the `clip3D` file names that GLB and its clip, and both are the same bytes on every run (section 10.5). The clip data keeps the licence of its dataset, every line of code stays MIT, and section 9.5 has the row and the credit. No code of a non-commercial research repository is copied or ported, and no raw archive of motion capture is in this repository. Curated clips of 100STYLE, under CC-BY 4.0, are the starter set for walking and running. For every further animation an open dataset is looked for online before anybody makes the animation by hand. Procedural poses and IK stay for what is laid over a clip while the game runs, and for where no fitting dataset is found. All of it is work of M4A.1, after Gate A. A-28, A-28a, `ClipFile3D` and every approved hash and digest stay as they are through Gate A. No unit is added. The spec has 92 units.
- **Amended 2026-12-26:** [A26](#a26-radial-lights-and-grounded-sprite-shadows) adds opt-in radial lights and grounded sprite shadows after Gate A. A look still lights the whole frame when present. The [radial light units](2026-12-26-2d-radial-and-grounded-shadows-design.md#the-units) fall outside the 92 units of Spec A.
- **Repository baseline:** `main` at `925c44fb`. Every count and symbol below was read at that commit unless a line says otherwise.
- **Version line:** `0.0.1-preview`. This is a clean break. There are no deprecated aliases and no compatibility packages.
- **Starts after:** RF-11 (`#487`) merges and Gate RF passes.
- **Ends before:** the rest of the 3D work, the rebuilt examples, Spec B (Automata Studio) and the owner's 3D sample game remake (`R5-7`) with the public 2D sample game beside it (A22). Section 10.5 has the whole order.

**Evidence labels.** *Measured* means a script or a command counted it at the baseline. *Inferred* means it follows from code that was read. *Planned* means this spec proposes it and nothing has tested it yet. Tables of current code are measured. Tables of the result are planned.

**Decision labels.** `A1` to `A26`, `C1`, `C2` and `Q1` are owner decisions and are fixed. `S1` onward are choices this spec makes to carry them out. The audit may reject any `S` choice. Open decisions marked `[!]` are listed in section 10.6. The closed ones stand below them.

**Read section 1.5 first.** It holds the engineering standards and the review checklist that blocks every pull request in this spec.

| Id | Owner decision |
| --- | --- |
| A1 | Merge `vintage-3d` and `modern-3d` into `@automataframework/3d` as `/vintage` and `/modern`, on one renderer. Keep every other package. A14 says which renderer. |
| A2 | Clean break. Move tests and examples to the new API and delete the old glue in the same unit. No shims. |
| A3 | `@automataframework/2d` becomes a module of the engine. A8.2 and A11.6 add to this and remove the limit "nothing else changes in 2D". *Replaced in part by A14:* the first form kept PixiJS as the sprite renderer. |
| A4 | Modern Medium, High and Ultra are WebGPU only. On WebGL2 the `modern` preset draws at its `low` values. *Replaced in part by A14:* the first form asked for real `.wgsl` and `.glsl` files, with both languages kept only for shared, Vintage and Low-tier passes. A shader is now written once, in TSL. TSL is part of `three`, so there is still no shader compiler dependency. |
| A5 | One provider-neutral `SyncPort`, with a Local-First adapter and a Cloudflare Durable Objects and R2 adapter. |
| A6 | One `automata export` command and one runtime `HostPort` for `web`, `itch`, `ruken`, `wavedash`, `desktop` and `mobile`. |
| A7 | Game Director and Scene Director are separate, and seven data and runtime contracts let Spec B plug in with no later rewrite. No editor interface code lives in the Framework. |
| A8.1 | One `FeelTable` in `core`, stored as `config/feel.json`, turns gameplay events into sound, particles, camera, hitstop, slow motion, flash, squash and haptics. It works the same in 2D and 3D, takes the largest impact in a tick once, and obeys the player's access settings. |
| A8.2 | `@automataframework/2d` stays lean: crisp sprites and tilemaps, plus opt-in render nodes for depth planes with haze, 2D light and shadow, water reflection, bloom and palette snap, plus forgiving platformer movement. High-effort painting and scene craft belong in the examples and in the `author-2d-scene` skill, not in a package. *Replaced in part by A17:* light, shadow and bloom in a 2D game come from a look. Haze is a mix on the card, palette snap is a screen filter, and water reflection is a stock shader. No light node is built. *Replaced in part by A23:* the platformer movement is the floating capsule of `@automataframework/physics/2d`, and `2d` holds no mover. |
| A8.3 | Directors gain `holdControls` per beat, named values for qualities, a configurable music crossfade, and schemas for missions, world state, character schedules and pacing. |
| A8.4 | This repository is free and open source. It holds no billing, telemetry, sign-in or Studio code. Automata Studio is a separate closed-source product and uses only public contracts. A11.5 makes every package MIT. |
| A8.5 | Full words in every name, with no exception. `createMesh*` and `createImage*`, never a shortened prefix. Type names that clash today are resolved in the clean break. |
| A9 | Engineering standards. Established patterns by name, DRY, KISS, YAGNI, SOLID and separation of concerns, and code written for a person who reads it cold. This is a blocking gate in every unit. |
| A10.1 | `packages/sample-3d` gets a mechanical API update only. No content, art or gameplay changes before `R5-7`. |
| A10.2 | A fast shader compile check runs on every pull request. The owner approved this workflow change. Since A14 the check builds every TSL module for WebGPU and for WebGL2. |
| A10.3 | An *effector* is a general volume that acts on what is inside it: wind, a force, a trigger, or an extension's own effect. |
| A11.1 | **Plain words.** `createEngine`, `EnginePlan`, `Simulation`, `SimulationView`, `Renderer`, `Module`. Four schedules: `onStart`, `onTick`, `onPrepare`, `onDraw`. Data is a `trait` or `shared`. Every signal is an `event`. Order is a `group`. |
| A11.2 | **The style to teach is "Bevy, but simple".** Plain functions in `systems: { onStart, onTick, onPrepare, onDraw }` come first in every guide. `update` is an optional short form. |
| A11.3 | `plainLook3D()` stays as a small built-in look until `R5-8` removes the last fixtures that use it. |
| A11.4 | Public documents may name Automata Studio. |
| A11.5 | **Every package is MIT, with no exception.** `art` keeps the MIT library `unfake.js` and loses only its GPL part. Every generated pixel-art picture goes through that pipeline and is quantized. One that is not is refused. |
| A11.6 | 2D is orthographic 3D with 2D sprites. A small spike tested the MIT package `@pixi/3d` 0.2.1 before any renderer code, and it failed (A-01b). A second spike then tested `three`, and A14 follows from it. Section 3.11 holds both records. |
| A11.7 | Extensions describe themselves in a file, show up in Automata Studio and the CLI by themselves, and can be left out of a build. Every starter and example opens in Automata Studio, and a test proves it. |
| A11.8 | Garments and splats follow general rules. A new outfit needs no code. The part that changes a bake waits until after Gate A, so no bake changes in this spec. |
| A11.9 | Base figures are templates in files, so any project can bring its own. The two of today are the defaults. |
| A11.10 | The queued rows `8-i` (smooth motion on fast screens), `8-n` (a load forgets held buttons), and `9-data` (formats, ids, references) are part of this spec. The shell and 2D contracts of row `14-api` are finished work, and this spec keeps them. |
| A12 | **Presets only, and no separate modes** (2026-12-22). There is one flat `LookSettings3D` on one render graph. `vintage` and `modern` are named starting presets. `low`, `medium`, `high` and `ultra` are starting presets over pass settings, each of which is changed alone, and only the device limits them. The same holds for cameras. Since A17 the light of a 2D game is the light of a look, so the same file holds it. No setting is refused because of another setting. The approved looks are held through Gate A: the two presets keep their settings and their numbers, and their pictures change only by rule P3 (A15). What only holds them still is a temporary shim, and M4A.0 removes it. A4 stays, as a fact about the device. |
| A13 | **Five bundles of contracts** (2026-12-22): rendering and shaders, skeletons and animation, adaptive audio, 2D depth and level data, and stable ids with tool, screen and language contracts. This spec makes each contract and seam once, in M1 to M3b. Each is off, empty or absent by default. The heavy passes and solvers come in M4A and M4B (section 10.5). Section 12.11 lists them as F-22 to F-29. |
| A14 | **One renderer for 2D and 3D** (2026-12-23). `pixi.js` and the framework's own GPU layer go. `three`, pinned at exactly 0.188.0, draws both through `WebGPURenderer`, into one picture with one depth buffer. Shaders are TSL. WebGL2 is the automatic fallback of that renderer. The classic `WebGLRenderer` is used only if Safari, WebKit or SwiftShader stops `WebGPURenderer`, and that is a new question for the owner. Phase 2 goes on while phase 3 is revised. This replaces the renderer parts of A3, A4 and A11.6. |
| A15 | **Pictures may change for the swap. Numbers may not** (2026-12-23). A golden picture may be recorded again where a unit moves drawing onto `three`. An independent visual review checks each new picture, and the owner signs it off. State hashes, replays and every bake digest stay equal, bit for bit, through Gate A. So a new encoder, simplifier or light baker waits for M4A or M4B. Rule P3 in section 1.3 is the working form. |
| A16 | **Outside packages by measurement** (2026-12-23). The audit of that day measured each candidate. Section 8.6 is the list: what is adopted and at which unit, what is tried first, what waits and what stays the framework's own code. Each package still needs the owner's approval at its unit, an exact version and a line in the third-party notices. The light baker of M4B.2 is a Rust program behind a boundary of plain binary and JSON files, and a shipped game stays TypeScript and `three` only. |
| A17 | **One sprite, three shading modes, one light model** (2026-12-24). *One sprite:* a sprite is a real textured quad in the world, with a pivot, flips, a sorting layer and order, `pixelsPerUnit` and crisp sampling, on a 2D stage and in a 3D scene alike. In 3D it may turn to the camera in one of three ways. The quad and its unlit shader live in `core/render`. `2d` never depends on `3d`, and a 2D game that lights nothing ships no shader of a look. *Three modes:* every material and every drawn thing is `lit`, `unlit` or `raw`, and `lit` is the default of a material. `unlit` skips lights and shadows and stays in the scene pass, so it takes fog, the tone curve, bloom and the screen filters. `raw` is drawn after the tone step in display values, with the depth test of rule S29, so a texel keeps its bytes. One model, figure or sprite may override its material for itself. *One light model:* `Light3D`, `Material3D` and `Atmosphere3D` light a lit sprite and a 3D thing alike. The separate 2D light pipeline of A8.2 is not built, and its stylizations are a screen filter and small opt-in passes. *Timing:* all of it lands in this spec, before Gate A. Shading comes right after A-24d, which stays as it was written, and sprites come beside A-25b and A-26. Every approved picture, every preset file of A-24 and every frame of the record stays as it is. Rule S30 in section 5.1 and rule S31 in section 3.6 are the working form. |
| A18 | **Game state lives in Nano Stores that the simulation owns** (2026-12-24). `atom`, `map` and `computed` of `nanostores`, pinned at exactly 1.5.5, and `deepMap` of `@nanostores/deepmap`, pinned at exactly 1.0.0, are the first way to hold game-wide state in `core`. This takes back rule S14, where a game changed plain shared objects. Entities stay in Koota. No store of game state is a module-level global: each simulation makes its own. A save writes `store.get()` as plain JSON, so every state hash of A-01 stays equal, bit for bit. A load or a rollback puts the values back and calls no listener with an old value. A-13b does it before Gate A, for `core`, both starters, the HUD and the shell. The public examples follow as M5 makes them again. Rule S32 in section 2.2 is the form. |
| A19 | **`@pmndrs/klipp` draws the camera** (2026-12-24). The MIT package, pinned at exactly 0.20.1, sits behind one adapter in `packages/3d/src/cameras/`: its bodies `OrbitFollowBody` and `SplineDollyBody`, its aims `HardLookAtAim` and `PanTiltAim`, `FollowZoomExtension` and `ConfinerExtension`, blends by priority, and impulse and noise that obey `lessMotion`. The framework's collision arm and wall fade join through `addExtension`. The yaw of the camera and the request stack stay the framework's own numbers in simulation state, so replays, saves and rollbacks stay exact to the bit. This takes back choice F1 of the camera design of 2026-12-20 and the test `CAM-2` that held it. A-26b does it, right after A-26 has made the rig. Sections 6.2 and 8.6 are the form. |
| A20 | **One way to make and to delete content, and an optional scaffold** (2026-12-24). `create_content` and `delete_content` work for every registered content kind from its schema alone, as `automata create <kind> <id>` and `automata delete <kind> <id>` and as MCP tools of those two names. Automata Studio and an agent use the same code. `scaffold_code`, which is `automata new system\|shader\|module <name>`, writes the first lines of a TypeScript file and wires it in. It is a paved road and no gate: a TypeScript file is still edited directly. A-31 makes the three, and A-35 teaches them with `edit`, `rename` and `press` as the default way to work. Section 7.3 is the form. |
| A21 | **Names lose a `3D` that says nothing** (2026-12-24). `@automataframework/2d` and `@automataframework/3d` stay two packages. `base-3d` becomes `base-figures`, `characters-3d` becomes `characters` and `build-3d` becomes `world-builder`. A shared idea such as a sprite, a material, a light, a camera, a shader or grade settings carries no suffix. `2D` stays on what is 2D alone, and `3D` stays only where a real pair of a 2D and a 3D form needs it. One mechanical unit, A-33b, does it right before A-34 and A-35, so the front door and the skills publish the final names and phases 2 to 4 see no rename. Section 8.1 is the form. |
| A22 | **Six languages in every public example, and a public 2D sample game** (2026-12-24). Every public example has complete message files for `en`, `es`, `pt`, `ja`, `zh` and `ko`, and `automata check` holds that. The internal `packages/examples-3d/*` keep `["en"]` through Gate A, so the hashes of A-01 stay frozen. A public 2D sample game is made beside the remake of the 3D one: a playable vertical slice with tilemaps and terrains, forgiving platformer movement, sprite clips, lit and unlit sprites in 2D and 2.5D, pixel art and all six languages. `xikhar/pixelcore` at `8c77ab40` stays the reference for the art, the feel and the craft of 2D. The Site shows 2D, 2.5D and 3D as equals. All of it is work after Gate A (section 10.5), and `docs/queue.md` carries it. |
| A23 | **Opt-in 2D physics, one set of body types, one character controller** (2026-12-24). *2D physics:* `@dimforge/rapier2d-deterministic-compat`, pinned at exactly 0.21.0 under Apache-2.0, lives in `@automataframework/physics` behind the entry `/2d`, beside the 3D entry of today. A game that does not import that entry downloads none of it. The entry loads no file of `@automataframework/3d`, of `three` or of the 3D build of Rapier, and `2d` and `3d` never import `physics`. It gives saves and rollbacks by snapshot, layers and masks, sensors, ground tags, `worldQuery2D`, `touches2D`, the shapes `box`, `circle`, `capsule` and `hull`, and merged static colliders made from the `solid` table of a `tilemap2D`. *Body types:* a body is `static`, `rigidbody` or `kinematic` in `bodySchema2D` and in `bodySchema3D`. A file that says `fixed` or `dynamic` is still read, as `static` and as `rigidbody`, and no state hash and no frame hash of A-01 moves. A kinematic body is moved by a velocity or to a place, in 2D and in 3D. *Character controller:* the floating capsule is the default one in 2D and in 3D, and one pure function in `core` holds the jump timing of both. In 2D it has the modes `sideView` and `topDown`. This takes the place of the pure TypeScript mover of A8.2. In 3D its movement hashes stay equal, bit for bit, and it gains the scene component `characterController3D`. Every name of such a pair keeps its `2D` or `3D` (A21). A-25d and A-25l do it, before Gate A. Rule S33 in section 3.8 is the form. |
| A24 | **Live device preview, the 2D sample game, extension hooks, and what goes upstream** (2026-12-24). *Device preview:* `automata dev` starts the development server and prints its address as a QR code. `--lan` serves the local network. `--tunnel` starts the outside program `cloudflared` for an HTTPS address, so a phone gets WebGPU, a gamepad and sound with no certificate. Each start makes a random token, content writes are off beyond the own machine unless `--allow-writes` is given, and each connected page reports its errors, its backend and its frame times to the terminal. `uqr`, pinned at exactly 0.1.3 under MIT with no dependency, draws the code. It lives in `tools` alone, and no byte of it reaches a game. A-24f does it, right after A-24d and before Gate 2. *2D sample game:* the public 2D sample game of A22 is a side-view platformer with an overworld and stages. The overworld joins the stages as nodes on a map. A stage has a regular exit, it may have a secret exit that opens another way on the map, and it has a checkpoint at its midpoint. The twist is a satire of capitalism. The player owes a debt, and each payment has a deadline. While the payments are made, the game is bright, cheerful, classic platforming. When the player misses a deadline, the tone, the lighting and the music shift, and a loan shark hunts the player across the stage. It has lit pixel art, the `floatingCapsule` in `sideView` on the opt-in Rapier 2D, one-way ledges, crates to push, dynamic lights and torches, water that mirrors, the `FeelTable`, and `pacing` with a shift of tension in the music. `xikhar/pixelcore` stays its reference for craft, and it is in all six languages (`en`, `es`, `pt`, `ja`, `zh` and `ko`). *Extension hooks:* three small additions in phase 5, so that an extension from outside never needs a breaking change of `ExtensionManifest` in M4: build and watch steps on a `ToolModule` (A-31), deterministic state of an extension inside the save (A-32a), and presentation flags that a game or an extension registers (A-32a). *Upstream:* every general upgrade of characters, of the cloth extension, of splats, surfaces, light, fracture, volumes and screen passes goes into the public M4A and M4B. Only private render looks, private palettes and atlases, and private character and damage extensions stay outside this repository, and M4B.8 proves that they plug into the public seams with no fork. *Cloth:* the heavy cloth solver on the processor is dropped, because a phone cannot pay for it. `@pixiv/three-vrm-springbone`, pinned at exactly 3.7.0 under MIT, moves the chains of hair, capes and cloth, with an optional sheet of cloth as a compute pass of `three/tsl` on WebGPU. Both are presentation and feed no hash, and they ship as the first real extension with an `ExtensionManifest`. Sections 6.7, 7.3, 8.6 and 10.5 are the form. |
| A25 | **Dataset-first 3D animations** (2026-12-25). *Source:* the animation of a 3D character comes by default from a motion-capture dataset under an open licence that allows commercial use: CC0, CC-BY 4.0 or MIT. A build step fits it to the skeleton and the rest pose of a base figure template (section 12.8): the `BoneMap3D` of the source dataset names its joints by `HumanBone3D`, and the template's own `boneMap` names the joints that they land on. The step writes a deterministic GLB and `clip3D` metadata. The GLB holds the fitted joint curves, and the `source: { model, clip }` of the `clip3D` file names that GLB and its clip, so `ClipFile3D` stays as it is and the curves stay in GLB. Both files are the same bytes on every run. A starter clip that is baked onto a base figure template plays on it directly in `onTick`, with no `retarget` modifier while the game runs, so it stays deterministic and inside the simulation hash. The framework writes that BVH importer and that retargeter itself, under MIT and from the BVH format alone. *Never:* no code of a non-commercial companion repository of a research paper is copied or ported, such as the ones that come from AI4Animation. No raw archive of motion capture, which is gigabytes large, is in this repository. Each dataset has its credit in `THIRD_PARTY_NOTICES.md`. *Where the clips live, and their licence:* the curated starter pack lives in `packages/base-figures`, beside the base figure templates, which is `base-3d` until A-33b. A clip that a project imports lives in the content folder of its game. Clip data keeps the licence of its dataset, and every line of code stays MIT. M4A.1 updates `tests/licences.test.ts` so that it allows clip data under a verified CC0, CC-BY 4.0 or MIT and keeps all code strictly MIT, and M4A.1 carries the CC-BY 4.0 credit from `THIRD_PARTY_NOTICES.md` into every exported game that ships those clips. *Starter set:* curated clips of 100STYLE (`https://www.ianxmason.com/100style/`, by Ian Mason, Sebastian Starke and Taku Komura) are the first set for walking and running. It is under CC-BY 4.0, at 60 frames a second, as BVH files of a 28-bone XSens skeleton, in 100 styles, and its `Frame_Cuts.csv` says where each clip is cut. *Every further animation:* a clean dataset under CC0, CC-BY or MIT is looked for online first, and its licence is checked at the original source, before anybody makes the animation by hand. *Procedural:* poses and IK made by code, which are `twoBoneIK`, foot planting, reach and look-at, stay for what is laid over a clip while the game runs, and they are the fallback where no fitting open dataset is found online. *Before Gate A nothing moves:* A-28, A-28a, `ClipFile3D` and every approved state hash and bake digest stay as they are through Gate A. The importer and the curated 100STYLE starter pack land in M4A.1. Section 10.5 has the work, section 9.5 has the licences, and section 12.4 has `HumanBone3D` and `BoneMap3D`. |
| A26 | **[Radial lights and grounded sprite shadows](#a26-radial-lights-and-grounded-sprite-shadows)** (2026-12-26). A17 holds through Gate A. After it, a game can opt into `@automataframework/2d/light`. With a look, the look draws all light. Without a look, `lightModule2D` draws it. No frame uses both. |
| C1 | Content principle. Every game content kind is editable data with annotated, versioned Zod schemas, stable ids, reference checks, migrations and one `AtomicOp` protocol. |
| C2 | Module policy. Cohesive modules with a soft budget of about 400 to 500 lines replace micro-folders. Dependency and boundary tests stay strict. |
| Q1 | Sequencing. This spec is M1, M2, M3a and M3b of the roadmap in section 10.5. It runs right after RF-11 and Gate RF, and work goes straight on from the approved specs. |

### A26. Radial lights and grounded sprite shadows

The owner approved the [radial light design](2026-12-26-2d-radial-and-grounded-shadows-design.md#how-this-spec-amends-spec-a) on 2026-12-26. This amendment takes effect after Gate A. It leaves all M3b units and their acceptance criteria unchanged.

| Place in Spec A | Through Gate A | After this amendment |
| --- | --- | --- |
| `A17`, "the separate 2D light pipeline of A8.2 is not built" | Holds. | A small light entry for 2D is built, opt-in. It is not the withdrawn pipeline. It has no atmosphere kind, no lamp trait, no light node type, no bloom and no normal maps. A light is a component, as `light3D` is. |
| `A17`, one light model | Holds. | Holds in every game with a look. The look still draws all light. A game with no look has the 2D light entry as its one light model. No frame is lit by both. |
| `A17`, `2d` never depends on `3d`, and a game that lights nothing ships no shader of a look | Holds. | Holds. The light entry imports nothing of `3d`. A game that does not import the entry ships no file of it. |
| `A8.2`, "opt-in render nodes for 2D light and shadow", replaced in part by `A17` | Replaced. | Restored in a narrow form. The opt-in part is the entry `@automataframework/2d/light`. Bloom, haze, palette snap and water stay where `A17` put them. |
| Section 3.6, a `lit` sprite with no look is drawn `unlit` with a note | Holds. | A `lit` sprite takes the light of the game. That is the light of a look when one is mounted, and the light of `lightModule2D` otherwise. With neither it is drawn `unlit`, and the note names both fixes. |
| Section 3.6, an `occluder2D` casts into the shadow maps of the look | Holds. | Still true, with no change, for every `light3D`. It also casts a radial shadow for every `light2D` on its plane. |
| Section 3.6, the type `Occluder2D` and its field `oneWay` | Holds. | `oneWay` keeps its one meaning and its note. It is read by the shadow maps of a look alone, and no radial light reads it. The type gains the field `litInside`, which only a radial light reads. [The component `occluder2D`](2026-12-26-2d-radial-and-grounded-shadows-design.md#the-component-occluder2d) has both. |
| Section 3.6, "Quality is the look's. There is no second table of presets." | Holds. | Holds in a game with a look. Its one level is the level of the look. `lightQualityPresets2D` is read at that level and gives only the numbers that a look has none for: the radial shadow map, the soft samples and the ground shadows. Both tables cap the count of lights, and the smaller cap wins, as [What happens over a cap](2026-12-26-2d-radial-and-grounded-shadows-design.md#what-happens-over-a-cap) says. In a game with no look `lightQualityPresets2D` is the one table. |
| Section 3.6, "A lit 2D scene at `low` may turn every shadow off" | Holds. | Holds for the shadow maps of a look. A radial light keeps its shadow at `low`, for up to four lights. |
| Section 3.10 and acceptance 22 of section 10.3, the search for 2D names of lights | Holds. Unit `A-25c` and Gate A run it as written. | `RL-0` gives the search an allow list of exactly the names in [Public API and content schema](2026-12-26-2d-radial-and-grounded-shadows-design.md#public-api-and-content-schema). Every other withdrawn name still fails it. |
| Section 3.10, size of `packages/2d` | Holds. | **A26, amended by the owner on 2026-12-27.** The root still reaches at most eight modules and at most 3,500 non-shader source lines. [Every edit of the root, with its budget](2026-12-26-2d-radial-and-grounded-shadows-design.md#every-edit-of-the-root-with-its-budget) accounts for 3,496 lines. The opt-in `packages/2d/src/light/*` may contain up to four non-shader modules, each with at most 700 source lines and together at most 2,200. They are `light`, `light/draw`, `light/geometry` and at most one more submodule for `RL-4`, `RL-5` or `RL-7`. The shader module `light/shaders` is excluded from both counts. |
| Risk `K-56`, a lit 2D game ships the 3D package | Certain. | True only for a game that wants the light of a look. A game with radial light alone ships no file of `3d`. |
| Unit `A-25i`, "an occluder in a game with no look does nothing and gets a note of `automata check`" | Holds. | True in a game with neither a look nor `lightModule2D`. The note then names both fixes. |
| Unit `A-25i`, the picture `shadow.png` | Provisional until Gate A. | [The A-25i shadow picture](2026-12-26-2d-radial-and-grounded-shadows-design.md#the-a-25i-shadow-picture) gives the disposition at Gate A and the later change of the example. |

---

## 1. Executive summary and preservation boundary

### 1.1 The problem

The algorithms in this repository work and are well tested. The wiring between them is what slows down every new feature. Six measured facts describe it.

1. **Ambient state.** `packages/core/src/features/context/context.ts` keeps a module-level `let current`. 64 exported functions in `core`, such as `isDown`, `playSound` and `hint`, read it. `provide(` appears in 16 source files and 86 test files. `partOf(` with a private `Symbol` appears in 19 source files. An `await` between `context()` and use loses the running game, so the 3D starter must save and restore it by hand.
2. **Three ways to open 3D.** `openStage3D`, `framePipeline3D` and `run3D` overlap. Eleven example files name `bothLooks`, and eight name `studioShell`, a wrapper that patches `stage.draw`.
3. **Two render packages with copied GPU code.** `vintage-3d` and `modern-3d` each have their own `resources3D`, `buffer3D`, target creation, pipeline creation and draw helpers beside the ones in `3d`.
4. **A render graph that does not run.** `renderGraph3D` returns lists of pass names. The real order is written by hand in `temporal-aa/post.ts` and `irradiance-volumes/pipeline.ts`.
5. **Shaders inside template strings.** 53 files hold about 1,189 lines of WGSL and 1,029 lines of GLSL as string literals. No editor, linter or shader tool can open them.
6. **Fragmented folders.** The packages have 530 feature folders for about 72,200 source lines, so the average folder holds about 136 lines. `characters-3d` has 14 `garment-*` folders.

Two more facts block an editor. Six content schemas are wrapped in `z.unknown().transform(...)`, so their structure cannot be read by a tool. Looks, grades, moods and Modern and Vintage materials exist only as TypeScript values.

### 1.2 The result

One mental model for 2D and 3D:

```text
defineGame({ modules, shared, traits, systems })
      |
      v
createEngine()  ->  build(): async, loads modules and content once
      |
      v
EnginePlan + ContentSet  ->  createSimulation(plan, content, start): synchronous
      |
      |  onStart    once for a new run
      |  onTick     60 times a second. Changes the game. Hashed, saved, replayed.
      v
Simulation  --- onPrepare (read only) --->  Renderer
                                              |
                                              |  onDraw   sprites and the 3D render graph, on one three renderer
                                              v
                                            picture
Simulation  --- effects --->  shell  --->  HostPort: sound, haptics, files, platform
```

A game is plain functions in a list. Each one receives the simulation, asks it for the things it needs and changes them. Nothing is found through a global. AutomataFramework is an AI-agent, code-first framework: every game is built and verified end to end through clean TypeScript, canonical JSON, TSL shader modules, and CLI/MCP with zero editor required, while Automata Studio exists strictly for the human-eye and human-hand refinements that make a game feel right.

### 1.3 Preservation boundary

**Rule P1.** Code in the *kept* list may move to another file and may receive an explicit argument in place of an ambient read. Its arithmetic, constants, iteration order and output do not change. A unit that needs to change one of these stops and asks.

**Rule P2.** The proof for P1 is the characterization corpus from unit A-01: recorded state hashes, recorded render-target hashes, shader text snapshots and baked asset digests. Rule P3 says what the proof is for a picture once the renderer under it changes.

**Rule P3 (A15, 2026-12-23). Numbers stay exact. A picture may be recorded again where the renderer changes.** The swap to `three` (A14) gives every shader a new text and every frame a new path through the GPU. A recorded frame hash cannot survive that, and the owner has allowed for it. The rule has four parts.

1. **What never changes through Gate A.** State hashes, replays and every bake digest stay equal, bit for bit. So do the numbers that a pure function hands to a shader: uniform blocks, light blocks, material numbers, vertex data, the names of the render nodes and their order. None of these depends on the renderer, so each keeps the proof that its unit names. A new encoder, a new simplifier and a new light baker all move a bake digest, so each of them waits for M4A or M4B (section 8.6).
2. **What may change, and where.** A recorded frame hash or a golden picture may change only in a unit whose row in section 10.2 names this rule, or in one whose row names the frames that change and the reason. Two units name this rule, and they are the units that move drawing onto `three`: A-22 for the 2D stage and A-24d for 3D. Three more name frames of their own, as point 2 of section 10.3 lists them: A-13a, A-25a and A-27. Those three change what a game does and not what draws it, so this rule gives them nothing beyond their row. Every other unit compares with the newest record. Phase 2 has no unit of either kind.
3. **How a changed picture is accepted.** The unit shows the approved picture, the new one and a picture of their difference side by side, for every frame of the corpus that changed. It gives the count of pixels that differ by more than one colour level, and where they lie. An independent visual reviewer on Opus 5.5, who had no part in the unit, accepts a difference only when the renderer explains it: one level of rounding, the filtering of an edge, or the order of samples in a blur. A change of shape, light, colour grade or draw order is a defect of the unit, and so is anything a player would call another look. Where a pass starts from a node of `three` in place of the framework's own arithmetic (section 5.4), the row names that pass, and the reviewer judges it against the approved look. If the node cannot match the look, the unit keeps the framework's arithmetic, written in TSL.
4. **Who says yes.** The owner signs off every new picture, and no reviewer's yes stands in for that. A unit merges with its new pictures as a provisional record, and the tests compare with that record from then on. The approved golden picture stays in the repository beside it, unchanged and under its own name, until the owner has said yes. The unit asks the owner as soon as the reviewer has passed its pictures. Gate A does not pass while one picture is unsigned (section 10.6). **A repair that the owner asks for counts under the unit that recorded the picture.** When the owner sends a picture back, the repair is a pull request of its own that names that unit and this rule. It shows the same three pictures, gets the same review and records again, and no other unit's row has to name it. **The signature for 3D comes early.** A-24e and A-24b do not merge before the owner has signed the 3D record of A-24d. If the owner sends a picture back, its repair comes first. So taking the swap back never has to cross the units that follow it (section 10.1, rule 8).

The first drafts of this spec asked for equal frames, bit for bit, in every unit of phase 3. Where a later section still says "frames equal", it now means: equal to the newest record, and a record changes only by this rule.

**What a bake digest covers.** It covers everything in a baked file except its *stamps*. A stamp is a hash of a source or of a stamped file. It shows where a file came from, and no geometry, weight, texture, splat point or light value is ever worked out from it. When a unit adds an id to a recipe, the stamp changes and the figure does not. The same holds for the `uid` line of section 4.2: no baker reads it, and it is in no baked output and in no `optionsHash`. *Measured:* these are all the stamps, and the digest leaves out exactly these bytes.

| Baked file | Stamp | Where it is written |
| --- | --- | --- |
| Authored figure (`.glb`) | `baseSha256` and `recipeSha256` in the JSON part, under `asset.extras.automataAuthor` | `characters-3d`, `author/author.ts:87-88` |
| Splat bake (`.splat.glb`) | `source` in its bake mark. The field `points` beside it is the hash of the output itself, so it is in the digest. | `3d`, `bake/bake.ts:30` |
| Built environment, `manifest.json` | `revision`, each `sha256` in `sources` and in `outputs`, the hashes `pictures`, `kits` and `palette`, and the record's own `sha256` | `build-3d`, `build/build.ts:84-99` |
| `world.json` and `colliders.json` | `revision` | `nav/world.ts:113`, `colliders/build.ts:70` |
| `light.bin` | Bytes 0 to 31, which are `lightHash3D`. The light values start at byte 32. | `light-probes/bake.ts:14-22`, read at `build.ts:148` |
| Prepared model, picture and sound, `manifest.json` | `source.sha256`, `source.faces`, `optionsHash` and each `sha256` in `outputs` | `asset-source/source.ts:107-110`, `picture-classes/manifest.ts:41-46`, `sound-classes/prepare.ts:59-61` |

`revision` is the hash of the plan in canonical form (`plan-compile/compile.ts:183`). Every output file is still in the digest by its own bytes, so leaving its hash out of `manifest.json` hides nothing.

- A-01 records the digest of each bake with all of these masked, and the stamps in a second list. A test plants a change in one light value and in one stamp, and shows that only the first moves the digest.
- The digest stays equal, bit for bit, in every unit through Gate A.
- A stamp may change only in A-14, A-14a, A-14b, A-17, A-17a and A-17d. A-14b is in the list because it formats plan files, and `sources[0].sha256` is the hash of the file as it is on disk. Each of these units runs the bakes again, shows that every digest is equal, and lists the new stamps.

| Area | Kept as is (measured at the baseline) |
| --- | --- |
| Simulation core | `serialize`, 64-bit FNV-1a `hashState`, entity `snapshot` and `restore`, seeded `random`, `randomInteger`, `randomPick`, `chance`, `mix3D`, timers, `stateMachine`, `ease` and `tween`, the topological `ordered` sort with its plain-language errors |
| Replay and rollback | `Play` format 1, `Memento`, 13 mementos for 12 rollback ticks, input delay 2, hash exchange every 30 ticks, duplicate-effect filtering in `collectEffects` |
| Saves | Slots `auto`, `1`, `2`, `3`, version steps, checkpoints, episode carry-over, New Game+ |
| 2D and shell contracts | The six contracts of row `14-api`, listed in section 3.4 |
| 2D | What a 2D game draws and in which order: sprites from an atlas, words made with Canvas 2D, tinted shapes, the edge-blur copy and `drawEntities2D`. The PixiJS 8 renderer under them is replaced by the shared `three` renderer (A14, unit A-22). A game that lights no sprite draws the same picture as today, by the measure of rule P3. |
| 3D geometry and content | GLB reader and writer, PNG codec, Gaussian splat reader and sorter, rigs, clips, two-bone solver, feet and reach solvers, shoulder and orbit cameras, camera collision, wall fade |
| Vintage rendering | Native 360-line grid, hybrid screen, edge reconstruction, retro light, contact pools, reflections, rain, decals, splat figures |
| Modern rendering | PBR, clustered lights, cascades, GTAO, temporal AA, bloom, exposure, ACES and AgX tone maps, water, skinned PBR, irradiance volumes, lightmaps, the `modernTiers3D` budget table |
| Characters | Body morphs, mannequin and garment pipeline, cloth binding, spring secondary motion and flexion as RF-11 leaves them, hair, skin paint, gait, speech, hands, troupe |
| Builders | Sector plans, 21 blueprint kits, anatomy, surfaces, lightmap and probe bakers, asset intake, simplifier, impostors, inspection and measurement |
| Physics and worlds | Rapier adapter, layers, floating capsule, queries, touches, built worlds, portals, walkers, maps, agent brains |
| Extensions | Levels, goals, paths, brains, items, skills, trade, stats, maps, talk, sequences, journal, tips, difficulty, life, and their Svelte screens |
| Shell | All Svelte screens, menus, navigation, touch controls, controls banner, access settings, words, themes, film capture, lobby and online play |
| Tools | `automata` commands, checks and messages, the 14 skills' content |
| Assets | `base-3d` figures and models, fonts, blueprint JSON kits, `art` output |

**For the two rendering rows and the 2D row, "kept" means the look.** The settings, the list of passes, their order and every number that reaches a shader stay. The shader text and the GPU code under them are written again, in TSL on `three` (A14). Rule P3 says how their pictures are compared. Splat figures stay the framework's own: the reader, the sorter and the projection are kept, and `three` only draws the ellipses (section 5.6).

**Replaced glue.** Each row names the unit that deletes it.

| Deleted | Replaced by | Unit |
| --- | --- | --- |
| Module-level `current`, `context`, `createContext`, `provide`, `partOf`, `reset`, `release` | `Simulation`, `Renderer`, `shared` | A-05c to A-11 |
| `registerPart`, `bindParts`, `runParts` | `sharedObject` | A-06 |
| Nano Stores in the game state | The state itself, which the HUD reads after each frame. *Taken back by A18:* A-13b brings Nano Stores back as stores that each simulation owns (rule S32). The store that went was one map for the HUD beside the state. | A-06 |
| Module registries `byName`, `byTrait`, `addUpgrade`, `addVersionStep` | Traits, kinds and versions held by the plan | A-11 |
| `openStage2D` context capture, internal 2D `run` | `module2D` | A-08 |
| `openStage3D`, `framePipeline3D`, `pipelineSwitch3D`, `run3D`, `Look3D` shader looks, `automataLook3D` | `module3D` with `vintageLook3D()`, `modernLook3D()` or `plainLook3D()`, and `ScreenFilter` | A-10, A-25 |
| The two settings types `RetroLook3D` and `PhysicalLook3D`, the `RangeError` for a setting of the other one, and the half of `modernTiers3D` that says which pass a tier may run | One flat `LookSettings3D` with `passes` (section 5.2). The budgets of the table stay. | A-24a makes the flat settings. A-24d deletes the two types. A-24b cuts the table down. |
| `FramePipeline3D` | Private behind `LookAdapter3D` from A-10. Then render nodes. | A-24d |
| `bothLooks`, `studioShell`, `__automata3D` patching | `module3D` options, `Remote` | A-10, A-30b |
| Packages `vintage-3d` and `modern-3d` | `/vintage` and `/modern` subpaths | A-09 |
| Pass-name lists from `renderGraph3D` | Executable graph with the same node names | A-23 |
| Shader template strings in WGSL and GLSL | TSL modules, one source for both backends (section 5.5) | A-21, A-21b and A-21c write them. A-24d deletes the strings, which all sit in `packages/3d`. |
| `pixi.js` under the 2D stage | The shared `three` renderer, held by `core/render` (section 5.3) | A-22 |
| The framework's own GPU layer: `packages/3d/src/gpu.ts`, `gpu/`, `gpu-webgl2/` and `gpu-webgpu/` | The same renderer | A-24d |
| Hard-coded `packs` list in `tools` | Tool modules | A-31 |
| Storage, download, full-screen, buzz and visibility code in six shell files | `HostPort` | A-31a |
| The compiled GPL core in `art` | TypeScript in the same package | A-01c |
| Figure names in `characters-3d` | `baseFigureTemplate3D` | A-17c |

**Kept only until Gate A (A12).** Four things stay in this spec for one reason: an approved look needs them to keep its numbers. They are the blocks `Material3D.retro` and `Material3D.physical`, the block `Light3D.retro`, and the setting `hybridScreen` with the Vintage hybrid screen behind it. Section 5.6 marks each one, a test lists them, and M4A.0 deletes them straight after Gate A (section 10.5). No new file may use one.

### 1.4 Non-goals

- No new 3D visual feature except the CRT and LCD filters, seeded particle emitters, and sprites in the world with the two unlit modes (A17). Each of these is off or absent by default. Approved looks do not move, and their pictures change only by rule P3. The contracts of A13 are seams and data. Each is off, empty or absent by default, so none draws or sounds in an approved picture or play. Their heavy passes and solvers are work for M4A and M4B.
- No 2D art tool in a package. Procedural painters, creature and body plans, figure rigs, cloth, ropes, global light bounce, light shafts, bitmap fonts and a music sequencer stay in the examples. Section 3.7 lists them.
- Smooth motion between ticks (row `8-i`) is the one visible change to every game. It changes no state.
- No new gameplay system beyond the feel table, opt-in 2D physics and the character controller of A23. Observers, scenes, tweens, timelines and the two directors give existing patterns one form.
- No editor interface code. The Framework ships schemas, ops, hooks and reports. Spec B draws them.
- No worker-thread simulation, no `SharedArrayBuffer` and no cross-origin isolation requirement.
- No claim of bit-equal floating point between different browser engines. The guarantee stays what the current tests check.
- No change to `packages/sample-3d` beyond the mechanical API update in decision A10.1.
- No billing, telemetry, sign-in or Studio code. Section 9.5 has the boundary and its test.

### 1.5 Engineering standards and the pull request review bar

**This section blocks merges.** A unit that passes every test and fails the checklist at the end of this section is not done. The owner's rules already ask for these patterns and principles (`docs/owner-rules.md`, 2026-12-01, 2026-12-02 and 2026-12-09). This section applies them to this refactor.

#### Write for a person who has never seen the code

1. **Names say what a thing is.** Use full words. A reader can tell who moves, what is hit and what is drawn without opening another file. `player.x += player.speed` passes. `state.game.x + 2` does not.
2. **The game's things have names.** A system receives the simulation and takes its things from it in the first line: `const { player, coin } = simulation.shared(yard)`. After that line it speaks only of them.
3. **One idea per line, and shallow flow.** Return early. Three levels of nesting is the limit. A long condition gets a name.
4. **One domain in one place.** A person follows a feature inside one module, not across fifteen small files. Section 8.3 sets the size.
5. **More than three plain values become named options.** The 2D draw calls are the exception. `drawCircle2D(renderer, player, radius, colour)` reads in the order people say it.
6. **Comments say why.** Write down the invariant, the unit, the limit or the reason. Do not repeat what the next line says.
7. **If a sample needs an explanation, change the API.** Do not write a longer explanation.

#### Established patterns, by name, where each one fits

A unit names the patterns it uses in its description and says which problem each one solves in that unit. A pattern that solves no present problem is over-engineering and is removed.

| Kind | Pattern | Where it is used here | Problem it solves |
| --- | --- | --- | --- |
| Software design | Dependency Injection | `simulation` and `renderer` are passed as arguments | Hidden global context |
| | Facade | `defineGame`, `startGame`, `isDown(simulation, ...)` | A beginner needs a few calls, not the whole runtime |
| | Builder | `createEngine` builds one frozen `EnginePlan` | Set-up order and late changes |
| | Strategy | Looks, export targets, eases, effectors, asset loaders | Switch statements that grow with each new kind |
| | Adapter | Rapier, `three`, the Cloudflare binding, each `HostPort` | An outside library's shape leaking into game code |
| | Repository | `AssetServer`, and `SyncPort` for content | Code that knows where files live |
| | Command | `AtomicOp`, recorded `Command`, `ToolCommand` | Undo, replay, and one action behind CLI and MCP |
| | Observer | `Events`, `observe`, the feel table | Gameplay that calls sound, camera and HUD directly |
| | Memento | The 13 rollback mementos and `WorldSnapshot` | Going back to an earlier tick |
| | Composite | Prefabs and nested scenes | One change that must reach every copy |
| | Object Pool | The 2D sprite pool, GPU targets of one frame | Garbage collection during play |
| Architecture | Layered | Host over render over simulation, and `modules.json` inside a package | Import cycles |
| | Ports and Adapters | `Stage`, `SyncPort`, `HostPort`, `RoomPort` | Browser, storage and platform code inside the simulation |
| | Microkernel | `Engine` plus `Module` | Core changes for every extension |
| | Event-Driven | Observers inside a tick, effects out of it | Systems that call each other in a fixed web |
| | Entity Component System | Koota entities, traits and systems | Deep class trees for game things |
| | Event Sourcing | The transaction log, and `Play` as a list of inputs | History, replay and sync |
| | Pipes and Filters | The render graph and the `ScreenFilter` list | One long hand-written frame function |
| Game programming | Game Loop | A fixed tick with an interpolated draw | Results that depend on frame rate |
| | Update Method | Systems in ordered groups | One large update function |
| | Double Buffer | `onPrepare` fills the frame and `onDraw` reads it. The renderer keeps the places of the last tick beside the newest. | Drawing half-updated state, and stutter on fast screens |
| | Dirty Flag | HUD publish, graph rebuild, canvas resize | Repeating work when nothing changed |
| | Spatial Partition | Rapier's broad phase, light clusters, tilemap chunks | Testing everything against everything |
| | State and Pushdown Automata | `stateMachine`, scenes, animation layers | Flags that contradict each other |
| | Type Object | Content kinds: a material, an enemy or a feel entry is data | A class for each variant |
| | Data Locality | Koota's trait arrays, typed arrays for splats and light | Slow loops over scattered objects |

#### DRY, KISS, YAGNI, SOLID and separation of concerns

| Principle | What it means here | What a reviewer sends back |
| --- | --- | --- |
| DRY | One home for each formula, schema rule, shader function and pipeline step | A second copy, or a helper written without a search for the first |
| KISS | A plain function over plain data is the first choice | A class, a generic type or a layer that a function would replace |
| YAGNI | Every option, hook and port has a caller or a test in the same unit | "We may need it later" |
| Single responsibility | A module has one reason to change | A file that loads, decides and draws |
| Open and closed | A new look, kind, filter or target is registered | An edit to a central switch |
| Substitution | Every adapter passes its port's shared test suite | An adapter with a special case in the caller |
| Interface segregation | Ports are small. `LookPort` and `CapturePort` are separate from `Stage`. | An optional member that most users leave empty |
| Dependency inversion | Simulation code names a port. The host supplies the adapter. | An import of a browser or platform module in a simulation file |
| Separation of concerns | Simulation decides, presentation shows, the host delivers | A draw call that changes game state |

#### Duplicates that exist today, and their one home

*Measured.* A script compared every function body in the 845 TypeScript files under `packages/*/src`. 16 bodies of more than 90 characters, spaces not counted, exist two or three times, which is 163 repeated lines. 12 of the 16 are copies between `vintage-3d` and `modern-3d`. A second script compared shader functions by name.

| Repeated today | Copies | One home | Unit |
| --- | --- | --- | --- |
| GPU helpers: `memory`, `mip3D`, `readTexture3D`, `glRead3D`, `unpackDepth3D`, `link3D`, `framebuffer`, two `attach` | Same text in both looks | Most have no home, because `three` owns every GPU object (A14). Both copies leave with the GPU layer. What a caller still needs, such as reading a target and `unpackDepth3D`, has one copy in `core/render`. | A-21 makes the one copy. A-24d deletes the old ones. |
| Figure helpers: `modelColumn`, `origin3D`, `splatLod3D` | Same text in both looks | `3d`, module `figure-draw` | A-22a |
| The type `ContactPool3D` | Same text in both looks | `3d` | A-22a |
| Same name, different text: `glImages3D`, `gpuImages3D`, `targetTextures3D`, `glVertices3D`, `gpuVertices3D`, `packScene3D`, `glScreen3D`, `glDraw3D`, `gpuDraw3D`, `glPipeline3D`, `gpuPipeline3D`, `figureData3D`, `figures3D` | One in each look, and one for each backend | One function over the shared renderer, in `core/render` or `figure-draw`. The `gl` and `gpu` pairs fall away, because `three` chooses the backend. A real difference between the looks is a parameter. | A-22a, A-24d |
| Shader functions `skinMatrix` and `slope` | 3 and 4 copies in WGSL, and the same again in GLSL | One TSL function each, in the modules `shared/skin` and `shared/splat` | A-21 |
| Smooth curve `t * t * (3 - 2 * t)` | 7 files | `smoothStep` in `core` | A-05a |
| Scale a 3D vector | 5 functions in `3d` and `characters-3d`. `core` has `scale2D` and no `scale3D`. | `scale3D` in `core` | A-05a |
| Dot and cross product in `light-areas` | A copy of `dot3D` and `cross3D` | The `core` functions | A-05a |
| Quaternion product | The same function in `3d` and `characters-3d`, and an array form in `clips` | `multiplyQuaternions3D` in `core` | A-05a |
| Colour: sRGB to linear, brightness weights | 3 files and 2 files. The Oklab conversion is private to `build-3d`, and palette snap needs it too. | One `colour` part of `numbers` in `core` | A-05a |
| Seeded generator in `bake-sample` | The algorithm of `seededRandom` | `seededRandom` | A-05a |
| SHA-256 of bytes | 3 helpers in Node code | `3d/bake` | A-05a |
| Edit distance, and the "Add ... to extensions" message | `core` and `tools` | `core` | A-05a |
| Line number of a key in a JSON text | 4 equal formulas in `shell` and `tools` | `core`, beside `locate` | A-05a |
| The `issue(path, message, fix)` helper in schemas | 14 local copies in 13 files | `explain` and `check` on `kind()` | A-14 |
| Jump forgiveness: late jump, early press, short hop, light top of the jump | In `physics` for 3D. 2D would need a second one. | One pure function in `core` for both | A-25l |

Two copies join only when the characterization corpus stays equal, because rule P1 protects arithmetic. If two copies round differently, the unit keeps both and writes down why. The small PNG reader and writer in `art` stay apart from `readRgba3D` in `3d/bake` and `writePng` in `build-3d`. `art` depends on no other package of this repository, and `tools` and `build-3d` depend on `art` (section 8.2). `writePng` cannot change either, because its bytes are in the bake digests.

**Kept true by a test.** `tests/duplicate-code.test.ts` runs the same two comparisons on every pull request. It fails on a repeated function body or a shader function with two definitions. From A-21 a shader function is a TSL function, so the second comparison reads the exported names of the TSL modules. Its allow-list needs a reason for each line and starts with the rows above. Each unit removes its rows.

#### The blocking checklist

The author answers each row in the pull request with a link to the evidence. The reviewer answers it again without reading the author's answers. One "no" blocks the merge.

| # | Question | Evidence |
| --- | --- | --- |
| 1 | **Cold read.** Can a person who has not seen the change read its main file once and say what it does in two sentences? | The reviewer writes the two sentences |
| 2 | **Names.** Does each public name say what the thing is, in full words, with `2D` or `3D` where both forms can exist? | The changed lines in the public API list |
| 3 | **Flow.** Is every function shallow, and does it do one thing? | The lint result, plus the longest new function |
| 4 | **Patterns.** Is each pattern named, and does it solve a problem that exists in this unit? | One line per pattern |
| 5 | **DRY.** Did the author search for an existing helper? Does the duplicate test pass with fewer allowed rows, or the same? | The search, and the test |
| 6 | **KISS and YAGNI.** Does every new option, type parameter, hook and port have a caller or a test here? | The caller's name |
| 7 | **SOLID and separation.** Does simulation code stay free of render and host imports? Does each adapter pass the shared suite? | The module graph test and the port suite |
| 8 | **Comments.** Does each comment give a reason that the code cannot show? | The reviewer's reading |
| 9 | **Samples.** Does each sample read like a description of the game? | The reviewer reads it aloud |

Unit A-02 adds this list to `REVIEW.md`. Unit A-34 adds it to the pull request template.

---

## 2. Unified core runtime (`@automataframework/core`)

### 2.1 Vocabulary

The model is Bevy's. The words are plain English. A person can guess what each one means.

| Term | Meaning | Lifetime |
| --- | --- | --- |
| `Engine` | Made by `createEngine`. Collects modules, systems, traits, shared things, events and content kinds. | Until `build()` |
| `EnginePlan` | The frozen result. Sorted schedules, trait table, kinds and version steps. It holds no content. | One per page or test |
| `Simulation` | One running game. The only thing `onTick` may read or change. | One run |
| `SimulationView` | The same game, read only. `onPrepare` receives it. | One frame |
| `Renderer` | Everything that draws: canvas, GPU, pictures of this frame. | One stage |
| `Module` | A named unit that adds to an `Engine`: 2D, 3D, physics, or a game's own part. | Until `build()` |
| `trait` | Data on each of many things: `enemy`, `position2D`. | Its entity |
| `shared` | Game-wide data: the player, the score, the weather. | Its run |
| `event` | Something that just happened: `Events.hit`. | The moment it is triggered |
| System | A plain function in one of the four schedules. | |
| `group` | A named list of systems, for when another part must run before or after it. | |

| Bevy says | This engine says |
| --- | --- |
| `App`, `Plugin` | `createEngine`, `Module` |
| Main world, render world | `Simulation`, `Renderer` |
| `Component`, `Resource`, `Event` | `trait`, `shared`, `event` |
| `Startup`, `FixedUpdate`, `Extract`, `Render` | `onStart`, `onTick`, `onPrepare`, `onDraw` |
| `SystemSet` | `group` |

**Two meanings of one word.** In this spec a *module* is an engine module. A folder under `src/` is a *source module*, and section 8 is about those.

**S1. `Renderer` is not a Koota world.** Koota 0.6.6 allows 16 worlds in one process. Replays, rollback checks and tests already make several. `Renderer` is a typed store of its own, so nobody can query simulation traits from it by accident.

**S2. The plan is built once, and simulations are made without waiting.** Rapier's WebAssembly and the content files load in `build()`. A retry, a replay or a test then calls `createSimulation` with no `await`. No context has to be carried across a promise.

### 2.2 Shared things and simulations

```ts
import type { ConfigurableTrait, Entity, QueryParameter, QueryResult, Schema, Trait, World as EntityWorld } from 'koota'

/** Data that can be written to JSON and read back without loss. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json }

/** Accepts a value only if every part of it is plain data. A `Map`, `Set`, `Date` or function is a compile error. */
export type PlainData<Value> = Value extends null | undefined | boolean | number | string
  ? Value
  : Value extends ((...parts: never[]) => unknown) | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | Date
    ? never
    : { [Key in keyof Value]: PlainData<Value[Key]> }

declare const valueType: unique symbol
export type SharedKey<Value, Name extends string = string> = {
  readonly name: Name
  /** saved: in the hash, saves and replays. cache: dropped by a load and made again. */
  readonly scope: 'saved' | 'cache'
  readonly [valueType]?: Value
}

/** Game-wide plain data. This is the one that games use. The value is always an object. */
export declare function shared<const Name extends string, Value extends object>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<Value, Name>

/** For a module: a live object that knows how to save itself, such as the physics world. */
export type SharedObject<Value> = {
  create(simulation: Simulation): Value
  save(value: Value): Json
  load(saved: Json, simulation: Simulation): Value
  stop?(value: Value): void
}
export declare function sharedObject<const Name extends string, Value>(
  name: Name,
  definition: SharedObject<Value>,
): SharedKey<Value, Name>

/** For a module: something worked out from content and saved data, such as a path map. */
export declare function sharedCache<const Name extends string, Value>(
  name: Name,
  definition: { create(simulation: Simulation): Value; stop?(value: Value): void },
): SharedKey<Value, Name>

/** A request to the outside, such as a sound. The simulation can add one and can never read one. */
export type EffectKey<Item> = {
  readonly name: string
  readonly keep: 'every' | 'latest'
  readonly [valueType]?: Item
}
export declare function effect<Item>(name: string, options?: { keep?: 'every' | 'latest' }): EffectKey<Item>

export type Player = { id: number }

/** The JSON half of a run. The keys and their meaning match today's `State`, so hashes do not change. */
export type SimulationState<GameState = unknown> = {
  tick: number
  seed: number
  players: Player[]
  places?: number
  outcome: null | 'win' | 'lose'
  physics: unknown
  /** The game's shared things by name, and whatever its `start` returned. */
  game: GameState
  scenes?: SceneState[]
  tweens?: TweenState
  /** Hitstop. Absent until the first one. See section 2.14. */
  pace?: Pace
  /** Shared things of modules by name. Absent when there are none. Physics keeps its own key above. */
  shared?: { [name: string]: Json }
}

export type Simulation<GameState = unknown> = {
  readonly state: SimulationState<GameState>
  /** Always the current `state.game`. It is a getter, so a load or a rollback can never leave it stale. */
  readonly game: GameState
  readonly input: InputFrame
  readonly plan: EnginePlan
  /** Koota's own world, made when it is first used. */
  readonly entities: EntityWorld
  /** The live object. Change it in place. */
  shared<Value>(key: SharedKey<Value>): Value
  /** A content file by kind and id. Read only. See section 2.3. */
  content<Value>(kind: ContentKind<Value>, id: string): DeepReadonly<Value>
  /** Makes an entity. Throws at once if a trait is not registered. */
  spawn(...traits: ConfigurableTrait[]): Entity
  query<Terms extends QueryParameter[]>(...terms: Terms): QueryResult<Terms>
  /** Runs the observers of an event now, in registration order. */
  trigger<Payload>(event: EventKey<Payload>, payload: Payload, target?: Entity): void
  /** Asks the host for something. The host takes it after the frame. */
  emit<Item>(effect: EffectKey<Item>, item: Item): void
  shutdown(): void
  destroy(): void
  [Symbol.dispose](): void
}

/** What `onPrepare` receives. Everything is read only, and `trigger`, `emit` and `spawn` are absent. */
export type SimulationView<GameState = unknown> = {
  readonly state: DeepReadonly<SimulationState<GameState>>
  readonly game: DeepReadonly<GameState>
  readonly input: InputFrame
  readonly plan: EnginePlan
  /** Read only. A store comes without its writes (`Viewed`, rule S32). */
  shared<Value>(key: SharedKey<Value>): Viewed<Value>
  content<Value>(kind: ContentKind<Value>, id: string): DeepReadonly<Value>
  query<Terms extends QueryParameter[]>(...terms: Terms): QueryResult<Terms>
}

export type Renderer = {
  readonly plan: EnginePlan
  /** How far this frame is from the last tick to the next one, from 0 to 1. It stands still while no tick runs. For drawing only. */
  readonly tickProgress: number
  readonly milliseconds: number
  /** The host calls this before each tick, so the next frame can draw between two ticks. */
  beforeTick(simulation: SimulationView): void
  shared<Value>(key: RendererKey<Value>): Value
  shutdown(): void
  destroy(): void
}
export type RendererKey<Value> = { readonly name: string; readonly side: 'renderer'; readonly [valueType]?: Value }
export declare function rendererShared<Value>(
  name: string,
  definition: { create(renderer: Renderer): Value; stop?(value: Value): void },
): RendererKey<Value>

export type DeepReadonly<Value> = Value extends (...parts: never[]) => unknown
  ? Value
  : Value extends object
    ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
    : Value

export type InputFrame = {
  isDown(action: string, player?: number): boolean
  wasPressed(action: string, player?: number): boolean
  heldTicks(action: string, player?: number): number
  stick(name: string, player?: number): readonly [number, number]
}
```

**There is one place for a game's data.** `shared: [yard]` in `defineGame` puts the value in `state.game.yard`. `simulation.shared(yard)` and `simulation.game.yard` are the same object. The first form is typed in any function with no type argument, so samples use it. A module's shared thing goes to `state.shared` in the same way. Two things with one name are a build error.

**S14. A game changes its things directly.** *Taken back by A18. Rule S32, below, is the new form.* `player.x += 2` is the whole write. Today a game writes `state.store.setKey('x', state.game.x + 2)`, because the HUD listens to a Nano Stores map. That map goes away, and `core` no longer depends on Nano Stores.

- **HUD.** The shell already refreshes the HUD after every drawn frame and repaints only a value that changed (`navigate.ts`, `drawn`). It keeps that and drops its store listener. Writes inside an object show up, because the HUD compares values and not object identity.
- **Change log.** `recordChanges` and `TimeTravel` compare the state **per tick**, in development only. They keep each shared thing's serialized text from before the tick. After the tick they compare text, and look inside only where it differs. A change is reported with its full path, such as `yard.player.x`, on the tick it happened, even when three ticks run in one frame. Nothing is compared in a production build.
- **Stale references.** `simulation.game` is a getter. Keeping a thing in a module-level variable is what goes stale after a rollback, and `tests/no-ambient-state.test.ts` rejects that.

**S32. Game state lives in stores that the simulation owns (A18).** The owner took S14 back on 2026-12-24. Game-wide state is held in Nano Stores, and entities stay in Koota. The first two samples in section 2.5 compile against the same stores as the starters.

```ts
import type { DeepMapStore } from '@nanostores/deepmap'

/** What a nested store may hold. It equals the constraint of `DeepMapStore`, which the package does not export by name. */
export type NestedData = Record<string, unknown> | unknown[]

/** What every store hands out. The value is read only, so `store.get().coins += 1` is a compile error. */
export type ReadableStore<Value> = {
  get(): DeepReadonly<Value>
  /** For the shell and for tools. Never inside a system or an observer (point 4). */
  listen(listener: (value: DeepReadonly<Value>) => void): () => void
  subscribe(listener: (value: DeepReadonly<Value>) => void): () => void
}
/** One value. `store.set(next)` is the write. */
export type AtomStore<Value> = ReadableStore<Value> & { set(next: Value): void }
/** A flat record. `store.setKey('coins', 3)` is the write. */
export type RecordStore<Value extends object> = AtomStore<Value> & {
  setKey<Key extends keyof Value>(key: Key, next: Value[Key]): void
}
/** A nested record. `store.setKey('player.x', 2)` is the write. The paths are those of `@nanostores/deepmap`. */
export type NestedStore<Value extends NestedData> = AtomStore<Value> & Pick<DeepMapStore<Value>, 'setKey'>

/** What `SimulationView.shared` gives: a store without its writes, and any other thing read only. */
export type Viewed<Value> = Value extends ReadableStore<infer Inner> ? ReadableStore<Inner> : DeepReadonly<Value>

/**
 * `sharedAtom('score', 0)` is a store of `number`. Nobody passes the third part: it makes a value that is not plain data a compile error.
 * The square brackets test the whole type at once. Without them TypeScript tests each member of a union alone, and
 * `Map<string, number> | null` would pass because `null` is plain data.
 */
export declare function sharedAtom<const Name extends string, Value>(
  name: Name,
  starting: Value,
  ...notPlainData: [Value] extends [PlainData<Value>] ? [] : [never]
): SharedKey<AtomStore<Value>, Name>

export declare function sharedMap<const Name extends string, Value extends object>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<RecordStore<Value>, Name>

export declare function sharedDeepMap<const Name extends string, Value extends NestedData>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<NestedStore<Value>, Name>

/** The values of a list of store keys, in the order of the list. */
export type StoreValues<Sources extends readonly SharedKey<ReadableStore<unknown>>[]> = {
  [Index in keyof Sources]: Sources[Index] extends SharedKey<ReadableStore<infer Value>> ? DeepReadonly<Value> : never
}

/** A value worked out from other stores. It is never saved, and `derive` must be pure. */
export declare function sharedComputed<
  const Name extends string,
  const Sources extends readonly SharedKey<ReadableStore<unknown>>[],
  Value,
>(name: Name, sources: Sources, derive: (...values: StoreValues<Sources>) => Value): SharedKey<ReadableStore<Value>, Name>
```

**These declarations compile.** The plan audit of 2026-12-24 found three faults in the first form of this block, and each is mended here. The declarations above were compiled as they stand, under `strict`, against the published types of `nanostores` 1.5.5 and `@nanostores/deepmap` 1.0.0, with a probe that reads and writes each store. A-13b keeps that probe as a type test in `core`.

- *The types are the framework's own.* A game sees `AtomStore`, `RecordStore` and `NestedStore`, and never a type of Nano Stores. Only the paths of `setKey` on a nested store are borrowed, from `DeepMapStore`.
- *A literal widens.* `sharedAtom('score', 0)` is a store of `number`, so `store.set(1)` compiles. The first form gave a store of the literal `0`. A type that is named keeps its form: `sharedAtom<'mode', Mode>('mode', 'idle')` is a store of `Mode`.
- *The nested store has the constraint of its package.* `NestedData` is `Record<string, unknown> | unknown[]`. A state type written with `type` fits it. One written with `interface` does not, because it has no index signature, and the message says so. The first form asked only for `object`, which does not compile against `DeepMapStore` (TS2344).

1. **A key is a recipe, and a store belongs to one simulation.** `sharedMap('yard', { coins: 0 })` at the top of a file makes a key and no store. Each simulation makes its own store from the key when it starts, and `simulation.shared(yard)` hands it out. A rollback copy, the second client of a test and a preview each hold their own. A game imports the four functions above from `core` and never `nanostores` or `@nanostores/deepmap` for its state. **The rule is about game state.** `tests/no-ambient-state.test.ts` rejects a call of `atom`, `map`, `deepMap` or `computed` at module level in a template, in an example and in every package. A store of the interface that holds no game state may stand on a short list in that test, with the reason beside it. The list starts with one entry, `players` in `packages/shell/src/theme/default.ts`: the colours of the palette that is on, which belong to the page and reach no state, no save and no hash. A new entry is a change that a reviewer reads.
2. **The saved form is `store.get()`.** `state.game[name]` is the value of the store, so `simulation.game.yard` is `simulation.shared(yard).get()`. `SharedThings` of section 2.5 therefore gives the value of a store and not the store, and A-13b changes that type with the rest. A store with the name and the starting value of a plain thing of today writes the same JSON with the same order of keys, so no state hash moves. A `sharedComputed` has the scope `cache` and is absent from the state. `PlainData` and the check of S21 hold for the value of a store as they do for a plain thing.
3. **Only the simulation writes, and only through the store.** A system of `onStart` or `onTick`, an observer and a command get the store. `SimulationView.shared(key)` gives `Viewed`, the same store with `set` and `setKey` left out of its type, so a write in `onPrepare` is a compile error. `get()` gives a `DeepReadonly` value on both sides, so `store.get().coins += 1` does not compile either. That write would change the state and tell no listener. A cast could still hide it, so a development build and every test freeze the value that a store holds, at every depth, and the write throws where it stands. Both packages copy each level that a `setKey` changes and never write into the old value, so a frozen value costs a correct game nothing. A production build freezes nothing. A write always goes through `set` or `setKey`, so the lost write of S20 cannot happen to a store.
4. **A listener never runs inside a tick.** A write marks its store and calls nobody. After the last tick of a frame the host tells each marked store to notify once, with its newest value. A system that must answer a change uses an event and an observer (section 2.6), whose order is fixed. A lint rule and a development check reject `listen` and `subscribe` inside a system or an observer. So the order of listeners can never reach a hash.
5. **A load, a rollback and a replay call no listener with an old value.** A load and a rollback put each value back from JSON and notify nobody while they do it. The ticks that a rollback runs again, and the ticks of a fast replay, mark and stay silent. When the frame ends, each store whose value differs from what its listeners last heard notifies once. A headless replay has no listener and calls none.
6. **A computed value is never stale.** `get()` on a `sharedComputed` inside a tick gives the value of its sources as they are at that moment, whether or not anything listens.
7. **The HUD listens.** The shell binds each HUD value to its store and repaints on a notice. For a game that is still on a plain thing it keeps the comparison after each frame. One function of the shell chooses between the two, and A-13b writes it.
8. **What stays.** `shared(name, object)` and `start` compile and behave as they do today, for the games in the repository that A-13b does not move. `sharedObject` and `sharedCache` stay as they are for modules. The change log and `TimeTravel` still compare the serialized state per tick. Guides, starters and skills teach the stores first. The plain form of `shared` goes when M5 has made the last public example again (section 10.5). That order is the owner's (A18), and risk K-61 names its cost.
9. **A thing in a store keeps one name, so it still moves smoothly.** Smooth motion (section 2.4) follows a thing by the object that a draw call gets, and before each tick it reads that object again. A plain thing is one object for a whole run. The value of a store is not: `setKey('player.x', 2)` leaves the old value as it was and makes a new object for `player` and for each level above it. Followed by its object, the player of a store would be a new thing after every write and would be drawn with no blend, and a frame that catches up two ticks would start from a place that is two ticks old. So a thing in a store is followed by its name.
   - **The name is the path.** Each simulation keeps a table from every object in the value of its stores to the path of that object, such as `yard.player`. It is the `key` that `findSubject` gives for the same thing. The store writes the table when it is made, after a load or a rollback, and on each write for the levels that the write copied. The table is no state. It is in no save and in no hash.
   - **The renderer asks the table first.** `motionHistory` in `packages/core/src/view/motion.ts` takes the name as the identity of a thing that has one. Before a tick it reads the object that stands at that path now, and not the object of the last frame. `placeOf` in `packages/2d/src/renderer/position.ts` and the copies in `packages/3d/src/motion/motion.ts` take the thing from that read.
   - **No draw call changes.** `drawCircle2D(renderer, player, 8, 'white')` after `const { player } = simulation.shared(yard).get()` is the whole call, in a system of `onPrepare` as today. Rule 3 of section 2.4 holds as before: after a new run, a load or a seek a thing is drawn where it is.
   - **An object in a list has no name.** An index moves when an item before it goes, so two things would blend into each other. Such an object is drawn where it is, with no blend, and a development build says so once, with the fix. Many things of one kind are entities (section 2.5), and an entity is followed as it is today.
   - **A plain thing is followed by its object,** as today, until M5.
10. **`findSubject` and `placeSubject` go through the store.** The lookup of section 2.6 lives in `packages/core/src/subjects/find.ts` and walks a plain object today. From A-13b it reads a store through `get()`. A name with a dot, such as `yard.guard`, is a path in the value of the store `yard`. The search for the one shared thing that has a `player` reads each saved store the same way, so `player` is still `yard.player` in both starters, with the same `key`. `placeSubject` writes through the store and never into its value: `setKey` with the path on a nested store, the copied top key on a flat one, and `set` with a copied value on a store of one value. The write marks the store like any other, so a listener hears it after the frame. For a game on a plain `shared` thing both functions do what they do today, until M5.

**S20. A number cannot lose its write in silence.** `let { points } = game; points += 1` changes a copy and loses the point. Three things stop it.

1. A shared value must be an object. `shared('points', 0)` does not compile.
2. Samples and guides use `const { player } = simulation.shared(yard)`. Assigning to a `const` is a compile error. A lint rule rejects `let` for a value taken from `shared` or `game`.
3. The optional `update` function (section 2.5) hands out only the things that are objects. `update({ score })` does not compile when `score` is a plain number.

**S21. Game data is plain data.** `PlainData` rejects most mistakes when compiling. A check at run time finds the rest. It runs in development after `onStart` and once a second, and after every tick in tests. It rejects a `Map`, a `Set`, a class instance, a function, `NaN`, an infinite number and one object reached by two paths. The message has the exact path and the fix: `yard.enemies[2].target is the same object as yard.player. Store its name or its entity.` A-01 runs this check over every game at the baseline and lists what it finds, so A-06 has no surprise.

**The limit of the read-only view.** An entity handle from Koota can still write, and no type stops it. A development build hashes the simulation before and after `onPrepare` and names the system that changed it. A test runs every example this way.

**S3. Free functions stay the public style.** Games keep calling `isDown(simulation, 'jump')`, `playSound(simulation, 'coin')` and `drawSprite2D(renderer, ...)`. The methods on `InputFrame` are what those functions use. One documented form keeps the cheatsheet short.

**S4. Consuming a press is explicit.** `takePress(simulation, action)` changes the press record, which lives in the `Memento` today and not in the hash. It stays there. `InputFrame` itself is read only.

**Why `physics` stays `unknown`.** The Rapier adapter fills it through a `sharedObject`. The key keeps its place and its JSON form, so existing hashes and replays hold.

**Library functions take `Simulation` with no type argument.** `Simulation<CoinGame>` fits where `Simulation` is asked for, because the type only hands values out. No public type in this spec uses `any`.

### 2.3 `Engine`, `Module`, `EnginePlan` and content

```ts
export type Module = {
  readonly name: string
  /** Names of modules that must be present. A missing one is a build error with a fix. */
  readonly needs?: readonly string[]
  /** Synchronous. Adds systems, shared things, observers, kinds and traits. */
  build(engine: Engine): void
  /** Work that must finish before any simulation exists: WebAssembly, decoders. */
  load?(context: LoadContext): Promise<void>
  /** Runs only when a page opens a renderer. `three` and every file that uses it are imported here, with `await import(...)`. */
  openRenderer?(renderer: Renderer): Promise<void>
  /** Switches of the picture that the player sets, each made with `presentationFlag`. Added by unit A-32a, section 7.3. */
  readonly presentationFlags?: readonly PresentationFlag[]
}
export type LoadContext = {
  read(path: string): Promise<Uint8Array>
  readonly signal: AbortSignal
  /** Added by unit A-18. */
  readonly assets: AssetServer
}

export type Engine = {
  add(...modules: readonly Module[]): Engine
  systems<GameState = unknown>(systems: Systems<GameState>): Engine
  shared(...keys: readonly (SharedKey<unknown> | EffectKey<unknown> | RendererKey<unknown>)[]): Engine
  /** Traits and relations. */
  traits(...traits: readonly NamedTrait[]): Engine
  observers(...observers: readonly Observer<unknown>[]): Engine
  /** Named actions for rules, sequences and editors. See section 7.3. */
  actions(...actions: readonly GameAction[]): Engine
  /** Who the word `player` means, and how a module finds its own names. See section 2.6. */
  player(subject: PlayerSubject): Engine
  subjects(...finders: readonly SubjectFinder[]): Engine
  kinds(...kinds: readonly ContentKind[]): Engine
  versions(...steps: readonly VersionStep[]): Engine
  scenes(...scenes: readonly SceneDefinition[]): Engine
  build(options?: { signal?: AbortSignal }): Promise<BuiltEngine>
}
export declare function createEngine(): Engine
export type BuiltEngine = { readonly plan: EnginePlan; readonly content: ContentSet }

export type EnginePlan = {
  readonly id: string
  readonly version: number
  readonly moduleNames: readonly string[]
  /** Sorted once. Printed by `automata check --plan` and by `Remote`. */
  readonly order: Readonly<Record<ScheduleName, readonly string[]>>
  readonly kinds: ReadonlyMap<string, ContentKind>
  /** Every registered trait and relation by its saved name. Saves, hashes and `spawn` read it. */
  readonly traits: ReadonlyMap<string, NamedTrait>
  /** What `findSubject` asks. */
  readonly player?: PlayerSubject
  readonly subjects: readonly SubjectFinder[]
  destroy(): void
}

/** All content files at one moment. It is frozen. An edit makes a new one. */
export type ContentSet = {
  readonly revision: number
  /** Stored with a recorded play. */
  readonly hash: string
  get<Value>(kind: ContentKind<Value>, id: string): DeepReadonly<Value>
  ids(kind: ContentKind): readonly string[]
}

export declare function createSimulation(plan: EnginePlan, content: ContentSet, start: Start): Simulation
export declare function openRenderer(
  plan: EnginePlan,
  options: { parent: HTMLElement; canvas?: HTMLCanvasElement },
): Promise<Renderer>
/** For the host, between two ticks. Returns the ids that changed. */
export declare function swapContent(simulation: Simulation, next: ContentSet): readonly string[]

export type VersionStep = {
  part: 'game' | 'carry' | 'plus' | 'world'
  from: number
  step(value: unknown): unknown
}
```

Rules:

1. `add` with a module name that is already present is an error. The message names both callers.
2. Modules build in the order given, after their `needs`. This order is the registration order for observers.
3. `build()` freezes the engine. Adding to a built engine throws.
4. The plan owns the trait table. `trait('speed', ...)` returns a trait that carries its own name. The plan collects them, so two games on one page can use one trait name with different fields. Two traits with one name inside one plan are an error.
5. `destroy()` on a plan destroys every simulation made from it.

**S22. A game file runs in plain Node.** `automata play` and `automata replay` import `src/game.ts` with no page. So `module2D()` and `module3D()` may import only plain code at the top of the file. `three`, and every file that imports it, is loaded in `openRenderer`. A test imports every starter and example in Node and fails if a file of `three` or of `core/render` was loaded. The spike measured that this holds (section 3.11).

**S23. Content swaps between two ticks.** `simulation.content(kind, id)` reads the set that the simulation holds now.

1. An edit, a live reload or an editor preview makes a new `ContentSet`. The running one is never changed.
2. The host calls `swapContent` between two ticks. The swap happens before step 1 of the next tick. All systems in one tick therefore read the same files.
3. The simulation drops every `sharedCache` and then triggers `Events.contentReloaded` with the changed ids.
4. The swap is recorded with its tick (section 4.9). A replay, a seek or a rollback across it uses the set that was current at each tick.
5. An online room refuses a swap. All players must have the content they started with.

An unknown id throws and lists the closest names. The old `content(id)` call has no kind. It has about 45 uses in 20 files (measured). A-05b adds the new call, and A-06 moves all of them.

### 2.4 The four schedules

```ts
export type ScheduleName = 'onStart' | 'onTick' | 'onPrepare' | 'onDraw'

/** Once, when a new run begins. Never on a load. */
export type StartSystem<GameState = unknown> = (simulation: Simulation<GameState>, options: Start) => void
/** 60 times a second. The only place that changes the game. */
export type TickSystem<GameState = unknown> = (simulation: Simulation<GameState>) => void
/** Once for each drawn frame. Reads the game and tells the renderer what to show. */
export type PrepareSystem<GameState = unknown> = (simulation: SimulationView<GameState>, renderer: Renderer) => void
/** After `onPrepare`. Works on the picture. It has no access to the game. */
export type DrawSystem = (renderer: Renderer) => void

/** The parts of one tick, in the order they run today. A game's own systems are in `game` unless a group says otherwise. */
export type TickPhase = 'input' | 'update' | 'game' | 'physics' | 'late'
export type GroupOptions = {
  /** For `onTick` only. */
  phase?: TickPhase
  before?: readonly string[]
  after?: readonly string[]
  when?(simulation: SimulationView): boolean
}
export type SystemGroup<System> = GroupOptions & { readonly name: string; readonly systems: readonly System[] }
export declare function group<System>(
  name: string,
  systems: readonly System[],
  options?: GroupOptions,
): SystemGroup<System>

export type SystemList<System> = readonly (System | SystemGroup<System>)[]
export type Systems<GameState = unknown> = {
  onStart?: SystemList<StartSystem<GameState>>
  onTick?: SystemList<TickSystem<GameState>>
  onPrepare?: SystemList<PrepareSystem<GameState>>
  onDraw?: SystemList<DrawSystem>
}
```

**A system is a plain function.** Functions run in the order of the list. A `group` gives a list a name, so another group can say `before` or `after` it. Give `group` named functions. A function written inside the call cannot see the game's type, and the compiler says so. A `phase` outside `onTick` is a build error.

**Where drawing calls go.** `drawCircle2D(renderer, ...)` adds a circle to this frame. It needs the game's data, so it belongs in `onPrepare`. `onDraw` is for code that works on pictures, such as filling a security screen. Most games never write one.

```ts example
import { rendererShared, type Renderer } from '@automataframework/core'
import { createRenderTexture3D, renderView3D, type CameraView3D } from '@automataframework/3d'

const doorCamera: CameraView3D = {
  position3D: { x: 0, y: 3, z: 6 },
  target3D: { x: 0, y: 1, z: 0 },
  projection: { type: 'perspective', fieldOfView: 60 },
  near: 0.1,
  far: 50,
}

/** The picture on the guard's desk. It is made once and freed with the renderer. */
const securityScreen = rendererShared('security-screen', {
  create: (renderer) =>
    createRenderTexture3D(renderer, 'security-screen', { width: 320, height: 180, colour: 'rgba8unorm', depth: true }),
  stop: (screen) => screen.destroy(),
})

export function fillSecurityScreen(renderer: Renderer) {
  renderView3D(renderer, renderer.shared(securityScreen), { camera: doorCamera })
}
```

One tick runs in exactly this order. It is the order of today's `step`, with names.

| # | Work | Today |
| --- | --- | --- |
| 1 | Stop if `outcome` is set. If the tick is frozen by hitstop, do the frozen tick of section 2.14 and go to 11. | `step` |
| 2 | Read `holds` and build the input frame | `holds`, `setInputs` |
| 3 | Run recorded commands. A command that already ran while the game was paused is skipped. | `game.command` |
| 4 | Apply players who joined or left | `updatePlayers` |
| 5 | Phase `input` | `systems.input` |
| 6 | Phase `update`: modules | `systems.update` |
| 7 | Phase `game`: the game's own systems, then its `update` if it has one | `game.update` |
| 8 | Phase `physics` | `runParts('step')` |
| 9 | Phase `late` | `systems.late` |
| 10 | Advance tweens, timelines and scene changes, only if the state holds any | New |
| 11 | `tick += 1` | `step` |

Step 10 is skipped when `state.tweens` and `state.scenes` are absent, so a game that uses neither has the same state and the same hash as today.

`onStart` runs once for a new run and never on a load, as the `start` group does now. The `reload` group becomes an observer of `Events.contentReloaded`.

`onPrepare` runs once per drawn frame after the last tick. `onDraw` runs after it. The host then takes the effects. A frame that draws the same tick twice runs both twice and cannot change the simulation.

**Smooth motion on fast screens (row `8-i`).** The game runs 60 ticks a second. A 120 Hz screen draws twice as often, so today it shows each tick twice and moving things stutter. The loop already keeps the time it still owes (`owed` in `input/loop.ts`). It never tells anyone. Now each frame gets `renderer.tickProgress = owed / stepMs`, where `stepMs` is 1000 / 60, as long as ticks run. This is the last part of the method "Fix Your Timestep", and it works the same in 2D and 3D.

1. Before each tick the host calls `renderer.beforeTick`. The renderer copies the place, turn and size of each thing it drew in the last frame, and of the camera.
2. The blending happens in `onPrepare`, because that is the schedule that reads the game. A draw call there places a thing between its copy and its newest place, by `tickProgress`. `onDraw` gets finished places. A turn goes the short way round. In 3D this covers objects, lamps, the camera and the joints of a figure.
3. It does so only for the same thing, in the same run, exactly one tick later. After a new run, a load, a seek, a content swap, a portal or a respawn a thing is drawn where it is. It never slides there.
4. A saved picture, a film, a test capture and the characterization corpus draw with `tickProgress` 1. That is the newest tick, which is today's picture.
5. The copies live in the renderer. `SimulationView` has no `tickProgress`, and no `onTick` system receives a `Renderer`. State, hashes, saves and replays cannot depend on the screen.

**When no tick runs, `tickProgress` stands still.** Today the loop goes on emptying `owed` while the session returns early (`play/session.ts:323`). Dividing by it would make a paused picture shake between two places, over and over. So the loop learns whether a tick ran, and `owed` grows only while ticks run.

| Moment | `owed` | `tickProgress` |
| --- | --- | --- |
| Playing, or a replay that plays | Grows with the frame time | `owed / stepMs` |
| Pause, a menu, or a replay on hold | Does not grow | Keeps its last value |
| Waiting for another player or for a load | Stops at one step. The time spent waiting is dropped, as it is today. | 1, until the next tick runs |
| Hitstop. Ticks run, and nothing in the game moves. | Grows as usual | 1, until the first tick that is not frozen |
| The run has an outcome | Does not grow | 1 |
| A saved picture, a film, a capture, the corpus | Not used | 1 |

Each row goes on from the picture before it, so nothing jumps when a pause or a freeze begins or ends.

**How a figure's joints are matched.** `drawFigure3D` receives a new list of matrices each time, so the renderer needs to know which figure it drew last. An entity with `pose3D` is its own key: `drawFigure3D(renderer, 'keeper', keeper)`. With plain matrices the key is the figure's name together with `owner`. Two draws of one figure in one frame with neither an entity nor an `owner` are both drawn at their newest pose, and a development build says once which call needs an `owner`. Each joint is blended as a place, a turn the short way round and a size, never as raw matrix numbers. The declaration is in section 2.12.

The picture is up to one tick behind the newest state. That is how the method works. After an online correction rebuilds a shared thing, it is drawn in place for one frame. Entities and scene objects are matched by number and name, so they keep gliding.

### 2.5 `defineGame()`

`defineGame` is the way into the engine for nearly every game. It takes the game's things and its functions, and `startGame` in the shell puts it on a page.

```ts
/** Every shared thing by its own name, so `simulation.game.yard` has the right type. */
export type SharedThings<Keys extends readonly SharedKey<object>[]> = {
  [Key in Keys[number] as Key['name']]: Key extends SharedKey<ReadableStore<infer Inner>>
    ? DeepReadonly<Inner>
    : Key extends SharedKey<infer Value> ? Value : never
}
/** Leaves out plain numbers, words and flags, because a copy of one cannot be written back. */
export type ObjectsOf<GameState> = {
  [Key in keyof GameState as GameState[Key] extends object ? Key : never]: GameState[Key]
}

export type GameDefinition<GameState = unknown> = {
  readonly id?: string
  readonly version?: number
  readonly modules?: readonly Module[]
  /** Game-wide things. */
  readonly shared?: readonly SharedKey<object>[]
  /** Who `player` means in a rule, a sequence or a camera. Left out in both starters (section 2.6). */
  readonly player?: PlayerSubject
  /** Every trait the game makes. A save cannot be read back without this list. */
  readonly traits?: readonly NamedTrait[]
  readonly systems?: Systems<GameState>
  readonly observers?: readonly Observer<unknown>[]
  readonly actions?: readonly GameAction[]
  readonly kinds?: readonly ContentKind[]
  readonly versions?: readonly VersionStep[]
  readonly scenes?: readonly SceneDefinition[]
  /** Only for things whose shape depends on this run. Each key it returns is added to `simulation.game`. */
  start?(options: Start, simulation: Simulation): unknown
  /** Short form for a tiny game. The same as one system in the phase `game` of `onTick`. */
  update?(game: ObjectsOf<GameState>, simulation: Simulation<GameState>): void
  holds?(simulation: SimulationView<GameState>, player: number): boolean
  command?(simulation: Simulation<GameState>, command: Command, player: number): void
  canAutosave?(simulation: SimulationView<GameState>): boolean
  carry?(simulation: SimulationView<GameState>): unknown
  plus?(simulation: SimulationView<GameState>): unknown
  retry?(checkpoint: GameState, lost: DeepReadonly<GameState>): void
}
export type Start = {
  players: number
  here?: number[]
  seed: number
  episode?: string
  carried?: unknown
  plus?: { cycle: number; kept: unknown }
  /** What the player owns, frozen at the start of the run. See section 11.4. */
  owned?: readonly string[]
}
/** Unchanged from today, so recorded plays and online rooms keep working. */
export type Command = { name: string; params?: Record<string, string | number | boolean> }

export declare function defineGame<
  const Keys extends readonly SharedKey<object>[] = readonly [],
  Started extends object = {},
>(
  definition: {
    readonly shared?: Keys
    start?(options: Start, simulation: Simulation): Started & PlainData<Started>
  } & Omit<GameDefinition<NoInfer<SharedThings<Keys> & Started>>, 'shared' | 'start'>,
): GameDefinition<SharedThings<Keys> & Started>
/** The whole engine behind a game. Every list in the definition is passed on. */
export declare function engineFor<GameState>(definition: GameDefinition<GameState>): Engine
```

**The whole 2D starter.** Walk the player to the coin. Each function is one sentence about the game.

```ts example
import {
  defineGame, distance2D, Events, isDown, observe, playSound, sharedDeepMap, win,
  type Renderer, type Simulation, type SimulationView,
} from '@automataframework/core'
import { drawCircle2D, module2D, placeOf2D, scene2D } from '@automataframework/2d'
import { startGame } from '@automataframework/shell'

const yard = sharedDeepMap('yard', {
  player: { x: 0, y: 0, speed: 2 },
  coin: { x: 0, y: 0 },
})

/** The places come from the scene file. Move the coin in an editor and it moves in the running game. */
function placeThings(simulation: Simulation) {
  const store = simulation.shared(yard)
  const scene = simulation.content(scene2D, 'yard')
  store.setKey('player', { ...store.get().player, ...placeOf2D(scene, 'player') })
  store.setKey('coin', placeOf2D(scene, 'coin'))
}

/** Only when somebody edits the yard. Any other edit leaves the player where they stand. */
function placeThingsAgain(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  if (ids.includes('yard')) placeThings(simulation)
}

function movePlayer(simulation: Simulation) {
  const store = simulation.shared(yard)
  const { player } = store.get()
  const right = Number(isDown(simulation, 'right')) - Number(isDown(simulation, 'left'))
  store.setKey('player.x', player.x + right * player.speed)
}

function collectCoin(simulation: Simulation) {
  const { player, coin } = simulation.shared(yard).get()
  const playerHasCoin = distance2D(player, coin) < 16
  if (!playerHasCoin) return
  playSound(simulation, 'coin')
  win(simulation)
}

function drawYard(simulation: SimulationView, renderer: Renderer) {
  const { player, coin } = simulation.shared(yard).get()
  drawCircle2D(renderer, coin, 6, 'gold')
  drawCircle2D(renderer, player, 8, 'white')
}

startGame(
  defineGame({
    modules: [module2D()],
    shared: [yard],
    systems: {
      onStart: [placeThings],
      onTick: [movePlayer, collectCoin],
      onPrepare: [drawYard],
    },
    observers: [observe(Events.contentReloaded, placeThingsAgain)],
  }),
)
```

The player moves, and the code says that the player moves. `simulation` is the running game. A function asks it for the things it needs, for a key, for a sound, or for the end of the run.

**The same game in 3D.** The shape is the same. The module changes, positions have a real `z`, and the scene file draws the models, so nothing is drawn by hand.

```ts example
import {
  defineGame, distance3D, Events, isDown, observe, playSound, sharedDeepMap, win,
  type Simulation,
} from '@automataframework/core'
import { changeObject3D, module3D, placeOf3D, scene3D } from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'

const yard = sharedDeepMap('yard', {
  player: { position3D: { x: 0, y: 0, z: 0 }, speed: 0.05 },
  coin: { position3D: { x: 0, y: 0, z: 0 } },
})

function placeThings(simulation: Simulation) {
  const store = simulation.shared(yard)
  const scene = simulation.content(scene3D, 'yard')
  store.setKey('player.position3D', placeOf3D(scene, 'player'))
  store.setKey('coin.position3D', placeOf3D(scene, 'coin'))
}

function placeThingsAgain(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  if (ids.includes('yard')) placeThings(simulation)
}

function movePlayer(simulation: Simulation) {
  const store = simulation.shared(yard)
  const { player } = store.get()
  const right = Number(isDown(simulation, 'right')) - Number(isDown(simulation, 'left'))
  const down = Number(isDown(simulation, 'down')) - Number(isDown(simulation, 'up'))
  const { x, y, z } = player.position3D
  const position3D = { x: x + right * player.speed, y, z: z + down * player.speed }
  store.setKey('player.position3D', position3D)
  changeObject3D(simulation, 'player', { position3D })
}

function collectCoin(simulation: Simulation) {
  const { player, coin } = simulation.shared(yard).get()
  const playerHasCoin = distance3D(player.position3D, coin.position3D) < 0.5
  if (!playerHasCoin) return
  playSound(simulation, 'coin')
  win(simulation)
}

startGame(
  defineGame({
    modules: [module3D({ looks: [vintageLook()], scene: 'yard' })],
    shared: [yard],
    systems: { onStart: [placeThings], onTick: [movePlayer, collectCoin] },
    observers: [observe(Events.contentReloaded, placeThingsAgain)],
  }),
)
```

**Many things of one kind.** One player is a shared thing. Forty enemies are entities with traits.

```ts example
import {
  defineGame, distance2D, group, lose, moveToward2D, position2D, shared, stick, trait,
  type Renderer, type Simulation, type SimulationView,
} from '@automataframework/core'
import { drawCircle2D, module2D } from '@automataframework/2d'

const enemy = trait('enemy', { speed: 1 })
const chase = shared('chase', { player: { x: 160, y: 90, speed: 3 } })

function placeEnemies(simulation: Simulation) {
  simulation.spawn(enemy({ speed: 1 }), position2D({ x: 260, y: 40 }))
  simulation.spawn(enemy({ speed: 2 }), position2D({ x: 40, y: 160 }))
}

function movePlayer(simulation: Simulation) {
  const { player } = simulation.shared(chase)
  const [right, down] = stick(simulation, 'move')
  player.x += right * player.speed
  player.y += down * player.speed
}

function moveEnemies(simulation: Simulation) {
  const { player } = simulation.shared(chase)
  simulation.query(enemy, position2D).updateEach(([chaser, place]) => {
    moveToward2D(place, player, chaser.speed, place)
  })
}

function catchPlayer(simulation: Simulation) {
  const { player } = simulation.shared(chase)
  simulation.query(enemy, position2D).readEach(([, place]) => {
    const caughtPlayer = distance2D(place, player) < 10
    if (caughtPlayer) lose(simulation)
  })
}

function drawChase(simulation: SimulationView, renderer: Renderer) {
  const { player } = simulation.shared(chase)
  drawCircle2D(renderer, player, 8, 'white')
  for (const chaser of simulation.query(enemy, position2D)) drawCircle2D(renderer, chaser, 6, 'crimson')
}

export const chaseGame = defineGame({
  modules: [module2D()],
  shared: [chase],
  traits: [enemy],
  systems: {
    onStart: [placeEnemies],
    onTick: [
      group('movement', [movePlayer, moveEnemies]),
      group('catching', [catchPlayer], { after: ['movement'] }),
    ],
    onPrepare: [drawChase],
  },
})
```

These three samples are the reading standard for every example, guide, skill and test in this repository. They are compiled as they stand here. The acceptance test for A3 is that the first two share one shape.

**The short form.** A game of ten lines may use `update` in place of a system list. It is the same thing as one system in the phase `game`. The cheatsheet shows it once, after the full form.

```ts example
import { defineGame, isDown } from '@automataframework/core'
import { module2D } from '@automataframework/2d'

export const walkGame = defineGame({
  modules: [module2D()],
  start: () => ({ player: { x: 80, speed: 2 }, steps: 0 }),

  update({ player }, simulation) {
    if (!isDown(simulation, 'right')) return
    player.x += player.speed
    simulation.game.steps += 1
  },
})
```

**Why `start` stays.** Existing games return their state from `init`, with keys of every type. `start` keeps that shape, so A-06 can move them with no changed hash. New games use simulation-owned stores (rule S32).

### 2.6 Observers and events

There is one kind of signal. A door slam, a finished tween and a hit are all events.

```ts
export type EventKey<Payload> = { readonly name: string; readonly [valueType]?: Payload }
export declare function event<Payload>(name: string): EventKey<Payload>
export type Observer<Payload> = {
  readonly event: EventKey<Payload>
  run(simulation: Simulation, payload: Payload, target: Entity | undefined): void
}
export declare function observe<Payload>(
  event: EventKey<Payload>,
  run: (simulation: Simulation, payload: Payload, target: Entity | undefined) => void,
): Observer<Payload>

/** Where, which way and how hard. Everything is optional. Any event with this payload can have a feel (section 2.14). */
export type Impact = {
  position2D?: Vector2D
  position3D?: Vector3D
  /** Which way the force went. The camera kick follows it. */
  direction2D?: Vector2D
  direction3D?: Vector3D
  /** How hard, from 0 to 1. The default is 1. */
  strength?: number
  /** What was hit, and so what squashes and flashes. */
  target?: Subject
  player?: number
}

/** The built-in events. A game declares its own with `event<Impact>('door-slam')`. */
export declare const Events: {
  readonly entityAdded: EventKey<{ entity: Entity }>
  readonly entityRemoved: EventKey<{ entity: Entity }>
  readonly contentReloaded: EventKey<{ ids: readonly string[] }>
  readonly sceneStarted: EventKey<{ id: string; scene: string }>
  readonly sceneStopped: EventKey<{ id: string; scene: string }>
  readonly tweenFinished: EventKey<{ id: string }>
  readonly timelineMarker: EventKey<{ id: string; marker: string }>
  readonly outcomeSet: EventKey<{ outcome: 'win' | 'lose' }>
  readonly jump: EventKey<Impact>
  readonly land: EventKey<Impact>
  readonly step: EventKey<Impact>
  readonly dash: EventKey<Impact>
  readonly hit: EventKey<Impact>
  readonly parry: EventKey<Impact>
  readonly hurt: EventKey<Impact>
  readonly defeat: EventKey<Impact>
  readonly pickup: EventKey<Impact>
}
```

Rules that keep observers deterministic:

1. An observer runs inside `trigger`, before `trigger` returns. There is no queue and no microtask.
2. Observers for one event run in registration order. Module order fixes it.
3. Nesting stops at depth 16 with an error that prints the chain of event names.
4. `restoreState` and rollback restore do not fire observers. The restored state already holds their results.
5. An observer cannot be added after `build()`. A run cannot change its own rules.
6. The rules content kind keeps its string triggers. `rules` maps each trigger name to an `EventKey` at build time, and `automata check` reports an unknown name.

**Who it is about: one lookup for every name.** A rule says `player`, a feel row says `yard.guard`, a camera follows `east-guard`. In a small game the player is an object in a shared thing, as in both starters. In a larger one it is an entity. A file cannot know which. So the whole engine has one function that finds who is meant, and nothing else looks up a name by itself.

```ts
/** An entity, or a name. The table below says what a name can be. */
export type Subject = Entity | string
export type FoundSubject = {
  /** Equal for two names of one thing. Stays the same across a save. */
  readonly key: string
  /** Where it stands now. Pixels in 2D, metres in 3D. */
  readonly place: DeepReadonly<Place>
  readonly entity?: Entity
  /** Set when it is the thing of a player. */
  readonly player?: number
}
/** `player` says whose thing the word `player` means. Undefined when nobody has that name now. */
export declare function findSubject(
  simulation: SimulationView | Simulation,
  subject: Subject,
  player?: number,
): FoundSubject | undefined
/** Puts it somewhere else. It changes the simulation, so only a tick or a command may call it. */
export declare function placeSubject(simulation: Simulation, subject: Subject, place: Place, player?: number): void
/** A name for an entity that code makes: `simulation.spawn(enemy(), subjectName({ name: 'east-guard' }))`. */
export declare const subjectName: TraitDefinition<{ name: string }>

/** Who the word `player` means. A name is the thing of player 0. A function answers for each player. */
export type PlayerSubject = string | ((simulation: SimulationView, player: number) => Subject | undefined)
/** How a module finds the names that it knows, such as the things of a scene file. */
export type SubjectFinder = {
  find(simulation: SimulationView, name: string): FoundSubject | undefined
  place(simulation: Simulation, name: string, place: Place): void
}
```

| Name | Means | Found by |
| --- | --- | --- |
| `player` | The thing of a player, as `player` in `defineGame` says. Without that line it is `player` in the one shared thing that has an object of this name, so `yard.player` in both starters. Two such things are an error that asks for the line. If no shared thing has one, the next rows are tried. | `core` |
| With a dot, `yard.guard` | An object in a shared thing. It has a place if it has `x` and `y`, or `position2D`, or `position3D`. | `core` |
| Without a dot, `east-guard` | The entity whose `subjectName` this is | `core` |
| Without a dot, `lever` | A thing of the scene file, by its name or path, where it stands in this run | `3d`, `2d` |

- **A game with several players** gives a function: `player: (simulation, player) => heroOf(simulation, player)`. In a run or an event that belongs to one player, the word means that one. In one that belongs to nobody it means any of them: a condition holds if it holds for one, and an action takes the first in `state.players`.
- **A thing in a store is found the same way (rule S32, point 10).** `yard.guard` is a path in the value of the store `yard`, read through `get()`. `placeSubject` writes it through the store, so a listener hears the move.
- **`player` is taken.** A scene object called `player`, as in the 3D starter, is the picture of that player and not a second thing. Two entities with one name are an error in a development build.
- **Two names are compared by `key`,** never as texts. So a filter for `player` fits an event about `yard.player`, and one about the entity that a function gave.
- `automata check` reports a path that no shared thing has. A name with no dot that is in no scene file may belong to an entity that code makes, so the check lists it as a note. In a run it finds nobody: a condition does not hold, and its trace says so.

### 2.7 Traits, required traits and loading

```ts
export type NamedTrait = { readonly traitName: string; readonly requires: readonly NamedTrait[] }
/** A Koota trait that also knows its saved name, so it works directly in `simulation.query(enemy, position2D)`. */
export type TraitDefinition<Fields extends Schema> = Trait<Fields> & NamedTrait
export declare function trait<Fields extends Schema>(
  name: string,
  fields: Fields,
  options?: { requires?: readonly NamedTrait[] },
): TraitDefinition<Fields>
/** A link from one entity to others, such as `inScene`. A save writes its targets by number, as today. */
export type RelationDefinition = Relation<Trait> & NamedTrait
export declare function relation(name: string, options?: { exclusive?: boolean }): RelationDefinition
export type RequiredTraits = Readonly<Record<string, readonly string[]>>
```

**S24. Every trait is registered, and a missing one fails at once.** A save holds only the name `"enemy"`. The plan needs the list to turn that name back into a trait. So a game lists its traits in `defineGame({ traits: [enemy] })`, and `engineFor` passes the list on. Modules register their own. The engine registers `position2D`, `subjectName` and the relation `inScene`, and `module3D()` registers `attachTo3D`. A relation is registered in the same list as a trait: `traits: [enemy, childOf]`. A trait and a relation with one name are an error.

- `simulation.spawn(enemy(...))` checks each trait against the plan. The error says "Add `enemy` to `traits` in `defineGame`."
- Koota's own `entity.add` does not pass through `spawn`. So the simulation keeps `lastCheckedWorldTraitCount`, the size of `simulation.entities.traits` when it was last checked. After every tick it compares that number with the size now. Only if they differ does it walk the set and throw, with the same message, on any trait that is not in the plan. Koota's own `IsExcluded` is skipped. Comparing with the size of the plan's table would not work: a game that registers 15 traits and has used two would hide a third unknown one. A save, a memento and a hash can then never meet an unknown trait.
- `tests/registered-traits.test.ts` starts every sample, example and starter, runs it for 300 ticks, saves it and loads it.

`trait('health', { points: 3 }, { requires: [position2D] })` adds the missing traits with their default values when an entity gains `health`. Koota 0.6.6 has no such feature, so the engine does it with `onAdd`. The plan flattens the requirement graph once into `RequiredTraits`, sorted by depth and then by name, and rejects a cycle. A trait that is already present keeps its value.

**Loading suspends that rule.** `restore()` adds traits one at a time. If the hook ran, it would add a default `position2D` and could then hide the saved one. So the hook returns early while a restore runs. The saved entity is taken exactly as it was written. Adding a requirement to an existing trait changes the saved form, so it needs a `world` version step. `automata check` compares the table with the last recorded one and says so.

### 2.8 Lifecycle: `shutdown` and `destroy`

| | `shutdown()` | `destroy()` |
| --- | --- | --- |
| Meaning | This run is over. The same stage may start another. | This object is finished. |
| Today | `reset` | `release` |
| `Simulation` | Stops shared objects, empties entities and effects, keeps the Koota slot | Also frees the Koota world slot |
| `Renderer` | Clears per-run display state such as camera shake and particles | Also releases textures, buffers, programs and the canvas context |
| GPU assets | Stay loaded | Freed |
| Called again | Does nothing | Does nothing |
| Use after | Allowed after a new start | Throws with the name of the simulation |

Each side stops its shared things in reverse creation order, collects errors and throws one `AggregateError`, as `clearParts` does now.

**S25. Koota's 16 worlds are used with care.** A test at the installed version shows that a 17th live world throws.

- `simulation.entities` makes its Koota world on first use, as `context.ts` does today. A game with no entities takes no slot.
- `Simulation` has `[Symbol.dispose]`, which calls `destroy()`. Code that makes a simulation for a short time writes `using copy = createSimulation(...)`. A seek, a replay, a two-client preview and a prepared menu game all do this.
- A development build keeps a list of who holds a slot. At 12 it warns. At 16 the error names every holder.

### 2.9 Scenes and overlays

```ts
export type SceneState = { id: string; scene: string; since: number; paused: boolean; data?: Json }
export type SceneDefinition = {
  readonly name: string
  start?(simulation: Simulation, data: Json | undefined): void
  /** Runs in the `update` phase while the scene is active and not paused. */
  update?(simulation: Simulation, scene: DeepReadonly<SceneState>): void
  stop?(simulation: Simulation): void
}
export declare function startScene(simulation: Simulation, scene: string, options?: { id?: string; data?: Json }): string
export declare function stopScene(simulation: Simulation, id: string): void
export declare function pauseScene(simulation: Simulation, id: string, paused: boolean): void
```

- A game lists its scenes in `defineGame({ scenes: [...] })`.
- Several scenes run in parallel, in the order they started. That order is saved state.
- A scene change asked for during a tick happens in step 10 of that tick, so all systems in one tick see the same scenes.
- An entity spawned by a scene carries the relation `inScene` (section 2.7). Stopping the scene removes those entities in serialized order.
- **Overlays are not scenes.** A pause menu, a map or a photo screen is a shell screen or a renderer-side thing. It is never in `state.scenes`, so opening one cannot change a hash. If an overlay must stop time, it does so through a recorded command.

### 2.10 Tweens and timelines

`ease` and `tween` in `maths/eases.ts` stay as pure functions. This adds saved, tick-based playback.

```ts
import type { EaseName } from './maths.ts'
export type TweenTarget =
  /** A path from the game's shared things, such as `['yard', 'player', 'x']`. */
  | { game: readonly string[] }
  | { entity: number; trait: string; field: string }
export type TweenItem = {
  id: string
  target: TweenTarget
  from: number
  to: number
  start: number
  ticks: number
  ease: EaseName
  repeat?: { times: number; mirror: boolean }
}
export type TimelineItem = {
  id: string
  start: number
  tracks: readonly { at: number; tween: Omit<TweenItem, 'id' | 'start'> }[]
  markers: readonly { at: number; name: string }[]
}
export type TweenState = { next: number; tweens: TweenItem[]; timelines: TimelineItem[] }
export declare function startTween(simulation: Simulation, tween: Omit<TweenItem, 'id' | 'start'>): string
export declare function startTimeline(simulation: Simulation, timeline: Omit<TimelineItem, 'id' | 'start'>): string
export declare function stopTween(simulation: Simulation, id: string): void
```

- The value at game tick `t` is `tween(from, to, clamp((t - start) / ticks, 0, 1), ease)`. It is a function of the tick and never adds up a delta. The game tick stands still during hitstop (section 2.14).
- `state.tweens` appears when the first tween starts and is deleted when the last one ends.
- A finished tween fires `Events.tweenFinished` with its id. There are no callback fields, because a function cannot be saved.
- Two tweens on the same target are an error at the second start. The message names the first.
- Display-only motion, such as a menu slide, stays in the shell's animation library or on the renderer side.

### 2.11 Proof that replay, rollback and saves stay deterministic

**Claim.** For a plan `P`, a content set `C`, a start `S`, an input list `I` and a list `E` of content edits with their ticks, the hash after each tick depends only on `(P, C, S, I, E)`.

**Argument.** It is an induction over ticks.

- *Base.* `createSimulation(P, C, S)` builds `state` from `S`, the starting values of the shared things, the game's `start` and `onStart`. All of them receive only the simulation.
- *Step.* `step(simulation, inputs)` calls systems with the simulation and no other argument. A system can reach four things through it.

| Reachable | Why it cannot break the claim | Enforced by |
| --- | --- | --- |
| `state` (with `pace` and `shared`), `entities` | They are the hashed state | `hashState` covers them |
| `sharedCache` values | `create` receives only the simulation. A load and a content swap drop them. | Test: the hash with caches dropped every tick equals the hash with them kept |
| Effects | `emit` returns nothing. `Simulation` has no way to read one. | Types, plus a throw in development builds |
| The plan and the content set | Both are frozen. The set changes only between ticks, and that change is in `E`. | `Object.freeze` in tests, the content hash in `Play` |

- *Outside the argument.* A system could still read a global. Four static checks close this:
  1. `tests/no-ambient-state.test.ts` fails on a module-level `let`, `Map`, `Set`, `WeakMap` or mutable array in any file a simulation entry can reach. It has an allow-list with a reason per line, and unit A-11 empties it except for immutable tables.
  2. The same test fails on `Math.random`, `Date`, `performance`, `setTimeout`, `fetch` and `crypto` in those files.
  3. `context`, `provide` and `partOf` no longer exist, so there is no hidden parameter to restore after an `await`.
  4. A system that returns a promise is an error at the first call.

**The consumers.**

- **`recordPlay(plan, content, start, inputs)`** writes `Play` format 1. Three optional keys are added: `content` (the content hash), `edits` (section 4.9) and `owned` (section 11.4). A play without them replays as it does now.
- **`replayPlay(plan, content, play)`** makes a simulation, steps it and compares `end.hash`. If the content hash differs it says that the content changed before it reports a mismatch.
- **Rollback** keeps `Memento` and 13 slots. The memento holds `tick`, `state`, `now`, `seen`, `masked`, `presses` and, new here, `frozenPresses` and `frozenCommands` (section 2.14). Module shared things are written into it through `save`, as `runParts('save')` does. Effects pass through `collectEffects`, so a corrected tick never plays a sound twice.
- **Saves** store the same JSON. Version steps come from the plan. A step's input and output stay the same, so old slots load.
- **A load forgets every held button (row `8-n`).** Today `restoreState` clears `seen` and `presses` and leaves `now` and `before`. After a load inside the page, the first tick still compares with the last inputs of the old game. The same save loaded after a page reload does not. So a load now clears `now` and `before` too, and with them `masked`, `frozenPresses` and `frozenCommands`. A button held through the load gives no press on the first tick. A rollback is different: its `Memento` holds what it needs and puts it back.

**The hash rule for growth.** A new top-level state key must be absent when unused. `tweens`, `scenes`, `pace` and `shared` follow it, as entities do today. A golden test holds an empty game, a 2D game, a physics game and a figure game to their baseline hashes.

**What is not claimed.** Entity order after a restore is the order the snapshot wrote, as now. The refactor moves that code without changing it. The existing rollback tests are the evidence, and this spec adds no stronger claim.

### 2.12 Functions that gain an explicit first argument

Every function takes what it acts on first. For the game's rules that is the simulation. For a picture it is the renderer. That is the whole rule.

| Family | Examples | First argument |
| --- | --- | --- |
| Input | `isDown`, `wasPressed`, `takePress`, `heldTicks`, `stick` | `Simulation` |
| Sound | `playSound`, `playMusic`, `stopMusic`, `playBackground`, `stopBackground` | `Simulation` |
| Feedback | `buzz`, `feedback`, `shake`, `hitFlash`, `hitMark`, `rumble`, `fade`, `signpost`, `death` | `Simulation`. Most games trigger events and use the feel table instead (section 2.14). |
| Words and hints | `popup`, `notice`, `cue`, `hint`, `marker`, `hudEvent`, `hudWhile`, `inReach` | `Simulation` |
| Run control | `checkpoint`, `slowMotion`, `win`, `lose`, `random`, `chance` | `Simulation` |
| Timers | `timerAfter`, `timerDone`, `timerLeft`, `timerShare` | `Simulation`. They take `state` today and read `state.tick`. |
| Listeners | `listenFrom2D`, `listenFrom3D` | `Renderer` |
| Drawing | every `draw*2D`, `clear2D`, `view2D`, `drawFigure3D`, `drawPuff3D` | `Renderer` |

The ones that the samples in this spec call, and `drawFigure3D` and `drawModel3D`, whose arguments change:

```ts
export declare function isDown(simulation: Simulation | SimulationView, action: string, player?: number): boolean
export declare function stick(simulation: Simulation | SimulationView, action: string, player?: number): readonly [number, number]
export declare function playSound(simulation: Simulation, id: string, options?: { gain?: number; pitch?: number }): void
export declare function win(simulation: Simulation): void
export declare function lose(simulation: Simulation): void
/** New, beside `distance2D`. */
export declare function distance3D(one: DeepReadonly<Vector3D>, two: DeepReadonly<Vector3D>): number
/** An entity with `pose3D`, or finished matrices as today. */
export type FigurePose3D = Entity | { root?: readonly number[]; matrices: readonly number[] }
export type FigureOptions3D = {
  /** Tells two copies of one figure apart. Needed for smooth motion when the pose is not an entity. */
  owner?: number
  material?: string
  colour?: Colour3D
  layerMask?: number
  /** Muted bark with a vertical grain, for the trunk of a tree. Only the retro light draws it today (section 5.2). */
  bark?: boolean
  /** How this figure takes light, in place of the `shading` of its material (rule S30). Added in A-24e. */
  shading?: Shading
}
export declare function drawFigure3D(renderer: Renderer, figure: string, pose: FigurePose3D, options?: FigureOptions3D): void
export type Placement3D = {
  position3D: Vector3D
  rotation3D?: Quaternion3D
  scale3D?: Vector3D
  material?: string
  color?: string
  fade?: number | undefined
  owner?: number
  /** Muted bark with a vertical grain, for the trunk of a tree. Only the retro light draws it today (section 5.2). */
  bark?: boolean
  /** How this one thing takes light, in place of the `shading` of its material (rule S30). Added in A-24e. */
  shading?: Shading
}
export declare function drawModel3D(renderer: Renderer, asset: string, placement: Placement3D): void
```

`take*` drains become internal to the host loop. `listenFrom*` moves to `Renderer` because a microphone position follows the camera, which is presentation.

**Case to watch.** Nothing stops a game from calling `hint` or `marker` inside `draw` today, because both read the ambient context. In `onPrepare` there is only a `SimulationView`, and these functions do not accept one. The codemod reports each such call, and the call moves into a tick system. The 3D starter already calls `hint` from its update.

### 2.13 The migration tool

`scripts/codemods/add-simulation-argument.ts` parses with `rolldown`'s `parseAst`, which is already installed. It does these things and nothing else:

1. Finds calls to the families above by import binding and inserts the simulation or the renderer in scope.
2. Renames `init` to `start`. Turns `update(state)` and `draw(state)` into systems.
3. Turns `state.store.setKey('score', value)` into `simulation.game.score = value`, and `state.world` into `simulation.entities`.
4. Turns `content(id)` into `simulation.content(kind, id)`, with the kind read from the file.
5. Adds every trait the file declares to `traits`.

A call with no simulation in scope is printed for a person and is not guessed. The script is deleted in A-11.

**The steps run in the unit that makes their target exist.** Every unit has to compile by itself, so no unit inserts an argument that a function does not take yet.

| Unit | Steps | What else that unit changes by hand |
| --- | --- | --- |
| A-06 | 2 to 5 | The shell's `store.listen` in `navigate.ts:389` goes, because the HUD already compares its values after each frame. `core/.../game/changes.ts` compares the state per tick (rule S14). `play`, `record` and `replay` in `tools/.../commands/` use `engineFor`. |
| A-07 | 1, for the families whose first argument is `Simulation` | The shell takes effects from their queues |
| A-08 | 1, for the 2D draw calls | |
| A-10 | 1, for the 3D draw calls and `listenFrom3D` | `sample-3d` replaces its wrapped `openStage3D` with the `read` option of `startGame` (section 11.3) |

Between A-06 and A-10 a call that is not moved yet reads the simulation that `core` keeps for the running tick or frame. That is the private detail described in section 10.1.

**Moving and polishing are two units.** The codemod makes code correct with no changed hash. That is A-06, and its whole proof is the corpus from A-01. It does not make code readable. A-13a then writes the two starters in the style of section 2.5. State keys get names there, so their hashes change, and that unit records new approved ones. The examples keep the converted form, which works, until they are made again in M5. A reviewer never has to judge both at once.

### 2.14 Game feel: `FeelTable` and `createFeel`

A hit should sound, shake, freeze for a moment and buzz the controller. Today a game calls `playSound`, `shake`, `hitFlash`, `hitMark`, `rumble`, `buzz` and `slowMotion` itself at each place, and two hits in one tick add up. The idea for the table and its same-tick rule comes from the MIT-licensed `xikhar/pixelcore`, file `app/feel.js` (section 13).

**The game says what happened. One table says how it feels.**

```ts example
import { Events, shared, type Simulation } from '@automataframework/core'

export const yard = shared('yard', { guard: { x: 200, y: 90, health: 100 } })

export function hitGuard(simulation: Simulation, damage: number) {
  const { guard } = simulation.shared(yard)
  guard.health -= damage
  simulation.trigger(Events.hit, { position2D: guard, strength: damage / 10, target: 'yard.guard' })
}
```

`target` says what squashes and flashes. It is a `Subject`, so it is written and found as in section 2.6. The renderer follows `yard.guard` to the object in the game, and the squash goes to every draw call that receives that same object, such as `drawSprite2D(renderer, guard, 'guard')`. A name that finds nobody is an error in a development build. A draw call with two plain numbers has no thing behind it, so it never squashes.

```ts
/** One row of the table. A field that is absent does nothing. */
export type FeelEntry = {
  id: string
  /** The name of an event whose payload is an `Impact`, built in or the game's own. */
  event: string
  /** Use this row only at this strength or more. The first row that fits is used, so list the strongest first. */
  fromStrength?: number
  /** Multiplies trauma, kick, flash and particle count by the strength. */
  scaleByStrength?: boolean
  sound?: { id: string; gain?: number; pitch?: number; pitchSpread?: number }
  /** An emitter id. See section 12.7. */
  particles?: string
  camera?: { trauma?: number; kickPercent?: number }
  hitstopTicks?: number
  slowMotion?: { scale: number; ticks: number }
  flash?: { strength: number }
  squash?: { amount: number; ticks: number }
  haptics?: { strength: number; milliseconds: number; phone?: boolean }
}
export type FeelTable = { format: 1; id: string; kind: 'feel'; entries: readonly FeelEntry[] }

/** The module. With no argument it loads `config/feel.json`. */
export declare function createFeel(table?: FeelTable): Module

/** Saved, and only about hitstop. */
export type Pace = {
  /** All ticks this run has spent frozen. */
  frozenTicks: number
  /** Frozen until this tick. */
  frozenUntil?: number
}
/** The tick that game time uses. It stands still while the game is frozen. */
export declare function gameTick(simulation: SimulationView | Simulation): number

/** Pure. Combines everything that happened in one tick. */
export type FeltEvent = { name: string; impact: Impact }
export type FeelMoment = {
  /** The largest of each, once. */
  trauma: number
  kickPercent: number
  kickDirection: readonly [number, number, number]
  hitstopTicks: number
  /** The slowest scale and the latest end of all rows. */
  slowMotion?: { scale: number; untilTick: number }
  flash: number
  haptics?: { strength: number; milliseconds: number; phone: boolean }
  /** One for each event. */
  sounds: readonly { entry: string; impact: Impact }[]
  particles: readonly { entry: string; impact: Impact }[]
}
export declare function combineFeel(table: FeelTable, events: readonly FeltEvent[], tick: number): FeelMoment
```

A row in `config/feel.json`:

```json
{ "id": "heavy-hit", "event": "hit", "fromStrength": 0.7, "sound": { "id": "thud", "pitchSpread": 0.1 },
  "particles": "sparks", "camera": { "trauma": 0.45, "kickPercent": 1 }, "hitstopTicks": 6,
  "squash": { "amount": 0.2, "ticks": 14 }, "haptics": { "strength": 0.6, "milliseconds": 90, "phone": true } }
```

**The same-tick rule.** Trauma, kick, hitstop, flash and haptics each take the largest value in the tick, once. Slow motion takes the slowest scale and the latest end. Ten hits in one tick freeze the game as long as the hardest hit does. Sounds and particles play for each event, and the existing voice limits hold. Between ticks, a new hitstop ends at the later of the two end ticks and never adds to the first.

**The same rule across a rollback.** A correction can run a tick again and find a harder hit. The host already played the softer one. So the session keeps `maxEmittedByTick[tick][channel]` for trauma, kick, flash and haptics. A corrected tick emits only the part above what was already emitted. If tick 40 sent a shake of 0.5 and the corrected tick wants 0.8, the display adds 0.3. If the corrected tick wants 0.3, nothing is sent and nothing is taken back. Sounds and particles keep today's rule by text and count in `collectEffects`.

| Channel | Where it runs | What the player's settings do |
| --- | --- | --- |
| Hitstop | Simulation. Part of the saved state. | Nothing, because it changes the result. See below. |
| Slow motion | An effect. The host plays ticks more slowly. No tick changes. | `Less motion` plays at normal speed |
| Trauma and kick | Camera, after `onPrepare` | Scaled by `shakeStrength` and the motion setting |
| Flash | Shell and the hit thing's material | Off without `hitFlash`. Never more than three in a second, as now. |
| Squash and stretch | Drawing only. Never a collider. | Scaled by the motion setting, and off at its strongest level |
| Particles | Drawing only | The emitter's own `lessMotion` choice |
| Haptics | Host | Scaled by `rumbleStrength`. The phone buzz needs `buzz`. |
| Sound | Host | The volume settings |

**S15. Hitstop is simulation state, and slow motion is not.** If only the host held the picture, two online players would freeze at different moments and drift apart. So `state.pace.frozenUntil` is saved, hashed and rolled back. Slow motion only changes how fast the host plays ticks. It is an effect, it is never in the hash, and online play ignores it, as now.

A frozen tick does exactly this:

1. The input is recorded and `tick` goes up. No system, physics step, tween or scene runs.
2. **Presses do not age.** `press.age` stays the same, so a two-tick press window is still two ticks long after a six-tick freeze.
3. **New presses are kept.** They go into `frozenPresses`. On the first tick that runs, each one counts as pressed on that tick. If the button is already up again, it still counts as down for that one tick. A freeze never eats a jump.
4. **Commands wait.** A recorded command is a change to the simulation. It goes into `frozenCommands` and runs, in order, in step 3 of the first tick that runs.
5. **A press in a paused menu waits too.** `runCommandsNow` runs a command at once while the game is paused, and the next recorded tick skips it. If the pause falls into a freeze, it does not run the command. It keeps it for the next recorded tick, where it goes into `frozenCommands` like any other. A replay then runs it on the same tick as the live game did.
6. **Players who join or leave wait.** Step 4 is not run in a frozen tick. The first tick that runs reads who is there from its own input, so every client changes `state.players` on the same tick.
7. `frozenPresses` and `frozenCommands` are part of the `Memento`. A rollback into the middle of a freeze gives the same result.

The memento travels to a late joiner through `packages/rooms`. So its schema in `rooms/protocol.ts`, which allows no unknown field, gets the two fields, and the room protocol number goes from 2 to 3. A-18 has already brought protocol 2 with the check of the number (section 4.6): a client or a room with another number is refused with the message `onlineWrongVersion` before any tick is played. Both sides ship in one unit.

**Game time and tick time.** `gameTick(simulation)` is `tick` minus the frozen ticks. For a game with no hitstop the two are equal, so its hashes do not change. Each reader of a tick is one or the other. This table lists every reader that a search for `.tick` found at the baseline, *measured*, and A-25a follows it.

| Reader | Uses | Why |
| --- | --- | --- |
| `timerAfter`, `timerDone`, `timerLeft`, `timerShare` | `gameTick` | A cooldown must not run out during a freeze |
| Tweens, timelines, sequences, animations and clip markers | `gameTick` | They move with the things they move |
| `life` (`life.ts:57-108`) | `gameTick` | Safe time after a hit, and healing over time |
| `brains` (`brains.ts:25,89,91`) | `gameTick` | How long an enemy waits and remembers |
| `levels` (`levels.ts:95,127,157`) | `gameTick` | Level time and goal timers |
| `talk` (`talk.ts:42,57`) | `gameTick` | Line timing |
| `reach` (`reach.ts:23,34`) and `commands` (`commands.ts:11`) | `gameTick` | "Was this offered on this tick" |
| Tips (`tips/entry.ts:20`), landing feel (`landing-feel/feel.ts`), `face-motion` (`face.ts:14`) | `gameTick` | Animation and waiting |
| `sample-3d` (`game.ts:32,44`) | `gameTick` | Its own timers |
| Shell readers of a hint or feedback time (`start.ts:445,503`) | `gameTick` | They compare with times that the game wrote |
| Walk cycles, live pairs and troupes in `characters-3d` | Their own counter | A system advances it, and no system runs in a frozen tick |
| Plays, mementos, `round`, saves | `tick` | They count inputs |
| Rollback session, online play, rooms, watching | `tick` | They count network ticks |
| Hint lists, action hints and the shell's drawn-frame clock (`hint-list`, `ActionHints`, `shown-frame`) | `tick` | They ask "is this a new tick", or pace the shell itself |
| Change log, debug overlay, `automata play`, `record`, `replay` and `shot` | `tick` | A person looks for a tick by its number |

`tests/tick-readers.test.ts` fails on a new read of `state.tick` outside the listed files.

- A game that offers a "no hitstop" choice puts it in the options of `start`, so the replay knows about it.
- The existing `slowMotion(simulation, speed)` for one tick stays and joins the same effect.

**S16. Squash is a formula and not a running spring.** The scale at age `a` is a damped curve of `a`, `amount` and `ticks`. A seek, a replay and a second screen draw the same shape. Particles follow the same rule (section 12.7). Sound pitch and particles take their seed from the run's seed, the tick and the row's id, so they never use up a game's `random(simulation)`.

**What moves, what is renamed and which tests change.**

- The shell has a function named `createFeel` today. It turns shake and flash requests into screen offsets. It becomes `createFeelDisplay` and stays in the shell.
- Direct calls such as `shake(simulation, 0.4)` still work and join the same rule. **This changes one existing behaviour:** two direct shakes in one tick now count as the larger one and no longer add up. Decision A8.1 asks for it. The unit lists every recorded frame that changes.
- Two existing tests hold the old rule, and A-25a changes them on purpose. `feel.test.ts`, case A23, sends 0.5, 0.6 and 0.6 and expects 1. That sum is capped, so it passes for the wrong reason. It gets smaller strengths and expects the largest. `effects.test.ts:61` expects a second `shake` of 0.5 after a `shake` of 1 was already sent for that tick. It then expects nothing.
- `Remote` gets `feel.preview` in A-30c. It plays one row on the running stage without touching the simulation. That and the content kind are all a feel editor needs.

**Sound with no files.** A `sound` file may hold a small voice in place of an asset: a wave or seeded noise, a start and end pitch, attack, hold and release. `playSound` plays it through the audio code that exists. The shell's own oscillator code in `access/tones.ts` uses the same helper.

```ts
export type SoundVoice = {
  wave: 'sine' | 'triangle' | 'square' | 'saw' | 'noise'
  hertz: { from: number; to: number }
  seconds: { attack: number; hold: number; release: number }
  /** Used by noise only. */
  seed?: number
}
export declare function playVoice(context: BaseAudioContext, output: AudioNode, voice: SoundVoice, gain: number): void
```

This is one function and no sequencer. Music without files belongs to an example.

---

## 3. The 2D package (`@automataframework/2d`)

### 3.1 What it is

One small renderer with two layers, and movement from another package beside them. A game uses only what it needs.

| Layer | What a game gets | Cost when unused |
| --- | --- | --- |
| **Sprites** | Crisp sprites, shapes, text and tilemaps. The shared `three` renderer draws them (A14): a sprite is a card from an atlas, a word is a Canvas 2D picture, and a shape is a tinted white picture. | This is the base |
| **Light and air** | Depth planes with haze, a palette snap filter and a water reflection shader. A sprite that says `lit` takes the lights, the shadows, the fog and the bloom of a look (A17, section 3.6). | None. A game that lights nothing loads no look, and what it does not name is not in the bundle. |
| **Movement** | Not in this package since A23. Bodies and the character controller come from `@automataframework/physics/2d` (section 3.8). | None. A game that does not import that entry ships no physics. |

**2D is a 3D view with an orthographic camera.** A 2D picture is what an orthographic camera sees when it looks straight along `z`. A plane is a depth. A sprite is a flat card. So 2D and 3D share one camera type, one projection type and one light model (sections 5.4 and 6.2). A 3D prop can stand in a 2D scene, and a sprite can stand in a 3D one, with no second set of rules. Section 3.6 has the one sprite and the one light for both (A17). A 2D game still writes `x` and `y` in pixels and never sees a matrix.

**S17. One renderer, not two (A14).** One `three` renderer draws every sprite, shape and letter, and the 3D world as well. It belongs to `core/render`, and `2d` and `3d` both draw through it (section 5.3). A screen filter reads the picture it made and runs on it too (section 5.7). Two spikes led here, and section 3.11 keeps both records.

- **Sprites** of one atlas that follow each other in the draw order are one instanced draw, with nearest sampling and flips. The spike placed 58 of them and matched a CPU copy of the atlas in every byte. A draw that lies between two of them is kept between them (section 3.2).
- **Words stay Canvas 2D pictures.** `drawText2D` writes a word on a Canvas 2D picture and uploads it, and `label2D` uses that. PixiJS never laid out the framework's text, so nothing is lost. On `three` the same picture was equal in every byte on Chromium and within one colour level on WebKit.
- **Shapes stay tinted white pictures.** A rectangle, a circle and a line are drawn as today.
- **No typography package.** `@pmndrs/glyph` 0.1.0 gives sharp text at any size, and it was measured and turned down: 626 KB with its WebAssembly, about twice the renderer, and it needs fonts baked beforehand. Section 8.6 says when to look again.

**Idea source.** The planes, the palette snap and the platformer feel follow ideas in the MIT-licensed `xikhar/pixelcore`, read at commit `8c77ab4`. It stays the reference for the art, the feel and the craft of 2D (A22): for the skill `author-2d-scene`, the feel table, the palette snap, the water reflection, the platformer feel and the public 2D sample game of section 10.5. This package is new TypeScript and new shader code. Section 9.5 says what to do if a unit ports a function from it.

### 3.2 What stays and what moves

The package is 978 source lines in 13 files. It has one entry point and depends on `core` and `pixi.js` 8.23.0. From A-22 it depends on `core` and `three`, and `pixi.js` is in no package of the repository.

| Kept untouched | Changed |
| --- | --- |
| Renderer creation, WebGPU and WebGL choice, `rendererName2D` | `openStage2D` no longer captures `context()` or wraps each method in `provide(own, ...)` |
| Text pictures, baked shapes, sprite lookup, atlas use | Draw functions take `renderer` first |
| `view2D`, `uncoveredView2D`, `screenSize`, edge-blur copy | View state moves from a `partOf` symbol to one shared thing of the renderer |
| `drawEntities2D`, `drawSet2D`, `label2D`, `shape2D`, `sprite2D` traits | `drawEntities2D(simulation, renderer)` reads a `SimulationView` |
| Frame counts and `frameStats` | The internal bare loop `run` (189 lines) is deleted. Its tests use `createSimulation` and `module2D`. |

That table is unit A-08, which merged with PixiJS under it. **A-22 then changes what draws (A14):**

- Renderer creation and the choice of backend move to `openRenderOwner` in `core/render` (section 5.3). `rendererName2D` stays and still answers `'webgpu'` or `'webgl'`.
- **Sprite batching becomes one instanced draw for each unbroken run of one atlas.** The draw order of a frame is kept as the game gave it. A sprite, then a rectangle, then a sprite of the first atlas are three draws, and the rectangle lies between the two sprites, as `sprites.spec.ts` asks. A batch never gathers every sprite of an atlas across a draw that lies between them. The text pictures, the baked shapes and the sprite lookup keep their code. Only their upload changes.
- **2D blends in display values, and nothing converts a colour.** PixiJS blended the bytes of a picture as they are. `three` converts colour by default, and that changes a blend. With an atlas marked as sRGB and sRGB at the output, the library draws into a hidden linear target first, and half-clear white over black read back as 188 on both backends. PixiJS gives 127, `three` with no conversion gives 128, and `sprites.spec.ts` allows 110 to 145. So the render owner turns the conversion off (section 5.3): an atlas carries no colour space, the output adds none, and the bytes of a sprite reach the canvas as PixiJS sent them. The first draft of this amendment marked an atlas as sRGB. That keeps every opaque byte and is wrong for every edge that blends, so it is withdrawn.
- **Two tests hold the blend.** White at half opacity over black reads between 110 and 145 on both backends. The soft edge of a word made with Canvas 2D, over a dark and over a light ground, is within one colour level of the PixiJS record on every edge pixel.
- `pixelArt` keeps its meaning: nearest sampling and whole-pixel placement. The spike drew one scene at three times the size and the small picture grown three times, and both matched in all 2,073,600 bytes.
- The words of a long session are new ground. The spike drew, changed and removed one label. A-22 ports the picture cache of `drawText2D` and proves it with many labels over 600 frames, with no texture left behind.
- **The card becomes the one quad (A17, unit A-25j).** A-22 put the batch of cards and its shader into `packages/2d`. A sprite in a 3D scene needs the same two, and `3d` may not import `2d`. So A-25j moves them into `core/render` and changes no byte of a 2D picture (section 3.6).

### 3.3 The module

```ts
export type ModuleOptions2D = {
  /** Same meaning as today's manifest value. Nearest-neighbour sampling and whole-pixel placement. */
  pixelArt?: boolean
  /** Replaces the canvas creation in tests. */
  canvas?: HTMLCanvasElement
  /** Added in A-13a. A scene2D id. Its pictures and tilemaps are drawn for the game. */
  scene?: string
  /** Added in A-25. */
  filters?: readonly ScreenFilter[]
  /** Added in A-25. A studio's own TSL modules, which a `shader` file with `use: 'filter'` names. Section 5.5. */
  shaders?: readonly ShaderSource[]
  /** Added in A-25b. How many pixels of the stage are one unit of the world. 1 when left out. Section 3.6. */
  pixelsPerUnit?: number
  /** Added in A-25c. How the stage is drawn in a game with a look, for every card that names no `shading` of its own. `unlit` when left out. Rule S30. */
  shading?: 'unlit' | 'raw'
}
export declare function module2D(options?: ModuleOptions2D): Module

/** What the package keeps in the renderer. Its fields are private to the package. */
export type Stage2D = Stage & { readonly kind: '2d' }
export declare const stage2D: RendererKey<Stage2D>

/** A thing with a place, or an entity with `position2D`. */
export type Drawn2D = Entity | { readonly x: number; readonly y: number; readonly rotation?: number }
/** Every 2D draw call has these two forms. */
export declare function drawCircle2D(renderer: Renderer, thing: Drawn2D, radius: number, colour: string): void
export declare function drawCircle2D(renderer: Renderer, x: number, y: number, radius: number, colour: string): void
```

**The options grow with the units.** A-08 ships `pixelArt` and `canvas` only, because the types of the others do not exist yet. Each later field comes with the unit named beside it. Adding an optional field breaks no game.

`module2D()` does these things and no more:

1. `build` adds the traits `sprite2D`, `shape2D` and `label2D`. A-25b adds `plane2D`, A-25j adds `spriteStyle2D`, and each kind in 3.5, 3.6 and 3.9 comes with its unit. No trait for a lamp is made: a light in a 2D scene is the component `light3D` (section 3.6).
2. `build` adds the group `draw entities 2D` to `onPrepare`, which calls today's `drawEntities2D`. A game that draws by hand is unaffected, because an empty query draws nothing.
3. `build` adds the group `begin 2D` to `onPrepare` before all others, and `present 2D` to `onDraw` after all others. They are today's `beginFrame` and `present`.
4. The draw calls take a thing where they took two numbers. `drawCircle2D(renderer, player, 8, 'white')` draws the player and follows it from tick to tick, so it moves smoothly (section 2.4). Two numbers still work, for a fixed point.
5. `openRenderer` imports `core/render` with `await import(...)`, and with it `three`. It asks for the render owner of the canvas (section 5.3), makes a `Stage2D` and gives it to the shell as its `Stage`. In Node this step never runs, so `automata play` and `automata replay` load no graphics code (rule S22).

### 3.4 `Stage`: one stage contract for 2D and 3D

`core` has a `Stage` type today with optional members that only one dimension fills. It keeps its name and becomes a base that both fill, with named parts that one may leave out.

```ts
export type Stage = {
  readonly canvas: HTMLCanvasElement
  fit(width: number, height: number, keep?: Rectangle): void
  view(): Shown
  /** Tells the stage which part no panel covers. No argument means the whole view. */
  setUncoveredArea(box?: Rectangle): void
  visibleArea(): Rectangle
  resolution(): number
  limitPixelRatio(cap: number): void
  background(): string
  pointAt(x: number, y: number): readonly [number, number]
  toPage(place: Place): PagePoint
  stats(): FrameStats
  rendererName(): string
  /** Gives a stage the shell's touch input, for dragging to look around. */
  connect?(touch: TouchSender): void
  /** True while the stage itself shakes the picture, so the shell must not shake it too. */
  shakesItself?(): boolean
  /** Display-only values for HUD paths that start with `stage`. */
  hudValues?(): Readonly<Record<string, string | number>>
  /** Present only where the stage supports it. The shell hides the matching setting when absent. */
  readonly looks?: LookPort
  readonly capture?: CapturePort
}
/** Where a place in the game is on the page. As today's `toPage` returns it. */
export type PagePoint = Vector2D & { visible: boolean; pixelsPerUnit?: number }
export type TouchSender = (action: string, value: boolean | readonly [number, number]) => void
export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra'
export type LookPort = {
  names(): readonly string[]
  current(): string
  choose(name: string): void
  /** The levels that this device can run, from low to high. */
  qualities(): readonly QualityLevel[]
  setQuality(level: QualityLevel): void
  /** What this device turned down from the chosen settings, and why. Absent on a stage that turns nothing down. */
  lowered?(): readonly { readonly setting: string; readonly reason: string }[]
}
export type CapturePort = { picture(): Promise<Blob>; frame(): Promise<Uint8Array> }
```

Three hooks that exist today stay: `connect` (touch look), `suppressShake` under the clearer name `shakesItself`, and `hud` as `hudValues`. The 3D starter uses the last one to show the current look.

**Quality has names and four levels.** Today it is the number 1, 2 or 3, and Ultra cannot be chosen. A saved setting of 1, 2 or 3 reads as `low`, `medium` or `high`. The shell shows `ultra` only when `qualities()` lists it. A level is a starting preset and not a wall (A12): sections 3.6 and 5.2 say what each one starts from, and a file may change every part of it. A level is in `qualities()` when the device runs its preset with nothing turned down. `lowered()` is what the shell shows beside a setting that the device could not keep.

**The contracts of row `14-api` stay as they are.** They are finished: the owner made sixteen decisions and approved the mockups on 2026-12-19, and these nine pull requests are merged: #319, #320, #321, #324, #325, #326, #327, #328 and #330. *Measured* in the merge history: all of them are at the baseline. The numbers between them belong to other rows. #336 is the next step of the HUD plan. It builds on the captures of #326 and is not part of this row. This spec builds none of it again and changes nothing that a player sees. It moves each contract to its new home.

| Contract | Home after the refactor | What must survive |
| --- | --- | --- |
| `uncoveredView2D()`: the biggest part of the view with no panel or control on it | `uncoveredView2D(renderer)`, fed by `Stage.setUncoveredArea` | It is for drawing only. It takes a `Renderer`, so a tick cannot call it. A temporary bar never moves it. |
| A HUD text with `"as": "words"`, and its `gaps`, `choices` and `icon` | Kind `hud`. Each entry in `choices` is a reference to a message. | The state holds the name of a message and never a sentence. The player's language decides the words. |
| A stick with one `"axis"` | Kind `controls` | The other half of each source is set to zero before a source is picked and before the input is recorded |
| A saved picture or video: Whole screen or Game only | The shell's film modules over `CapturePort`, and `HostPort.deliver` | A pixel-art file grows by a whole number, with its longer side at most 1920. One replay gives the same frames each time. |
| `orientations` and `fullscreen` in `automata.json` | Kind `manifest`, and `HostPort.screen` | "My device can't turn" closes the card. The Home Screen tip on an iPhone shows once. |
| The action buttons on touch | The shell's hint module | At most two actions and "…", in a row that does not move and counts as covered |

The browser journeys of these contracts are part of the corpus. They run in every unit that touches the shell, the stage or the input, above all A-05 to A-08 and A-31a. Five published examples still carry workarounds from before the contracts. They drop them when they are made again (M5).

The shell depends on `2d` today only through a default dynamic import of `openStage2D`. That import goes away: the module supplies the stage. **S5.** `startGame` with no stage module is a build error that says "Add `module2D()` or `module3D()`". The `shell -> 2d` package edge is deleted.

### 3.5 Tilemaps, camera and planes

The package has no tilemap and no camera today. The archived roadmap rows 11-scene and 11-camera asked for both. This spec builds the small part that a scene with depth needs.

```ts
export type Tilemap2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'tilemap2D'
  tileSize: number
  /** A picture id, cut into tiles from left to right and top to bottom. */
  tiles: string
  /** What a tile does. A tile with no entry is only a picture. */
  solid?: Readonly<Record<string, 'solid' | 'one-way' | 'slope-up' | 'slope-down'>>
  /** Rules that pick a tile from its neighbours. Absent in a map that is painted tile by tile. */
  terrains?: readonly Terrain2D[]
  layers: readonly {
    id: string
    plane?: string
    /**
     * Blocks of 32 by 32 tiles. The key is the block's column and row, such as `0,2`.
     * Each value holds 1,024 tile numbers, row by row. 0 is empty.
     * A block that nobody painted in is absent. Making a block and painting a cell are two ops (section 4.4).
     */
    blocks: Readonly<Record<string, readonly number[]>>
  }[]
}

/** A sheet of the picture at one distance. */
export type Plane2D = {
  id: string
  /** 0 stands still like the sky. 1 moves with the player's plane. More than 1 is nearer than the player. */
  parallax: number
  /** Share of the haze colour of the scene, from 0 to 1. The stage mixes it into each card of the plane. */
  haze: number
  /** Where the sheet stands along `z`, in units of the world. More is nearer to the camera. Left out, it is `parallax - 1`, so the player's plane stands at 0. */
  depth?: number
  /** What `castsShadow` of a sprite on this plane is when the sprite leaves it out. */
  castsShadow: boolean
  /** False draws every `lit` sprite of the plane as `unlit`. */
  receivesLight: boolean
}

/**
 * A terrain, such as grass or a cliff. Each of its tiles says which neighbours of the same terrain it expects.
 * The bits are 1 up, 2 right, 4 down and 8 left, then 16, 32, 64 and 128 for the corners, clockwise from the upper right.
 */
export type Terrain2D = {
  id: string
  label: string
  /** `sides` looks at four neighbours and needs 16 tiles. `corners` looks at eight and needs 47. */
  match: 'sides' | 'corners'
  /** A tile number, and its bits. Two tiles with equal bits are variants, and the place of the cell picks one. */
  tiles: Readonly<Record<string, number>>
}
/**
 * What to write so that `cells` become this terrain and their neighbours fit. Pure, and it reads no clock and no chance.
 * A tool turns the answer into one `setCells` op for each block.
 */
export declare function paintTerrain2D(
  tilemap: DeepReadonly<Tilemap2D>,
  layer: string,
  terrain: string,
  cells: readonly Vector2D[],
): readonly { readonly cell: Vector2D; readonly tile: number }[]

/** A line through points that others follow: a patrol, a moving platform, a rope. The 2D form of `path3D` (section 6.2). */
export type PathFile2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'path2D'
  closed?: boolean
  /** `straight` joins the points with lines. `smooth` rounds them. */
  curve: 'straight' | 'smooth'
  points: readonly { id: string; position2D: Vector2D }[]
}
export declare const path2D: ContentKind<PathFile2D>
/** The place at `at`, which counts the points: 0 is the first, and 1.5 is halfway from the second to the third. Pure. */
export declare function pathPoint2D(path: DeepReadonly<PathFile2D>, at: number): Vector2D
/** The length from the first point to `at`, in pixels. The whole line when `at` is left out. For a steady speed. */
export declare function pathLength2D(path: DeepReadonly<PathFile2D>, at?: number): number

export type Camera2D = { position2D: Vector2D; zoom: number }
/** How the camera follows, and the shots by name. */
export type Cameras2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'cameras2D'
  zoom: number
  follow: { target: string; stillArea?: { width: number; height: number }; smoothTicks: number }
  limits?: Rectangle
  shots: readonly { id: string; position2D: Vector2D; zoom: number }[]
}
export declare const cameras2D: ContentKind<Cameras2D>
export type CameraRequest2D = {
  /** Whom it follows. */
  target?: Subject
  /** A shot by name from the cameras2D file, or one written here. */
  shot?: string | Camera2D
  /** How many ticks the camera takes to get there. 0 is a cut. */
  blendTicks?: number
  /** `smooth` when left out. */
  ease?: 'smooth' | 'straight'
  priority?: number
}
/** Gives the camera back. In `core`, because 2D and 3D use the same one. */
export type HandBack = { readonly release: true; readonly blendTicks?: number; readonly ease?: 'smooth' | 'straight' }
/** Saved in the simulation, so a sequence can drive it and a replay repeats it. */
export declare function cameraRig2D(simulation: Simulation, settings: string): DeepReadonly<Camera2D>
/** Returns the request's id, for `releaseCamera2D`. */
export declare function useCamera2D(simulation: Simulation, request: CameraRequest2D): string
export declare function releaseCamera2D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void

/** Everything drawn inside the callback goes on this plane. */
export declare function drawOnPlane2D(renderer: Renderer, plane: string, draw: () => void): void
export declare function drawTilemap2D(renderer: Renderer, tilemap: string): void

/** Several sprites as one picture. Opacity and a shader then act on the whole, with no seam where two of them overlap. */
export type Group2D = {
  /** From 0 to 1. */
  opacity?: number
  /** A `shader` id with `use: 'filter'`. */
  shader?: string
  params?: Readonly<Record<string, Json>>
  /** Pixels kept round the sprites, for a glow or a blur. */
  margin?: number
}
/** Draws everything inside the callback into one picture first, and then that picture once. */
export declare function drawGroup2D(renderer: Renderer, group: Group2D, draw: () => void): void
/** A copy of what is drawn so far, for the things drawn after it to read: glass, heat, water. */
export type BackBuffer2D = {
  /** Pixels of the view. The whole view when left out. */
  area?: Rectangle
}
/** Takes the copy now. A `shader` with `use: 'filter'` reads it as the input `backBuffer`. */
export declare function copyBackBuffer2D(renderer: Renderer, copy?: BackBuffer2D): void
```

- **The camera is simulation state,** as the 3D cameras are. `cameras2D` says how it follows: the still area in the middle, the limits, the zoom and the named shots. `cameraRig2D` moves it once per tick. `useCamera2D` and `useCamera3D` share one request stack in `core`, so a cutscene takes the camera and gives it back in the same way in both. A game that calls none of these has no camera state, and its hash is unchanged.
- A block of tiles is baked once and drawn again only when a cell in it changes. The file uses the same blocks, so changing one cell in a large map is a small edit (section 4.4).
- **Planes are listed in the scene file,** in `planes` of `scene2D` (section 3.9), from back to front. A-25b adds that field together with `Plane2D`. An entity names its plane with the trait `plane2D`. Without one it is on the player's plane. **A plane is also the sorting layer of its sprites:** a later plane is drawn over an earlier one, and `order` sorts inside one plane (section 3.6). `haze` is a mix on the card and needs no pass. `parallax` shifts a plane under the camera of the stage, which is orthographic and sees no depth. `depth`, `castsShadow` and `receivesLight` are read where a look lights the scene (unit A-25c), and they change nothing in a game without one.
- The camera moves by whole pixels when `pixelArt` is on. Each plane rounds by itself, so a slow plane does not shimmer.
- Camera trauma and kick from the feel table are added in the renderer and never change the saved place.
- **Terrains (A13, unit A-25h).** A painter chooses "grass" and not a tile number. `paintTerrain2D` gives the tiles for the painted cells and for their neighbours, from the bits of each tile. A file still holds tile numbers only, so a game that reads a map needs no terrain code. Where two tiles fit, the column and the row of the cell pick one, so two machines write equal bytes. A map with no `terrains` is painted and read as before.
- **Paths (A13, unit A-25h).** `path2D` is a file of points. One curve function in the module `numbers` of `core` gives the place between two points for any number of coordinates, so `path2D` and `path3D` share it. It is the curve of the paused rail draft `#396`. A-25h moves that one function into `core` and changes nothing in it, and A-26 ports the rest of the draft. A thing follows a path by asking `pathPoint2D` for a place in `onTick`. The answer depends on the file and on `at` alone, so a replay repeats it.
- **Groups and the back buffer (A13, unit A-25i).** A figure made of several sprites that fades as one, and a pane of glass that bends what is behind it, both need a picture of pictures. `drawGroup2D` and `copyBackBuffer2D` do that for a game that draws by hand, and the components `group2D` and `backBuffer2D` do it for a thing in a scene file (section 3.9). *Planned:* a group is drawn into a target of the shared renderer and laid down as one card. `copyBackBuffer2D` copies what is drawn so far into a second target, and a shader reads that copy as a picture. The spike tried neither, so the unit proves both on WebGPU and on WebGL2 before it builds on them. A game that uses neither draws as before.

### 3.6 Sprites, light and air

**S31. One sprite, on a 2D stage and in a 3D scene (A17).** A sprite is a textured quad that stands in the world. `drawSprite2D` puts it on the 2D stage, in pixels. `drawSprite3D` puts it into a 3D scene, in metres (section 5.6). Both hand the same quad to one batch in `core/render`, and one shader draws it. There is no second sprite and no `Material2D`. A sprite that wants more than its picture names a `shader` file, or the one `Material3D`.

**After Gate A.** [A26](#a26-radial-lights-and-grounded-sprite-shadows) amends the A17 rules below for `lit` sprites, occluders, quality and shadows at `low`. A game without a look can opt into radial lights. A look remains the only source of lighting when present.

The first drafts planned a light pipeline of its own for 2D in this section, with an atmosphere kind, a lamp trait and a light node type. A17 withdraws it. None of the three was ever code. A lit sprite takes the light of a look, and the table below says where each part of the old plan went.

```ts
/** How a drawn thing takes light. Rule S30 in section 5.1. In `core`. */
export type Shading = 'lit' | 'unlit' | 'raw'
/** How a quad turns to the camera. `free` keeps its own turn. `y` turns round the upright axis alone. `camera` faces the camera fully. In `core`. */
export type Billboard = 'free' | 'y' | 'camera'
/** What a sprite has on a 2D stage and in a 3D scene. In `core`, as plain data with no type of `three`. */
export type QuadOptions = {
  /** A cell of a row of square pictures, as today. Left out, the whole picture. */
  frame?: number
  /** The point of the picture that stands at the place, from 0 to 1 across and down. The quad turns and flips on it. */
  pivot?: readonly [number, number]
  flipX?: boolean
  flipY?: boolean
  /** Multiplies the picture. `#ffffff` when left out. */
  colour?: string
  /** From 0 to 1. */
  alpha?: number
  /** How many pixels of the picture are one unit of the world. */
  pixelsPerUnit?: number
  /** `nearest` keeps pixel art crisp at any size and angle. Left out, the filter that the picture was loaded with. */
  filter?: 'nearest' | 'linear'
  /** A share of alpha, from 0 to 1. A texel below it is not drawn, and the rest is solid. 0 blends the sprite. */
  cutout?: number
  /** Lower is drawn first among the sprites of one sorting layer. 0 when left out. */
  order?: number
  /** Left out, `unlit`, or the `shading` of `material` when the sprite names one. */
  shading?: Shading
  /** A `material3D` id (section 5.6). The picture of the sprite takes the place of its colour map. It needs `module3D`. */
  material?: string
  /** A `shader` id with `use: 'material'`, and the values of its fields (section 5.5). It needs no `module3D`. */
  shader?: string
  params?: Readonly<Record<string, Json>>
  /** A picture id. Left out, the picture named `<id>-normal` when the game has one, and else a flat face. Only `lit` reads it. */
  normalMap?: string
  /** Needs a `cutout` above 0. Left out, false, or what the plane of the sprite says. */
  castsShadow?: boolean
  /** The picking id, as `owner` of a `Placement3D` (section 6.4). */
  owner?: number
}

/** In `2d`. `scale` and `rotation` are those of today. */
export type SpriteOptions2D = QuadOptions & { scale?: number; rotation?: number }
export declare function drawSprite2D(renderer: Renderer, id: string, thing: Drawn2D, options?: SpriteOptions2D): void
export declare function drawSprite2D(renderer: Renderer, id: string, x: number, y: number, options?: SpriteOptions2D): void
/** A trait beside `sprite2D`, for a thing that needs more than the six fields of that trait. The three that are left out are fields of `sprite2D` already. */
export declare const spriteStyle2D: TraitDefinition<Omit<QuadOptions, 'frame' | 'flipX' | 'alpha'>>

/** A component. A shape that blocks light and that nobody sees. It gives a sharper shadow than the picture of a sprite can. */
export type Occluder2D = {
  /** Pixels, round the place of the thing. The shape is closed. */
  polygon: readonly Vector2D[]
  /** Blocks from the front only, for a wall that is seen from above. */
  oneWay?: boolean
}
/** In `core/render`. Section 5.7. */
export declare const paletteSnapFilter: ScreenFilter
/** In `2d`, from the entry `@automataframework/2d/shaders` alone and never from the root. A `ShaderSource` for a quad with `backBuffer2D`: it mirrors what is drawn so far above a line, with a ripple. */
export declare const waterShader2D: ShaderSource
```

- **Where each field starts.** A field that is left out has the value of today, so a game that sets none draws as before. On the 2D stage a sprite stands with its top left corner at the place and turns on its middle, a pixel of the picture is a pixel of the stage, and `cutout` is 0, so the sprite blends. In a 3D scene the pivot is the middle, `pixelsPerUnit` is 100, the number that Unity starts a sprite with, and `cutout` is 0.5.
- **The trait `sprite2D` keeps its six fields.** A trait is saved state. A new field in it would change the hash of every game that has one. So the new fields are the second trait `spriteStyle2D`, which only a thing that needs one carries, and no state hash changes.
- **Order.** A frame of the stage is drawn plane by plane, from back to front (section 3.5). Inside one plane the draws are sorted by `order`, and equal ones keep the order of their calls. A shape or a word has no `order` and counts as 0. So a game that sets none is drawn in the order of its calls, as today, and sprites of one atlas that follow each other are still one instanced draw (section 3.2).
- **What is shared, and what a game ships.** The batch, the shader of the plain quad and `QuadOptions` are in `core` and `core/render`. `2d` and `3d` both use them, and neither imports the other (section 8.2). The shader of the plain quad holds no light. A 2D game that lights nothing therefore ships no shader of a look and no light function, and a bundle test holds that.

**The stage is a view of the world (A17, unit A-25b).** A place of the stage, `x` and `y` in pixels on a plane of depth `z`, is the place `(x / p, -y / p, z)` of the world, where `p` is `pixelsPerUnit` of the stage. `y` turns over, because it grows downwards on the stage and upwards in the world. With `p` left out a unit is a pixel, and a game that names no light never meets the rule. A game with lights sets `p` so that a `range` in metres means what its author expects: with 32, a lamp of range 4 reaches 128 pixels. The camera of the stage is an orthographic `CameraView3D` that looks along `-z` (section 5.4). In a game with both stages each keeps its own camera, and both draw into one picture with one depth buffer (rule S29).

**Light on a 2D stage is the light of a look (A17, unit A-25c).** `module2D()` beside `module3D({ looks: [vintageLook3D()] })` is a lit 2D game. It needs no 3D scene and no 3D camera.

- **A sprite that says `lit`** is drawn by the look, in its scene pass, through the camera of the stage. It takes the sun and the lamps of the scene, their shadows, the fog of the `atmosphere3D` and the bloom of the look. Its normals come from `normalMap`. With none it is a flat face that looks at the camera, which is how a lamp in front of a wall lights it.
- **A light is the component `light3D`,** the one `Light3D` of section 5.6, on an object of the `scene2D`. `module3D` registers that component, so a 2D scene may carry it only in a game with a look. Its place in the world follows from the place of the object by the rule above.
- **A shadow is a real one.** A sprite with a `cutout` and `castsShadow` is drawn into the shadow maps of the look with its clear texels left out. A plane in front then shades a plane behind it, and a low sun makes a long shadow, by the direction of the light and the depths of the planes. An `occluder2D` is an unseen shape that casts into the same maps (unit A-25i).
- **A sprite that says `unlit`** is drawn in the same pass and takes no light (rule S30). One that says `raw` is drawn after the tone step and keeps its bytes.
- **With no look in the game** nothing tones the picture, and `unlit` and `raw` are one draw with the bytes of A-22. A sprite that says `lit` is then drawn as `unlit`. In development the console says so once, and `automata check` writes a note with the fix: add `module3D` with a look.
- **Quality is the look's.** The lit part of a 2D game reads the `passes` of its `look3D` file, with `qualityPresets3D` as the start, and `fit` and `lowered` say what a device turned down (section 5.2). There is no second table of presets.
- **Haze goes by depth on a stage.** The retro light works its haze out from the distance between the eye and the surface, `length(eye.sub(world))` in `packages/3d/src/shaders/vintage/light/light.ts`. An orthographic camera has no eye at one point. Its rays are parallel, and the place that stands in for the eye is far behind the stage, so that distance would haze every plane alike and the edge of the picture more than its middle. Under an orthographic projection the retro light therefore takes the view depth, which is the distance along the view direction. Under a perspective one it keeps the distance from the eye, so no 3D frame of the record changes. A-25c does it, as the first unit that draws a lit stage.
- **The physical light follows in A-26.** A-25c proves a lit stage under the retro light. Its sun shadow is an orthographic map round a focus and needs no fit to the camera, and it draws on WebGL2, so it is the light for a phone. The cascades, the clusters and the screen passes of the physical light learn the orthographic camera in A-26 (section 6.2). Until then a `lit` sprite of the stage is drawn `unlit` under the physical light, and `lowered` has one entry with `pass: 'shading'` that says so.

| The first plan | Now |
| --- | --- |
| A separate atmosphere with `hazeColour` | `hazeColour` of the `scene2D` (section 3.9). The stage mixes it into each card of a plane by the `haze` of that plane. It is a feature of the quad shader and no pass. |
| `ambientColour` and `keyLight` | The sky and the `sun` of the `atmosphere3D`. `shadowLength` follows from the direction of the sun and the depths of the planes. |
| The lamp trait | The component `light3D`, with a point or a spot light |
| `planes-2d`, with a normal picture for each plane | `normalMap` of the sprite, and the rule for `<id>-normal` |
| `shadows-2d` | The shadow maps of the look, with `cutout` and `castsShadow` |
| `occluders-2d` | `occluder2D` as an unseen shape in the same shadow maps |
| `light-2d` | The light of the look |
| `water-2d` | `waterShader2D` on a quad with `backBuffer2D` (unit A-25i) |
| `bloom-2d` | `bloom` in the `passes` of the look |
| `palette-snap-2d` | `paletteSnapFilter`, a `ScreenFilter` (section 5.7) |
| Separate light passes and presets | `passes` of the `look3D` file, and `on` of each filter in a list |
| Separate light nodes and frame view | A `ScreenFilter` in `module2D({ filters })`, or a `RenderNode3D` beside a look |

- Colours in palette snap are compared in Oklab with the shared `colour` functions from unit A-05a.
- **The screen filters of a scene are a list in its file.** `filters` of a `scene2D` holds them as the list of a `look3D` does, with `settings` and `on` for each (section 5.7). The palette of a scene is the `settings` of its `paletteSnap` entry.
- **The low level stays playable.** A lit 2D scene at `low` may turn every shadow off. A test for each lit example checks that the player and the hazards are still visible there.

**Who draws what.**

1. *With no look.* The stage draws its cards plane by plane into the picture of the render owner, in display values. The screen filters of the game follow, in the runner for full-screen steps of `core/render` (section 5.7). This is the path of A-22, and it loads nothing of `3d`.
2. *With a look.* The look draws the `lit` and the `unlit` cards of the stage in its scene pass, through the camera of the stage. The `raw` cards follow the last pass that tones, as rule S29 says. Then the filters run. Shapes, words and tiles have no `shading` of their own. They and every sprite that names none take `shading` of `module2D`, which is `unlit` when left out. A stage that is a crisp layer over a world says `raw` there once.

There is one library and one device, and no state to repair between two owners. The runner is not the 3D render graph, so the package `2d` never depends on the package `3d` (S18).

### 3.7 What stays out of the package

The high-effort look is made in the examples, where a person can read it, copy it and change it. The `author-2d-scene` skill teaches it (section 9.4).

| Stays in the examples | Why it is not in the package |
| --- | --- |
| Procedural painters for rock, wood, roofs, plants and crowds | Each serves one picture |
| Surface painting from shape, form and material | It is an art method. The package only needs the pictures and normals it makes. |
| Global light bounce and light shafts | Costly, and not every scene wants them. An example adds them as its own `ScreenFilter`, or as a `RenderNode3D` beside its look. |
| Figure rigs, walk cycles, body plans, cloth, ropes | A game can use sprites. A rig is a choice of style. |
| Time-of-day tables and weather | One example's data |
| Bitmap fonts and in-canvas menus | The shell draws text and menus |
| Its own store, input, loop, save or event code | `core` and `shell` already do this |
| A step sequencer and music voices | One example's music |

**The test for a new package feature.** Two finished examples need it, and it is the same code in both. Until then it stays in the example. A test in unit A-25c adds a light-bounce screen filter from an example folder to prove that no package change is needed.

### 3.8 2D physics and the one character controller

This is owner decision A23. A 2D game that wants bodies imports `@automataframework/physics/2d`. A game that does not pays nothing for it. The floating capsule moves a character in 2D and in 3D, so there is one default character controller and not two.

**Withdrawn.** The first form of this section planned a mover in pure TypeScript inside `2d`, on boxes, with its own platforms. `PlatformerSettings2D`, `PlatformerBody2D`, `PlatformerInput2D`, `MovingPlatform2D`, `createPlatformer2D` and `movePlatformer2D` were plans and never code. The archived row 13a, which parked the 2D build of Rapier, is open again and is done here.

**S33. 2D physics is opt-in, and it stands apart from 3D.**

1. *Three entries, one package.* `@automataframework/physics` gains one entry and keeps two.

   | Entry | Holds | Loads |
   | --- | --- | --- |
   | `@automataframework/physics` | The 3D physics of today | `@dimforge/rapier3d-deterministic-compat` |
   | `@automataframework/physics/2d` | `loadPhysics2D`, `physicsModule2D`, bodies, `worldQuery2D`, `touches2D`, `addTilemapColliders2D` and the 2D character controller | `@dimforge/rapier2d-deterministic-compat` 0.21.0 (section 8.6) |
   | `@automataframework/physics/kinds` | The schemas and the kinds of both: `physics2D`, `movement2D`, `bodySchema2D`, `shapeSchema2D` beside the 3D ones | No WebAssembly. Node, `automata check` and Automata Studio read it. |

2. *Nothing crosses.* No file that the `/2d` entry reaches imports `@automataframework/3d`, `three` or the 3D build of Rapier, and no file that the root entry reaches imports the 2D build. The `/kinds` entry imports neither build. `@automataframework/2d` and `@automataframework/3d` never import `physics`. `tests/package-boundaries.test.ts` holds each of these. Two bundle tests hold the first (section 3.10). One builds the entry alone and finds no module of `three`, of `@automataframework/3d` and of the 3D build of Rapier. The other builds the 2D starter with the entry added. A drawn 2D game already holds `three`, because its stage draws on it (A14), so that test asks for no module of `@automataframework/3d` and of the 3D build, and for the same list of `three` modules with the entry and without it. What the entry needs to know of a `scene2D` or a `tilemap2D` it takes from `2d` with `import type`, which leaves no import in the built file (section 8.2).
3. *What is shared is a file of plain TypeScript.* The words for a body type, the fields of a shape that have no dimension, the touch phases, the layers and the snapshot envelope are written once inside the package, and both entries import them. Neither entry imports the other.
4. *The WebAssembly loads in `build()`,* as rule S2 says for 3D. `loadPhysics2D()` is called once, and a retry, a replay or a test then makes a simulation with no `await`.
5. *A 2D game still writes pixels.* The kind `physics2D` holds `pixelsPerMetre`, and the adapter divides and multiplies by it at its boundary, so Rapier works with sizes near 1. Left out, it is 16. Gravity, speeds and sizes in a 2D file are in pixels, and `y` grows downward as on the stage. **The adapter scales and never flips.** Inside Rapier `y` grows downward too, so down is `+y` on both sides of the boundary and no sign changes there. The kind holds `gravity2D`, in pixels per second squared. Left out, it is `{ x: 0, y: 9.81 * pixelsPerMetre }`, which is `{ x: 0, y: 156.96 }` at 16 pixels per metre: the 9.81 metres per second squared of `physics3D`, down the screen. A setting that is a speed is a size and has no sign: `jumpSpeed` and `maxUpSpeed` go up the screen, and `maxDownSpeed` goes down it. The normal of a floor points up the screen, so it is `(0, -1)`, and that is what `slopeNormal2D` holds while no ray hits.
6. *Saved state is a snapshot, and it is whole.* `physicsModule2D` saves and loads as `physicsModule3D` does today: the bytes of the Rapier world, the handles by id, the touches and the ground tags, under the key `physics2D`. Two more things stand beside the ground tags, because Rapier does not know them. `oneWay` is the sorted list of the keys of the shapes that have that mark, so the rays of a character read the same floors after a load. `characters` holds the `FloatingCapsule2D` of each scene character by the name of its thing. A rollback restores all of it, and the next tick gives the result of the first run.
7. *A character is saved in one of two places, and each is whole.* A game that calls `addFloatingCapsule2D` or `addFloatingCapsule3D` itself keeps the capsule that the call returns in its own state. It is plain data, and that is what a 3D game does today. A scene character, which `moveCharacter2D` or `moveCharacter3D` moves, is kept by the physics module: in `characters` of `physics2D`, and in `characters` of the saved value of `physicsModule3D`. **In 3D that key is written only while the scene holds a thing with `characterController3D`.** A game of today has none, so its saved value has the bytes of today, and every state hash of A-01 is equal, bit for bit. A capsule holds all that the next tick reads: its settings, its jump timers, its drop tick and its crush counter. So a rollback into the middle of a jump, of a drop through a floor or of a crush gives the tick of the first run.

**What the 2D entry holds.** Each 3D function of today has a 2D twin with the same arguments, and `Vector2D` where the 3D one takes `Vector3D`. A rotation is one number, in degrees.

| 3D, as today | 2D, new in A-25d |
| --- | --- |
| `loadPhysics3D`, `physicsModule3D`, `physics3D` | `loadPhysics2D`, `physicsModule2D`, `physics2D` |
| `bodySchema3D`, `shapeSchema3D`, `physicsComponents3D` with `body3D` | `bodySchema2D`, `shapeSchema2D`, `physicsComponents2D` with `body2D` |
| `addBody3D`, `removeBody3D`, `placeBody3D`, `addSceneBodies3D` | `addBody2D`, `removeBody2D`, `placeBody2D`, `addSceneBodies2D` |
| `bodyPosition3D`, `bodyRotation3D`, `bodyVelocity3D`, `setBodyVelocity3D` | `bodyPosition2D`, `bodyRotation2D`, `bodyVelocity2D`, `setBodyVelocity2D` |
| `setBodyGravityScale3D`, `setShapeEnabled3D` | `setBodyGravityScale2D`, `setShapeEnabled2D` |
| `worldQuery3D` with `ground`, `sweep`, `sight` and `areasAt` (*measured*, `WorldQuery3D` in `core`) | `worldQuery2D` with the same four: `ground` straight down the screen, `sweep` with a circle where 3D moves a ball, `sight` between two places, and `areasAt` with the sorted ids of the sensors that hold a place |
| `touches3D` with `enter`, `stay` and `leave` | `touches2D`, with the same three phases |
| Shapes `box`, `sphere`, `capsule`, `cylinder`, `mesh`, `hull` | Shapes `box`, `circle`, `capsule`, `hull` |
| `layer`, `mask`, `sensor`, `friction`, `bounce`, `density`, `ground` on a shape | The same seven fields |

```ts
/** One set of words for 2D and 3D. `/kinds` exports it. */
export type BodyType = 'static' | 'rigidbody' | 'kinematic'

export type ShapeDescription2D = ShapeFields2D &
  (
    | { shape: 'box'; size2D: Vector2D }
    | { shape: 'circle'; radius: number }
    | { shape: 'capsule'; radius: number; height: number }
    /** From 3 to 64 points. The hull round them is the shape. */
    | { shape: 'hull'; points2D: readonly Vector2D[] }
  )
export type ShapeFields2D = {
  id?: string
  position2D?: Vector2D
  /** Degrees. */
  rotation?: number
  layer?: string
  mask?: readonly string[]
  sensor?: boolean
  friction?: number
  bounce?: number
  density?: number
  ground?: string
  /** A floor that a character passes from below and stands on from above. */
  oneWay?: boolean
}
export type BodyDescription2D = {
  type: BodyType
  shapes: readonly ShapeDescription2D[]
  velocity2D?: Vector2D
  lockRotation?: boolean
  gravityScale?: number
  /** How fast the body loses speed with nothing touching it. Rapier gets it only when the file names it. */
  linearDamping?: number
  /** The same for its spin. */
  angularDamping?: number
  /** Of a kinematic body alone. Left out, it is `velocity`. */
  movedBy?: 'velocity' | 'position'
}

/** Where a kinematic body with `movedBy: 'position'` stands after the next step. */
export declare function moveBodyTo2D(source: PhysicsSource, id: string, position2D: Vector2D, rotation?: number): void
export declare function moveBodyTo3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion3D): void

/**
 * One static body with the merged colliders of the `solid` table of a tilemap.
 * `tilemap` is the id of a `tilemap2D` file or the map itself, for a map that the game makes.
 */
export declare function addTilemapColliders2D(
  source: PhysicsSource,
  tilemap: string | DeepReadonly<Tilemap2D>,
  options?: {
    /** The collision layer of the shapes. */
    layer?: string
    ground?: string
    /** The ids of the layers of the tilemap that collide. Left out, they are the layers of the player's plane. */
    tilemapLayers?: readonly string[]
  },
): void
```

**Body types, in 2D and in 3D.**

- **Three words.** `static` never moves. `rigidbody` is moved by forces, by gravity and by what it meets. `kinematic` is moved by the game and pushes what it meets. `bodySchema2D` and `bodySchema3D` hold the same enum, and the TypeScript types take these three words alone, so code that says `fixed` or `dynamic` does not compile after A-25d (A2).
- **An old file is still read.** `fixed` is read as `static` and `dynamic` as `rigidbody`. That is a version step of the component `body3D`, run where a file is parsed and nowhere else (C1). A-25d writes the new word into each file that it may change.
- **No hash moves.** The word of a body type is in no save: `SavedPhysics3D` holds the bytes of the Rapier world, the handles, the touches and the ground tags (*measured*, `packages/physics/src/bodies/part.ts` at `3d217b7e`). Rapier gets the same body in the same order, so the snapshot has equal bytes, and every state hash and frame hash of A-01 is equal.
- **A name that is data keeps its bytes.** A-25d rewrites a content file only where no bake digest and no recorded hash covers its bytes. A file that one covers keeps `fixed` or `dynamic` through Gate A, is read through the version step, and stands on the list of section 8.1 with its reason. A search of `packages` at `7f8e136c` finds the old word as the type of a body in these places (*measured*), and A-25d changes each of them:
  - **The schema.** `packages/physics/src/world/shapes.ts:61` holds the enum and `:68` asks for `fixed`. `packages/physics/src/bodies/bodies.ts:85` uses the word as the name of a Rapier builder, so it gets a small table from the new word to the builder.
  - **Code that reads the word with no schema.** `packages/3d/src/cameras/targets.ts:25`, in `fadeable3D`, reads the scene as it is written, before any parse. After the unit it takes `static` and `fixed` alike, in a comparison of its own. It imports nothing from `physics`, so point 2 of rule S33 holds, and CAM-74 passes for a scene that says either word.
  - **Code that writes the word.** `packages/physics/src/bodies/scene-bodies.ts:70`, `packages/physics/src/movement/capsule.ts:25`, `packages/worlds/src/environment/compile.ts:12`, `packages/worlds/src/play/open.ts:22` and `packages/worlds/src/play/read.ts:96`. Each writes the new word. Where the word goes into bytes that a digest or a recorded hash covers, the place keeps the old word through Gate A and stands on the list.
  - **The two 3D examples.** `packages/examples-3d/orbit/src/room.ts:111`, and `packages/examples-3d/physics/src/game.ts:29` and `:47`.
  - **Tests.** Three fixture files of content, `scene.json` of `aim-range` and of `wall-and-trigger` and `room.json` of `play-room`, and the test code and fixtures of `3d`, `physics`, `tools` and `worlds` that make a body. The unit lists each.
  - **The guide of the package.** `packages/physics/README.md:14` shows `type: 'dynamic'` in its first sample (*measured* at `91d9ff39`), and A-25d writes `rigidbody` there. `tests/lib/older-content.ts:150-156` is not on this list. It says `fixed` on purpose, as a fixture of older content that the version step must still read, and A-25d leaves it untouched.
- **Damping is optional, in 2D.** `bodySchema2D` holds `linearDamping` and `angularDamping`, both zero or more. A-25d gives each to Rapier only when the file names it. A body that names neither is built as before, so its snapshot has the bytes that it had. Rapier keeps both numbers in the bytes of its world, so they come back with a save and with a rollback.
- **A kinematic body moves in two ways.** With `movedBy: 'velocity'` the game calls `setBodyVelocity2D` or `setBodyVelocity3D`. That is the kinematic body of today, so a game of today builds the same world. With `movedBy: 'position'` the game calls `moveBodyTo2D` or `moveBodyTo3D` with the place for the next step, and Rapier works out the speed, so a platform, a lift or a door carries and pushes what it meets. `moveBodyTo*` on any other body is an error that names the body and its type.

**Colliders from a tilemap.** `addTilemapColliders2D` reads the `solid` table of a `tilemap2D` (section 3.5) and adds one `static` body, `tilemap:<id>`.

- **It takes an id or a map.** A string is the id of a `tilemap2D` file. A map value is for a map that the game makes itself, and its `id` names the body.
- **Only the layers of the player's plane collide.** A layer collides when it names no `plane`, or when its plane has a `parallax` of 1. A layer of any other plane is scenery: it moves across the screen at another speed, so a collider could not stay under its picture. `tilemapLayers` of the options names the layers that collide in place of that rule, and a name of a layer whose plane has another `parallax` is an error that names the layer. Each layer that collides gives its own colliders, layer by layer in the order of the file.

- A run of `solid` cells in a row is one box, and equal runs in the rows below join it. A body that slides along a floor then meets one edge and not a seam at every tile.
- A run of `slope-up` or `slope-down` cells on one diagonal is one `hull` of three points.
- A `one-way` cell gives a thin box along its top edge, with `oneWay`, and a run of them is one box.
- The cells are read row by row from the top left, so every machine makes the same colliders in the same order, and their handles in a snapshot are equal.
- An edit of the cells makes the body again in that order. A recorded play with that edit replays to an equal hash.
- A tilemap with no `solid` table gives no body, and so does one with no layer that collides. `physicsModule2D` calls the function with the id of each tilemap of the `scene2D`, and a game calls it with the value of a map that it makes itself.

**The character controller.** The floating capsule that `physics` holds today for `movement3D`, which came from the owner's old template, is the default controller of both dimensions. It is a `rigidbody` capsule that never turns. Rays below it find the ground, and a spring holds it at a set height above that ground, so it crosses a step, a slope and uneven ground with no snag, and it still pushes a crate and is pushed by one.

```ts
/** The kind `movement2D`, in `config/movement.json`. It holds the two blocks of `movement3D`, and `mode`. */
export type Movement2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'movement2D'
  /** Left out, it is `sideView`. */
  mode?: 'sideView' | 'topDown'
  floating?: FloatingSettings2D
  movement?: MovementSettings2D
}
export type FloatingSettings2D = {
  radius?: number
  height?: number
  hoverHeight?: number
  /** Pixels from the centre ray to each of the two outer rays. */
  raySpan?: number
  reach?: number
  hoverFrequency?: number
  /** Ticks in a row with no room before the capsule is `'crushed'`. */
  crushTicks?: number
  /** Left out, it is 1: the capsule settles with no bounce. */
  dampingRatio?: number
  heightTolerance?: number
  settleSpeed?: number
  maxUpSpeed?: number
  maxDownSpeed?: number
  groundedFrames?: number
  groundMask?: readonly string[]
}
export type MovementSettings2D = {
  speed?: number
  acceleration?: number
  deceleration?: number
  airSteer?: number
  groundFriction?: number
  airFriction?: number
  /** Degrees. Side view alone. */
  slopeLimit?: number
  jumpSpeed?: number
  coyoteTicks?: number
  jumpBufferTicks?: number
  airJumps?: number
  hopCut?: number
  apexSpeed?: number
  apexGravity?: number
  cornerNudge?: number
  /** Ticks in which the rays skip a one-way floor after `dropDown`. */
  dropTicks?: number
  wallSlideSpeed?: number
  wallJump?: { away: number; up: number }
  /** `landed` is set only after this many ticks in the air. Left out, it is 6, as in `movement3D`. */
  landAirTicks?: number
  /** And only after a drop of this many pixels. Left out, it is 0.3 metres, by `pixelsPerMetre`. */
  landDrop?: number
  /** And never in the first ticks after the capsule was added. Left out, it is 30. */
  appearTicks?: number
  /** The length of a step, in pixels. `Events.step` comes once for each such way on the ground. Left out, it is 1.4 metres, by `pixelsPerMetre`, which is 22.4 pixels at 16 pixels a metre. */
  stepDistance?: number
}
/** In `core`. What `jumpTiming` reads and gives back. Both capsules hold one, and it is saved with them. */
export type JumpTimers = {
  /** The game tick of the last tick on the ground. Null after a jump, until the next ground. */
  lastGround: number | null
  /** The game tick of the last press that no jump has used. */
  pressed: number | null
  /** Jumps made in the air since the last ground. */
  airJumps: number
  /** True once the hop of this jump is cut. */
  cut: boolean
}
export type JumpSettings = {
  jumpSpeed: number
  coyoteTicks: number
  jumpBufferTicks: number
  airJumps: number
  hopCut: number
  apexSpeed: number
  apexGravity: number
}
/**
 * In `core`. Pure: it reads no clock and changes none of its arguments.
 * `rise` is the speed away from the ground, positive upward, in the units of the caller. 3D gives `velocity.y`, and 2D gives `-velocity.y`.
 */
export declare function jumpTiming(
  timers: DeepReadonly<JumpTimers>,
  input: { jumpPressed: boolean; jumpHeld: boolean },
  body: { rise: number; grounded: boolean },
  tick: number,
  settings: JumpSettings,
): {
  timers: JumpTimers
  /** True on the tick of a jump. */
  jumped: boolean
  /** The new speed upward: `jumpSpeed` after a jump, less after a cut hop, and `rise` unchanged otherwise. */
  rise: number
  /** What the gravity of the body is multiplied by: `apexGravity` near the top of a held jump, and 1 otherwise. */
  gravityShare: number
}

/**
 * What a save keeps of a character, and all that the next tick reads. It holds the fields of `FloatingCapsule3D` with `Vector2D`.
 * `FloatingCapsule3D` holds `floating` in the same way today, and its jump timers in a field of its own.
 */
export type FloatingCapsule2D = {
  id: string
  mode: 'sideView' | 'topDown'
  /** The settings that `addFloatingCapsule2D` read, with every value that the file left out filled in. */
  floating: Required<FloatingSettings2D>
  jump: JumpTimers
  /** Ticks in the air, the highest place and the fastest fall since the last ground. `landed` is worked out from them, by the three thresholds of `MovementSettings2D`. */
  air: { ticks: number; peak: number; fallSpeed: number }
  /** Ticks in a row with no room. At `crushTicks` of `floating` the capsule is `'crushed'`. */
  crushedTicks: number
  grounded: boolean
  steadyFrames: number
  hits: number
  ground: string | null
  slopeNormal2D: Vector2D
  facing2D: Vector2D
  /** The body under the nearest ray. */
  standingOn: string | null
  /** The game tick until which the rays skip a one-way floor. */
  dropUntil: number
  landed: { tick: number; drop: number; speed: number; ground: string; position2D: Vector2D } | null
  /** The game tick at which the capsule was added. `appearTicks` counts from it. */
  appeared: number
  /** Pixels walked on the ground and not yet counted as a step. Each `Events.step` takes the setting `stepDistance` from it. */
  distanceSinceStep: number
}
/** The input of `moveFloatingCapsule3D` of today, with a name. */
export type CharacterInput3D = { direction3D: Vector3D; jumpPressed: boolean; jumpHeld: boolean; sprint: boolean }
export type CharacterInput2D = {
  /** Each part from -1 to 1. Side view reads `x` alone. */
  direction2D: Vector2D
  jumpPressed: boolean
  jumpHeld: boolean
  dropDown: boolean
}

export declare function addFloatingCapsule2D(
  source: PhysicsSource,
  id: string,
  position2D: Vector2D,
  settings?: Pick<Movement2D, 'mode' | 'floating'>,
): FloatingCapsule2D
/** One tick of the hover and of the movement. It reads `capsule.floating`, so it needs no file. `'crushed'` when the capsule has no room left. */
export declare function moveFloatingCapsule2D(
  source: PhysicsSource,
  capsule: FloatingCapsule2D,
  input: CharacterInput2D,
  tick: number,
  settings?: MovementSettings2D,
): 'free' | 'crushed'

/** The scene components. `movement` is the id of a `movement2D` or of a `movement3D` file. */
export type CharacterController2D = { movement?: string }
export type CharacterController3D = { movement?: string }
/** Moves the thing of the scene that holds the component, and triggers its events. */
export declare function moveCharacter2D(simulation: Simulation, name: string, input: CharacterInput2D): 'free' | 'crushed'
export declare function moveCharacter3D(simulation: Simulation, name: string, input: CharacterInput3D): void
```

- **Side view is the default.** Three rays point down, one in the centre and one at each side by `raySpan`. `dampingRatio` is 1 and `heightTolerance` is small when a file names neither, so the capsule settles in a few ticks and does not bob. That is what a pixel-art platformer needs. A file may loosen both.
- **Forgiveness is one function.** `coyoteTicks`, `jumpBufferTicks`, `hopCut`, `apexSpeed`, `apexGravity`, `cornerNudge` and `airJumps` have these names in `movement3D` today. One pure function in `core`, `jumpTiming`, takes the timers, the input, `rise` and `grounded` of the body, the tick and the settings, and says whether to jump, to cut the hop or to lighten gravity. Both controllers call it. `rise` is positive upward for both, so the function never knows which way the screen goes: `jumpSpeed` is a speed up the screen, the 2D controller writes it as `-jumpSpeed` into `velocity2D.y`, and the 3D one writes it into `velocity.y` as today. `cornerNudge` asks the world, so it stays in each controller. The timers are `jump` of the capsule and are saved with it, so a rollback into the middle of a jump gives the same jump. They count `gameTick`, so a freeze does not use them up.
- **Moving platforms.** The capsule reads the velocity of the body under its nearest ray and adds it to its own, so it rides a kinematic platform and a `rigidbody` raft alike. `standingOn` in the capsule names that body.
- **One-way floors.** The capsule shape never meets a shape with `oneWay`. Its rays hit one only while the feet are above it and the capsule does not rise. `dropDown` makes the rays skip such floors for `dropTicks`. A `rigidbody` that is no character meets a one-way floor as a floor from both sides. **Both halves of the rule are saved.** That the capsule shape does not meet the floor is written into the solver groups of the two shapes, and those are part of the bytes of the Rapier world. That a shape has the mark is in `oneWay` of the saved value (rule S33, point 6), and `dropUntil` is in the capsule.
- **Walls.** With `wallSlideSpeed`, a capsule that falls along a wall and is steered into it falls no faster than that speed. With `wallJump`, a jump there pushes it away and up. A file with neither has no wall move.
- **Crushing.** When a kinematic body or the ground leaves the capsule no room for `crushTicks` ticks in a row, the function returns `'crushed'`, and the game decides what that means. The count is `crushedTicks` of the capsule, so it is saved, and a tick with room sets it to 0.
- **Top down.** `mode: 'topDown'` sets the gravity scale of the capsule to 0 and turns the hover and the jump off. `direction2D` then steers on both axes with the same `speed`, `acceleration`, `deceleration` and `groundFriction`, the capsule faces where it goes, and Rapier slides it along what it meets. It is the same component, the same functions and the same file. **The mode changes the capsule alone.** The gravity of the world still pulls every other `rigidbody` down the screen, so a top-down game writes `gravity2D: { x: 0, y: 0 }` into its `physics2D` file. With no gravity nothing presses a crate onto a floor, so no friction slows it, and a pushed crate would slide on for ever. So a crate of such a game names a `linearDamping`, and an `angularDamping` if it may turn. The damping then brings it to rest a short way from where the push ended. `automata check` names a game whose `movement2D` says `topDown` beside a `gravity2D` that is not zero.
- **Events.** `moveCharacter2D` and `moveCharacter3D` trigger `Events.jump`, `Events.land` with the fall height as strength, and `Events.step`. The feel table does the rest (section 2.14).
- **When a capsule has landed, in 2D.** `landed` is set on the tick that finds ground again, and only if three thresholds hold: the capsule was in the air for `landAirTicks` or more, it dropped by `landDrop` or more from its highest place, and `appearTicks` have gone by since it was added. They carry the names and the default values of `movement3D` today (*measured*, `packages/physics/src/movement/settings.ts:55-57` at `91d9ff39`), with `landDrop` in pixels. A small hop on a slope and the first ticks of a scene then give no `Events.land`.
- **Nothing that a step reads is outside the capsule.** The length of a step is the setting `stepDistance`. In `movement2D` it is in pixels, and left out it is 1.4 metres by `pixelsPerMetre`, which is 22.4 pixels at 16 pixels a metre. In `movement3D` it is in metres, and left out it is 1.4. Each tick adds the distance that the capsule walked on the ground to the counter `distanceSinceStep`. Then, as long as `distanceSinceStep >= stepDistance`, `Events.step` is triggered once and `stepDistance` is subtracted from `distanceSinceStep`. A step never sets the counter to 0, so the distance beyond a step is kept for the next one. A walk of three times `stepDistance` then gives three steps at any speed, and a tick that walks more than one `stepDistance` gives more than one step. In 2D the counter is a field of `FloatingCapsule2D`, as `appeared` is, so both are saved. A rollback into the middle of a walk then gives the same steps on the same ticks, and the saved value is equal, bit for bit. A controller keeps no counter in a variable of its own.
- **In 3D the counter is saved beside the capsule of a scene character, and nowhere else.** `FloatingCapsule3D` keeps its fields. So an entry of `characters` in the saved value of `physicsModule3D` is `{ capsule: FloatingCapsule3D; distanceSinceStep: number }`, by the name of the thing. That key is written only while the scene holds a thing with `characterController3D` (point 7 of rule S33). A scene with no scene character therefore saves the bytes of today, and every hash of A-01 for it is equal, bit for bit. `stepDistance` is an optional field of `movement3D` with no default in its schema, and `moveCharacter3D` alone reads it and takes 1.4 where it is left out. So a file of today parses to the value of today. A game that calls `moveFloatingCapsule3D` itself gets no `Events.step` and saves no counter.
- **Arithmetic.** Outside Rapier the 2D controller adds, multiplies, divides and takes square roots, and the spring of `core` does the same. What needs an angle uses the trigonometry of `core/numbers`.

**3D keeps its numbers.** `addFloatingCapsule3D`, `updateFloatingCapsule3D` and `moveFloatingCapsule3D` keep their arguments, their order of operations and their results. A-25l moves the jump timing into `core` only with every 3D movement hash of A-01 equal, bit for bit. If one hash moves, rule P1 holds: the 3D copy stays, and the unit writes down why. 3D gains what 2D has from the start: the scene component `characterController3D` beside `body3D`, and `moveCharacter3D`, which calls the two functions of today in the order of today. A 2D scene and a 3D scene then name a character in the same way. `FloatingCapsule3D` keeps its fields, with `floating` and its timers as they are today (*measured*, `packages/physics/src/movement/settings.ts` and `movement.ts`), and point 7 of rule S33 says where a scene character of 3D is saved. The 3D capsule keeps the names of its saved fields. Its controller hands the four values of `JumpTimers` to `jumpTiming` and writes the answer back under the names of today, so the saved bytes of a 3D game do not change.

**Names (A21).** Each of these has a 2D and a 3D form, so each keeps its suffix: `body2D` and `body3D`, `physicsModule2D` and `physicsModule3D`, `movement2D` and `movement3D`, `FloatingCapsule2D` and `FloatingCapsule3D`, `characterController2D` and `characterController3D`, `worldQuery2D` and `worldQuery3D`, `touches2D` and `touches3D`. `BodyType` is one type for both and has none.

### 3.9 2D in Automata Studio

Automata Studio must open a 2D game as fully as a 3D one. A tilemap alone is not enough for that. These kinds are the rest. Unit A-13a adds the smallest `scene2D` that the starter needs, A-25b adds `planes`, `hazeColour`, `camera` and `tilemaps` to it, A-25c adds `atmosphere` and `filters`, A-25j makes `clip2D`, and A-25g adds the rest.

```ts
export type Object2D = {
  id: string
  parent?: string
  position2D?: Vector2D
  /** Degrees. */
  rotation?: number
  scale?: number
  plane?: string
  visible?: boolean
  tags?: readonly string[]
  prefab?: string
  overrides?: Readonly<Record<string, Json>>
  /** `sprite2D` with the fields of `SpriteOptions2D`, `shape2D`, `label2D`, `clip2D`, `occluder2D`, `group2D`, `backBuffer2D`, `area2D`, `interact2D`, `effector2D`, `light3D` in a game with a look (section 3.6), `body2D` and `characterController2D` in a game with `physicsModule2D` (section 3.8), or a game's own. */
  components?: Readonly<Record<string, Json>>
}
export type Scene2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'scene2D'
  /** The colour that `haze` of a plane mixes in, as `#rrggbb`. Left out, haze does nothing. */
  hazeColour?: string
  /** An `atmosphere3D` id: the sun, the sky and the fog of a lit scene. It needs `module3D` with a look (section 3.6). */
  atmosphere?: string
  /** The screen filters of this scene, in their order, as `filters` of a `look3D` (section 5.7). */
  filters?: readonly { id: string; name: string; settings: Json; on: boolean }[]
  camera?: string
  tilemaps?: readonly string[]
  /** From back to front. Section 3.5. */
  planes?: readonly Plane2D[]
  prefabs?: Readonly<Record<string, { objects: readonly Object2D[] }>>
  objects: readonly Object2D[]
}
export declare const scene2D: ContentKind<Scene2D>
/** Where a thing stands in the file. An unknown name is an error that lists the closest ones. */
export declare function placeOf2D(scene: DeepReadonly<Scene2D>, name: string): Vector2D
/** Changes a thing of the scene in this run only. It is saved state. */
export declare function changeObject2D(simulation: Simulation, name: string, change: Partial<Object2D>): void

/** A picture that changes over time, with names for its important moments. The kind and its two functions live in `core` since A-25j, and `2d` exports them too, so a sprite in a 3D scene plays the same file. */
export type Clip2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'clip2D'
  frames: readonly { id: string; picture: string; ticks: number }[]
  loop: boolean
  /** Fires on the tick its frame begins. Section 12.4 has the rule. */
  markers: readonly { id: string; frame: string; name: string; data?: Json }[]
  /** Values that the clip moves beside its pictures. Section 12.4. */
  propertyTracks?: readonly PropertyTrack[]
}
export declare const clip2D: ContentKind<Clip2D>
export declare function playClip2D(simulation: Simulation, entity: Entity, clip: string): void
/** The picture of the frame that the clip of this entity shows now. Undefined when it plays none. */
export declare function clipPicture2D(simulation: SimulationView, entity: Entity): string | undefined
```

| Studio needs | 3D has | 2D gets |
| --- | --- | --- |
| Place things and see them move | `scene3D`, `changeObject3D` | `scene2D`, `changeObject2D` |
| Prefabs and overrides | `prefab3D` | The same rules. A prefab in a `scene2D` file. |
| Frame markers for hitboxes and footsteps | `clip3D`, `clipMarker3D` | `clip2D`, `clipMarker2D` |
| Cameras in a sequence | `cameras3D`, `useCamera3D` | `cameras2D`, `useCamera2D` (section 3.5) |
| Prompts, triggers and forces | `interact3D`, `area3D`, `effector3D` | `interact2D`, `area2D`, `effector2D`, with the same fields and `Vector2D` |
| Bodies and a character | `body3D`, `characterController3D` | `body2D`, `characterController2D`, in a game with `physicsModule2D` (section 3.8). A scene that holds one of them in a game without that module is a problem that `automata check` names. |
| Handles, grids and selection | `editorModule3D()` | `editorModule2D()` |
| Painting | Sector plans | Tilemap cells, as `setCells` edits |
| Painting by terrain | Blueprint kits | `terrains` and `paintTerrain2D` (section 3.5) |
| Lines that things follow | `path3D` (section 6.2) | `path2D`, with the same curve |
| One picture of several things, and what lies behind a thing | Render textures and filters | `group2D` and `backBuffer2D`. A thing with `group2D` draws its children as one picture. |
| Shadows from a drawn shape | Meshes | `occluder2D` (section 3.6) |
| A picture that stands in the world | `sprite3D` (section 5.6) | `sprite2D`. Both hold the one `QuadOptions` (section 3.6). |
| Lights and air | `light3D`, `atmosphere3D` | The same two, in a game with a look (section 3.6) |

- The two samples in section 2.5 read their places from the scene file. An edit in Studio is a content edit, so `contentReloaded` runs `placeThingsAgain` and the live object moves. An edit in another file moves nothing.
- `editorModule2D()` adds the same overlay as in 3D (section 5.8), and A-29 adds `drawGizmoLine2D`, `drawGizmoBox2D` and `drawGizmoText2D` to it. A build without it contains none of its code.
- `pause`, replays, saves, scenes, tweens, observers, content editing, `Remote`, `HostPort`, the feel table and `Picking` come from `core` and `shell`. The `grade`, `crt` and `lcd` filters of section 5.7 work on a 2D picture too, because `ScreenFilter` has no dimension.

### 3.10 Acceptance

- With no look and no sprite that says `lit`, the 2D golden pictures and the eight `packages/2d` browser specs pass with no changed picture, and the bundle holds no shader of a look and no light function. "No changed picture" is measured against the record of A-22, the unit that moved the stage onto `three` under rule P3.
- A test compiles the first two samples of section 2.5. They share one shape and differ only in the module, the numbers and what draws.
- Importing a 2D game in Node loads no file of `three`. `waterShader2D` builds TSL nodes, so `@automataframework/2d/shaders` exports it and the root `@automataframework/2d` does not. A test imports the root in Node, reads its `.d.ts` and finds no import and no type of `three` in either. A search of the repository finds no `pixi.js` after A-22.
- One small lit scene gives equal pictures on WebGPU and WebGL2 within the tolerance the 3D tests use.
- **A real phone holds the budget.** The lit scene of A-25c has three planes, one sun with a shadow, eight point lights and the retro light at `medium`. On the phone that the owner names, 600 frames in a row keep the middle frame at or under 16.7 milliseconds and the slowest one in twenty at or under 20. The scene pass and the shadow maps together take at most 5 milliseconds of the graphics processor where the device can measure it. The owner makes this measurement, when a phone is at hand. The report names the phone, its system and browser versions, and the screen resolution. Until then the desktop measurement of section 3.11 stands in, with its label. An emulated phone never counts as a phone.
- A recorded platformer run on the 2D character controller replays to one hash in Node, Chromium and WebKit, and so does a recorded top-down run. The late jump, early press, short hop, corner slide, platform ride, drop through a one-way floor and wall jump each have a test that names the tick. A rollback into each of them gives an equal hash.
- **Opt-in physics (A23).** The 2D starter imports no physics. It holds no file of Rapier and has the size that it had before A-25d. A bundle of the entry `@automataframework/physics/2d` alone holds no module of `three`, of `@automataframework/3d` or of the 3D build of Rapier. A drawn 2D game already holds `three` (A14), so the whole game has a test of its own: the 2D starter with the entry added holds no module of `@automataframework/3d` and of the 3D build of Rapier, and its list of `three` modules is the list of the starter without the entry. Importing `@automataframework/physics/kinds` in Node loads no WebAssembly.
- Moving the camera for 600 frames at a slow speed shows no shimmer in the flicker measurement that `REVIEW.md` names.
- Editing the coin's place in the 2D starter's scene file moves the live coin, and the recorded play with that edit replays to an equal hash.
- A scene with no `terrains`, no `path2D`, no `group2D`, no `backBuffer2D` and no `occluder2D` gives the pictures and hashes it gave before those units. Each of the five has one test of its own (units A-25h and A-25i).
- **One sprite and one light (A17).** A sprite that is drawn with the six fields of today gives the bytes of A-22 after A-25j, for every picture of that record. `packages/2d` imports no file of `packages/3d`. `QuadOptions`, `Shading` and `Billboard` are plain data in `core`, and no `.d.ts` at the root of a package imports `three/webgpu`. Through Gate A the search of `packages` and `tools` excludes 2D-specific names for atmosphere, lamp, light nodes, light passes, light presets and frame view (section 3.6). After Gate A, [A26](#a26-radial-lights-and-grounded-sprite-shadows) permits only the [declared radial light names](2026-12-26-2d-radial-and-grounded-shadows-design.md#public-api-and-content-schema) as exceptions. [The name search](../../../tests/radial-light-names.test.ts) rejects every other withdrawn name.
- The package stays small. `packages/2d` holds at most eight modules and stays under 3,500 source lines, shaders not counted. After Gate A these limits apply to the modules reachable from the root. [A26](#a26-radial-lights-and-grounded-sprite-shadows) sets separate limits for the opt-in entry.

<a name="311-the-renderer-spike-pixi3d-before-any-code-a-01b"></a>

### 3.11 The two renderer spikes: `@pixi/3d` (A-01b), then `three`

Two spikes decided what draws a frame. Both ran before any renderer code. Both were thrown away, and only their reports, pictures and numbers are kept. This section is the record, and A14 is the decision.

**The first spike, A-01b, tested `@pixi/3d` 0.2.1.** The package comes from the PixiJS authors and has the MIT licence. It adds a 3D view beside 2D sprites in one PixiJS app. If it could hold the 3D scene, one library would draw both. It could not. The report is `docs/superpowers/audits/a-01b/README.md`.

| Question of A-01b | Answer on Windows |
| --- | --- |
| 1. Sprites in front of and behind a 3D view, with both cameras | No |
| 2. A Gaussian splat figure in a custom `DrawPipe` | No |
| 3. A depth pass in its `RenderGraph` | No |
| 4. A pass of the framework's own between two PixiJS draws | Yes |
| 5. A lit 2D plane as a PixiJS filter | Yes |
| 6 and 7. The frame budget, as filters and in a shared graph | No, provisional. The desktop's idle frame was already over the limit. |

Questions 1 to 3 failed for one reason. On a WebGPU device without the feature `indirect-first-instance`, one opaque mesh threw before anything was drawn. Some phones lack that feature, and so may the software renderer of CI. So drafts R1 to R13 of this spec planned the other way: a GPU layer of the framework's own for 3D, named `RenderCore`, and PixiJS for sprites.

**The owner then asked a wider question (2026-12-23): can one library draw 2D and 3D, so that the framework keeps no GPU layer at all?** A second spike tested `three` 0.188.0 by the method of A-01b, at base `1056864e`. The report is `docs/superpowers/audits/three-renderer-spike/README.md`.

| # | Question | Answer on Windows | What was measured |
| --- | --- | --- | --- |
| 1 | Does it run on every backend? | Yes | 56 of 56 runs of `WebGPURenderer` finished: an AMD chip and SwiftShader, each on WebGPU and on WebGL2, and Playwright WebKit. Taking `indirect-first-instance` away changed no result. `three` draws indirectly only when a geometry asks for it. |
| 2 | 2D and 3D in one scene | Yes | 58 atlas sprites in one instanced draw matched a CPU copy in all 230,400 bytes. Strips behind, in front of and through a turned box had zero failures against a CPU ray for each pixel, with both cameras. The things were drawn nearest first, so only the depth buffer could have put them in order. |
| 3 | The Gaussian figure | Yes | The robot fixture became 287 instanced ellipses, with the projection of the splat shader written once in TSL. Zero owner and colour failures in three poses. Each depth miss is an edge between two ellipses of one owner. |
| 4 | Looks, 2D light and filters | Yes | The lit plane of A-01b ran as one node and matched plain TypeScript in all 65,536 bytes on eight setups. A Vintage room and a Modern room were within one colour level of a TypeScript reference. A filter was a function from picture to picture. |
| 5 | Owner ids and depth | Yes, with packed ids | All 57,600 ids matched on eight setups, and depth was within one step of 24 bits. An integer target fails on WebGL2. |
| 6 | Disposal, Node and size | Yes, with one release step | Nothing was left after 40 restarts. `dispose()` leaves a WebGL2 context open. A game file that loads `three/webgpu` inside `openRenderer` loads no file of `three` in Node. |
| 7 | Frame time | No difference found on the desktop. The phone is open. | Every median was within 0.3 ms of an idle page. The desktop was busy, and no phone was measured. |

**The decision.** The report offered three rows: no blocker, a blocker in `WebGPURenderer` only, and a blocker in both. WebKit and SwiftShader showed no blocker, so the first row holds: **`WebGPURenderer` with TSL draws 2D and 3D, and WebGL2 is its own fallback.** Playwright WebKit on Windows has no WebGPU. The renderer said so in one line, went on in WebGL2, and its five pictures equalled those of AMD WebGL2 byte for byte.

The classic `WebGLRenderer` also passed its 12 runs and is 95 KB smaller. It is not used. It speaks GLSL only, so every shader would be written twice again. It clears all targets with one colour. It left 4 textures and 3 framebuffers behind at each restart. Shipping it beside the other one would add 93 KB.

**What the download costs.** Sizes are minified and then gzipped.

| Bundle | Bytes |
| --- | ---: |
| `three/webgpu` and TSL, named imports | 232,749 |
| `three/webgpu` and TSL, the whole module | 310,864 |
| `pixi.js` 8.23.0, the whole module, which a 2D game loads today | 277,813 |
| `packages/3d` with Vintage and Modern today, with no library under it | 108,148 |

- **A 2D game gets about 45 KB smaller, if it imports by name.** So no file imports the whole of `three`. A lint rule allows only named imports from `three/webgpu` and `three/tsl`, and no import of the bare `three` entry, which holds the classic renderer.
- **A 3D game grows by at least 124 KB.** `packages/3d` carries no library today. The framework's own GPU layer, 977 lines, leaves in return. This is the known price of A14. A bundle test records the size of one 2D game and one 3D game at A-22 and at A-24d, and a later unit may not add more than 5% without saying why.

**What the spike found, and where each finding is held.**

| Finding | Rule | Held in |
| --- | --- | --- |
| `PostProcessing` became `RenderPipeline` in r183. The old name warns and will go. | The graph is built on `RenderPipeline`, with the framework's own scene pass node over `pass`. | Section 5.4, A-23 |
| `.toUint()` on a `vec2` gives one number, so `.y` reads `x`. Neither backend reports it. This broke the first dither. | Write `uvec2(value)`. A lint rule forbids `.toUint()` in a TSL module. | Section 5.5, A-21 |
| A target is read back bottom row first on WebGL2 and top row first on WebGPU. | `RenderOwner.read` flips once. No caller flips. | Section 5.3, A-21 |
| `three` converts colour by default. The spike marked its atlas as sRGB and kept every opaque byte. | The render owner turns the conversion off, because a blend in linear light is not the blend of today (found by the audit of this amendment, below). | Sections 3.2 and 5.3, A-21 and A-22 |
| `trackTimestamp` went in r188, and `GPUTimer` took its place. Names change between releases. | `three` is pinned at one exact version. GPU time is read through `GPUTimer`. | Sections 5.4 and 8.6 |
| An integer colour target fails on WebGL2. The first frame is right, and the next clear raises `INVALID_OPERATION`. | An owner id is packed into two 8-bit channels. | Section 5.3, A-21 |
| `dispose()` leaves a WebGL2 context open when the caller gave the canvas, and a browser allows 16. | `RenderOwner.destroy` awaits `dispose()` and then calls `WEBGL_lose_context`. It is the last use of that canvas. `shutdown` keeps the renderer for the next game. | Section 5.3, A-21 |

**What the audit of this amendment found.** A second reviewer installed `three` 0.188.0, `pixi.js` 8.23.0, `fflate` 0.8.4 and `three-mesh-bvh` 0.10.1 and ran them in Chromium on SwiftShader, before any unit started. Each finding is a rule of this spec now.

| Finding | Rule | Held in |
| --- | --- | --- |
| With sRGB at the output and on the atlas, the library draws into a linear target, and half-clear white over black reads 188. PixiJS gives 127. | 2D blends in display values. The render owner converts no colour. | Sections 3.2 and 5.3, A-21 and A-22 |
| A canvas whose context was lost cannot be opened again: the second and the third open threw. With `dispose()` alone the same canvas opened three times. | `shutdown` is for a canvas that is used again. `destroy` is final for its canvas. | Section 5.3, A-21 |
| The WebGL2 backend asks for twelve extensions when it starts, `KHR_parallel_shader_compile` among them. Seven test harnesses of this repository throw on any such call. | The owner answers the `K16` question in A-21. The harnesses compare with a recorded list. | Sections 5.3 and 5.5, A-21 |
| `compileAsync` resolved for a broken shader on both backends, and the error went to the console alone. | The render owner catches the library's two error signals and turns each failure into an error that is thrown by `build`, and set as `error` for a draw. | Section 5.5, A-21 |
| `PassNode` takes its size from the canvas in every frame and rounds down, and it owns its target. A 360-line grid came out as 359 lines for 108 of the short sides from 300 to 3,000. | A scene pass draws into a target of the framework, at a size in whole pixels that the framework worked out. | Section 5.4, A-23 |
| Without `OES_draw_buffers_indexed` the library blends every target of a pass with the blending of the material. | A draw that blends writes nothing to `owner`, because it is drawn in a pass without that output. | Section 5.3, A-21 and A-23 |
| `tone` mixes the grade controls before and after the tone curve, inside three passes. | `gradeFilter` is that one function, and the three passes call it where they are. No pass is split before Gate A. | Section 5.7, A-25 |
| `zipSync` writes local time. A fixed UTC `mtime` gave other bytes in another time zone, and 1 January 1980 in UTC threw west of Greenwich. | `packZip` makes its `mtime` from local date parts and is tested in two time zones. | Section 11.5, A-31b |
| `MeshBVH` sorts the index of the geometry it is given: 3,046 of 3,072 entries moved. | Every tree is built with `indirect: true`. | Section 6.4, A-29 |

**What the spike did not prove, and the unit that proves it first.** Everything ran on one Windows computer, and no approved picture was compared.

| Not proven | Proved first in |
| --- | --- |
| Linux with SwiftShader, which is the reference of rule 3 in section 10.1. Also macOS, and Safari with WebGPU. | A-21, before one shader is ported. It runs the image checks of the spike again on the two reference setups. A blocker in `WebGPURenderer` alone stops the unit and goes to the owner, because the classic renderer would bring a second shader language back. |
| Any approved picture | A-22 for 2D and A-24d for 3D, by rule P3 |
| Words in a long session, and many labels | A-22 |
| `compileAsync` | A-21a |
| Skinned figures and cloth | A-22a |
| Compute, and particles on the GPU | A-23 for `compute` on a node. Particles on the GPU are work for M4B.7. |
| Stencil on both backends | A-24c |
| A group drawn into a target, and a copy of the back buffer | A-25i |
| A phone | A-25c and Gate 2, signed off at `[!]` Gate A |

**The owner holds the phone.** A run without the owner has no phone, and nothing waits for one. This holds for A-25c and Gate 2:

1. The unit gives the owner one page to open and one button to press. The page draws its 600 frames and shows the numbers as text to copy. The spike's `benchmark.html` is the first such page, and its report says how to build it.
2. Until the owner has done it, the unit measures the same page in Chromium on a desktop computer, at the size of a phone. The report puts the words `Real-device performance not measured` above those numbers, and never calls them a phone.
3. A desktop computer is faster, so its no is a no, and its yes is only a guess.
4. The phone's numbers are signed off at `[!]` Gate A at the latest. If the phone says no where the desktop said yes, A-25c lowers what a lit 2D scene asks of its look at `medium`, to a smaller shadow map and fewer lights, shows that picture next to the full one, and is mended before M4.

**Nothing waits for a spike any more.** The public types `RenderNode3D` and `ScreenFilter` keep their names. A third one, the light node of 2D, was withdrawn by A17 before it was code (section 3.6). `RenderCore` and its `wrapTexture` were plans and never code. `RenderOwner` takes the place of the first, and the second has no use, because no second library owns a texture (section 5.3).

---

## 4. Universal editable content, `AtomicOp`, `AssetServer` and `SyncPort`

### 4.1 Rules for every content kind

1. A kind has one versioned Zod schema. The schema describes structure. Error wording and cross-file checks sit beside it and never hide it.
2. Every editable field has a label. Every measured number has a unit.
3. Every item in a list that a person can select has a stable `id`.
4. Every reference to another file is declared, so a rename can find it and a check can test it.
5. Every change of format has an upgrade step and a fixture of the old form.
6. Every edit, from any tool, is a list of `AtomicOp`s.

### 4.2 `kind()` and `field()`

```ts
import { z } from 'zod'

export type FieldControl =
  | 'number' | 'slider' | 'angle' | 'toggle' | 'text' | 'longText' | 'words' | 'choice'
  | 'colour' | 'vector2D' | 'vector3D' | 'rotation3D' | 'curve' | 'reference' | 'asset'
  | 'list' | 'path2D' | 'path3D' | 'polygon2D' | 'conditions' | 'actions' | 'hidden'
export type FieldUnit =
  | 'metre' | 'centimetre' | 'millimetre' | 'pixel' | 'tile' | 'degree' | 'second' | 'millisecond' | 'tick' | 'frame' | 'hour'
  | 'percent' | 'share' | 'count' | 'lumen' | 'lux' | 'kelvin' | 'decibel' | 'hertz'
  | 'kilogram' | 'newton' | 'megabyte'
  | 'metrePerSecond' | 'metrePerSecondSquared' | 'pixelPerSecond' | 'pixelPerSecondSquared' | 'degreePerSecond'
  | 'perSecond'
export type FieldMeta = {
  label: string
  help?: string
  unit?: FieldUnit
  /** Why a number has no unit, such as 'A seed'. A number needs this or `unit`. */
  unitless?: string
  step?: number
  /** Narrower limits for the control. The schema's own checks stay the real limits. */
  min?: number
  max?: number
  group?: string
  control?: FieldControl
  /** The kind or asset kind this string names. The reference graph is built from this. */
  reference?: string
  /** Buttons that an inspector shows beside this field. */
  actions?: readonly FieldAction[]
}
/**
 * A button in an inspector. It is data: it names a tool command, or it lists values to set. It never holds code.
 * Exactly one of `tool` and `set` is given.
 */
export type FieldAction = {
  id: string
  label: string
  help?: string
  /** The name of a `ToolCommand` (section 7.3), such as `validate_template`. It gets the file's key and the field's path. */
  tool?: string
  /** More input for that command. */
  params?: Readonly<Record<string, Json>>
  /** Values to write. Each `path` starts at the object that holds the field. A `set` with no `to` removes the value. */
  set?: readonly { path: ContentPath; to?: Json }[]
}
/** The same as `schema.meta({ 'x-automata': meta })`, with types. */
export declare function field<Schema extends z.ZodType>(schema: Schema, meta: FieldMeta): Schema

export type Result<Value> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly problems: readonly ContentProblem[] }
export type Reference = { kind: string; id: string; path: ContentPath }
export type ContentKind<Value = unknown> = {
  readonly name: string
  readonly format: number
  /** Where a file of this kind lives. `{id}` is the file's id. */
  readonly path: string
  readonly schema: z.ZodType<Value>
  /** upgrades[n] turns format n + 1 into format n + 2. Its length is always format - 1. */
  readonly upgrades?: readonly ((file: Record<string, Json>) => Record<string, Json>)[]
  /** Only for a reference that a single field cannot say, such as the picture `<id>-normal`. */
  moreReferences?(value: Value): readonly Reference[]
  /** Checks that need more than the schema: cycles, reachability, budgets. */
  check?(value: Value, project: ProjectView): readonly ContentProblem[]
  /** Turns a Zod issue into the plain message and fix the check command prints. */
  explain?(issue: z.core.$ZodIssue): { message: string; fix: string } | undefined
}
export declare function kind<Value>(definition: ContentKind<Value>): ContentKind<Value>
export type ProjectView = { file(path: string): Json | undefined; find(kind: string, id: string): string | undefined }
export type ContentProblem = { file: string; path: ContentPath; message: string; fix: string }
```

An example with real fields from `cameras3D`:

```ts example
import { z } from 'zod'
import { field } from '@automataframework/core'

export const orbitCamera3D = z.strictObject({
  pitch: field(z.number().min(-89).max(89).default(35), {
    label: 'Pitch', unit: 'degree', step: 1, group: 'Angle', control: 'angle',
  }),
  fieldOfView: field(z.number().min(10).max(120).default(40), {
    label: 'Field of view', unit: 'degree', step: 1, group: 'Lens', control: 'slider', min: 20, max: 90,
  }),
})
```

**S6. Zod is the only source, and the metadata has one key.** `field` stores everything under `x-automata`. It never writes loose keys such as `label` beside JSON Schema's own words. The same key then works in a TypeScript schema, in an exported JSON Schema and in a game's own file in `content/kinds/`.

*Measured* with Zod 4.6.6: `x-automata` survives `z.toJSONSchema` and then `z.fromJSONSchema`, also below `default` and inside nested objects. A regression test in A-14 holds this. One limit is real: a later `.optional()` or `.default()` makes a new schema without the metadata. The reader therefore walks through `optional`, `default`, `prefault`, `nullable` and `pipe` wrappers until it finds it, and a lint test fails when `field(...)` is followed by another method call.

**S7. Limits come from checks.** The inspector reads `minimum` and `maximum` from the schema. `min` and `max` in `field` may only narrow them. A test compares the two.

**S26. A button is data (A13).** An inspector often needs a button beside a field: "Fit the collider", "Measure the face again", "Reset to the preset". `actions` in `field` declares it under the same key `x-automata`, so it survives the JSON Schema round trip like a label. A button with `set` becomes ordinary ops through one pure function, so it is undone like any edit. A button with `tool` runs a command of the open command list on the author's machine, with the trust that the list already has. Nothing in a schema is ever run as code.

```ts
/** The ops of one press of a `set` button on the field at `path` in `file`. It fills in each old value. A `tool` button gives no ops. */
export declare function fieldActionOps(
  files: ContentFiles,
  file: string,
  path: ContentPath,
  action: FieldAction,
): Result<readonly AtomicOp[]>
```

A-14 adds the key and its coverage rule: a button needs a label and exactly one of `tool` and `set`. A-32b adds `fieldActionOps`, the command `automata press <key> <path> <action>` for the CLI and MCP, and the check that a `tool` names a command that exists. So a person, an agent and Automata Studio press the same button.

**One name for a file.** Every content file has a **key**. It is the path from the content root, written with `/`. The same key is used in `ContentFiles`, in every `AtomicOp`, in problems, conflicts, references and exports, and in every `SyncPort`. A key never says where the project lies on a disk.

| Key | Kind | On disk, from the project folder |
| --- | --- | --- |
| `automata.json` | `manifest` | `public/automata.json` |
| `config/export.json` | `export` | `public/config/export.json` |
| `config/...`, `content/...`, `screens/...`, `figures/...` | As the manifest says | `public/` and then the key |
| `content/assets/{id}.meta.json` | `assetSettings` | `public/` and then the key |
| `messages/{language}.json`, `messages/{area}/{language}.json` | `messages` | The key itself, beside `public/` |
| `messages/notes.json`, `messages/{area}/notes.json` | `messageNotes` | The key itself, beside `public/` |
| `extensions/{id}/extension.json` | `extension` | The key itself, beside `public/` |
| `tests/states/{id}.json` | `testState` | The key itself, beside `public/` |

So there is one rule for a folder: `messages/`, `extensions/` and `tests/states/` lie beside `public/`, and everything else lies inside it. Only the folder adapter of section 4.8 knows this rule.

**A name that survives a move: `uid` (A13).** A key says where a file lies, and an id says what its author calls it. Both change. A file that is moved in a file manager, renamed in Git or copied by hand leaves its manifest row behind, and until now a tool could only say that something is missing. So every content file also holds a name that never changes.

```ts
/** `uid://` and 13 letters and digits. It names one file for as long as the file lives. */
export type ResourceUID = string & { readonly brand: 'resourceUid' }
/** The uid that a file gets when it is first given one. Pure: one kind and one id give one uid on every machine. */
export declare function firstUid(kind: string, id: string): ResourceUID
/** A free uid for a new file or a copy. It is `firstUid` when that is free, and the next one of a fixed series when it is taken. Pure. */
export declare function newUid(taken: ReadonlySet<ResourceUID>, kind: string, id: string): ResourceUID
```

1. **Where it stands.** It is the line `uid` between `id` and `kind` of every content file, and of every asset settings file (section 12.2). `firstUid` is the 64-bit FNV-1a hash that `hashState` uses, of the kind, a `/` and the id, written in base 32. A value that is written in TypeScript and never saved has none and needs none, so the field is optional in the schema. In a file it is required: `checkProject` reports a file without one, and `automata check --write` gives it one.
2. **The manifest remembers it.** Each row of `content` and of `assets` in `automata.json` holds the `uid` beside the `path`. That pair is what a tool compares after a move (section 4.11).
3. **It never changes and nobody edits it.** Its control is `hidden`. `renameOps` does not touch it. A file whose `uid` differs from its row's is reported as `uid-changed`, and `--write` puts the row's value back.
4. **A reference stays an id.** A field with `reference` holds the id of its target, as before. A `uid` is never a second way to write a reference in a file, because a value has one form (section 4.5). The `uid` is what finds the target again when the id or the key changed outside a tool.
5. **`messages` files are the one exception.** They are Paraglide's input and have no `format`, `id` or `kind` line (section 4.3). Their key is their name, and a moved one is found by its language and area. The notes file beside them is an ordinary content file with an envelope and a `uid` (section 4.3).
6. **A bake does not see it.** No baker reads `uid`, and no baked file holds it. Adding the line changes the hash of a source file, which is a stamp, and never a digest (section 1.3).

A-14a writes the line in the same upgrade that gives ids to records, so every file is rewritten once and not twice. Two machines that upgrade one project get equal bytes. A kind that a later unit adds is born with the line.

```ts
/** Returns the key, or a problem that says what is wrong with it. */
export declare function contentKey(text: string): Result<string>
```

`contentKey` refuses `..`, `.`, an empty part, a `/` at the front, a backslash and a key that starts with `public/`. `applyOp` calls it for every `file` and `to`, so no edit can reach a file outside the project. `applyOp` also refuses a new key that differs from an existing one only in capitals, with `file-exists`, because some systems treat the two as one file. A file that a bake wrote, such as `models/tree/manifest.json`, is an asset and not content. It has no key.

**Which key a check accepts.** For a file that a manifest row lists, the row's `path` is its key. The `path` of its kind says only where a tool puts a new file, and most kinds use `content/{id}.json`. So a listed file may lie elsewhere, as `figures/automata-boy.json` does in the 3D starter today, and `automata check` compares its key with its row and with nothing else. After a file was moved or given another file name outside a tool, `repairOps` writes the new key into the row's `path` (section 4.11). The id and the `uid` stay, and no reference changes, because a reference is an id. The mended project passes `automata check` with no problem left, and a test in A-16 holds that. A kind that no row lists is found by its place alone: `manifest`, `export`, `assetSettings`, `messages`, `messageNotes`, `extension` and `testState`, which are the fixed rows of the table above. For these the key must fit the kind's `path`, and a file that names one of these kinds and lies elsewhere is a problem that names the place it must have.

**Current gaps this closes (measured).**

| Gap | Where | Fix |
| --- | --- | --- |
| Structure hidden by `z.unknown().transform` | `scene3D`, `effects3D`, `cameras3D`, `figure3D`, `piece` in `worlds`, `camera-steps-3d` in `extensions` | Expose the inner `strictObject`. Move wording to `explain`. |
| Structure hidden by a transform | `withTypes` in `shell` | Normalize in an upgrade or after parsing |
| A value changed while it is read | `layers` in `physics3D` adds `world` in front of the list. `colours: 'automata'` in `appearance3D` becomes `resurrect64`. `speed` in `cameras3D` is written in radians per second and becomes degrees. | One format upgrade each. The file then holds what the game uses: the real layer list, the real palette name, and degrees per second. The numbers the game gets are equal, bit for bit. |
| Almost no metadata | One `.meta()` call and about 13 `.describe()` calls in the repository | `field` on every leaf, held by a coverage test |
| Custom kinds reject annotations | The keyword list in `core/content/kinds.ts` for `content/kinds/` | Allow `x-automata`, with exactly the `FieldMeta` keys, and `default` |
| Kind names written into the reader | `['dialogue', 'sequence', 'found', 'tips', 'difficulty']` in the same file | Deleted. The plan knows every registered kind. |
| No envelope | Blueprint kits `{id, snaps, parameters, body}` | New kind `blueprint3D`, format 1 |

**Formats, ids and references (row `9-data`).** The waiting roadmap row asks for three things. This section and section 4.11 deliver them, with no second version field.

1. **A format number means something.** Today the reader accepts any number. Now an older file is read forward in memory through `upgrades`, one step at a time, and `automata check --write` saves the new form. A newer file is refused: `content/yard.json has format 3. This version reads format 2. Update the Framework to open it.`
2. **Records inside a file have ids** (A-14a, below).
3. **A reference is checked across files,** between records and to assets. `automata check` and the running game call one function, so both name the same file, field and missing target (A-16).

**Coverage test.** `tests/content-annotations.test.ts` walks every registered kind. It fails on a leaf without a label, a number with neither `unit` nor `unitless`, an object list without ids, a transform that changes a value, and a `z.unknown()` outside `params`. From A-14 it also fails on a button in `actions` with no label, or with both or neither of `tool` and `set`. From A-14a it fails on a kind with an envelope and no `uid`.

### 4.3 Every content kind

`Today` names the existing kind. `New` is added by this spec. The last column says what changes.

| Content | Kind | Today | Change |
| --- | --- | --- | --- |
| What the game is and which files it has | `manifest` | `automata.json`, format 1, read by its own schema | Format 2 in A-14a. It becomes a kind like any other, so a tool edits it with ops. Its rows gain `uid`, and it gains `overrides` by tag and `direction`. See below. |
| Words in each language | `messages` | JSON files in `messages/`, with no schema of ours | New kind in A-14a. See below. |
| What a translator must know about a text | `messageNotes` | None | New kind in A-14c: `context` and `plurals` for the texts of one area. See below. |
| 3D scenes, entities, transforms | `scene3D` | Yes, opaque | Structural schema. Objects already have ids. |
| 2D scenes, clips and cameras | `scene2D`, `clip2D`, `cameras2D` | None | New kinds, section 3.9. `clip2D` is made in `core` (A-25j), so a sprite in a 3D scene plays it too. |
| 2D tilemaps and movement | `tilemap2D`, `movement2D` | None | New kinds, sections 3.5 and 3.8. A tilemap may hold `terrains`. The light of a 2D scene has no kind of its own: it is `atmosphere3D` and the component `light3D` (A17, section 3.6). |
| Lines that things follow: camera rails, platforms, patrols, cables | `path2D`, `path3D` | None | New kinds, sections 3.5 and 6.2. A camera rail is a `path3D`. |
| Prefabs in their own file | `prefab3D` | Only inside a scene | New kind, section 12.3 |
| Levels, 2D places | `places` | Yes | Annotations |
| Sectors, rooms, floor plans, openings | `sectors3D` | Yes, in `build-3d` | Annotations. The schema moves to `3d/scene` (section 8.2). Polygon and opening ids kept. |
| Anatomy (skirting, panels, trims in rooms) | inside `sectors3D` | Yes | Annotations |
| Blueprints and room kits | `blueprint3D` | JSON without an envelope | New kind, 21 kits converted |
| Built environments, portals | `environment3D` | Yes, opaque `piece` | Structural schema |
| Materials and textures | `material3D` | TypeScript tables, and `materials` in `effects3D` | New kind. The 22 surface materials become 22 files, and the 10 modern materials go into the `physical` block of the files with their names (section 5.6). The `material3D` component keeps its name and names one. |
| A studio's own shader | `shader` | None | New kind: the name of a TSL module, and typed fields. Section 5.5. |
| Lights | `light3D` component in `scene3D` | `lamps` in `effects3D`, the `lamp3D` component, and TypeScript | Unified light, section 5.6 |
| Looks, grades, CRT and other filters | `look3D` | TypeScript presets | New kind, one flat file (section 5.2). The two presets and the 6 grade presets become files. |
| The programs to compile before the first frame | `pipelines` | None | New kind, `config/pipelines.json`, section 5.5 |
| Moods, sky, fog, rain, wind | `atmosphere3D` | TypeScript presets | New kind. The 5 moods become files, one set for each of the two presets, and the outdoor day a sixth for `modern` (section 5.6). |
| Characters: body, face, skin | `appearance3D` | Yes, format 2 | Annotations |
| Base figures that a character starts from | `baseFigureTemplate3D` | Two names written into code | New kind, section 12.8 |
| Outfits and garments | `outfit3D`, referenced by `appearance3D` | Inside `appearance3D` | New kind. An inline outfit stays legal. |
| Hair | `hair3D`, referenced the same way | Inside `appearance3D` | New kind, ids on pieces |
| Dyes and palettes | `palette` | Named palettes in code | New kind |
| Figures, skeletons, springs, sockets | `figure3D` | Yes, opaque | Structural schema, `sockets` added |
| Poses | `pose3D` | TypeScript | New kind |
| Clips, events in clips | `clip3D` | GLB data and TypeScript | New kind for metadata. Curves stay in GLB. It may hold `propertyTracks`. |
| Props | `prop3D` | Baked asset plus scene object | New kind: model, material slots, collider, sockets |
| Camera rigs | `cameras3D` | Yes, opaque | Structural schema, five modes and five starting presets, section 6.2 |
| Cutscenes and setpieces | `sequence` | Yes | Ids on steps, then the step forms of section 12.1 |
| Dialogue and story | `dialogue`, `found` | Yes | Ids on lines and choices |
| Rules and triggers | `rules`, `area3D` components | Yes | Ids on conditions and actions |
| Goals, paths, brains, items, skills, trade, stats, maps, tips, difficulty | `goals`, `paths`, `brain`, `items`, `skills`, `shop`, `recipes`, `stats`, `map`, `tips`, `difficulty` | Yes | Annotations |
| Animation states and blends | `animation3D`, `animation2D` | None | New kinds, section 12.4. `animation3D` may hold `modifiers` and `blendSpaces`. |
| Gameplay tags on objects | components in `scene3D`, `sectors3D`, `environment3D`, `scene2D` | Partly | One documented set, section 12.4 |
| Game Director: phases and pacing | `director` | Parts in `rules` and code | New kind, section 12.1 |
| World state: named qualities | `worldState` | Bare numbers in `RuleMemory` | New kind, section 12.1 |
| Missions | `mission` | Goals and rules with no shared file | New kind, section 12.1 |
| Character schedules | `schedule` | `schedule` rows inside `brain` | New kind, section 12.1. Rows in a `brain` file stay legal. |
| Game feel | `feel` | Calls in code | New kind, section 2.14 |
| Adaptive music | `music` | Code calls | New kind, section 12.1, with tempo, transitions and stingers |
| Where sound flows before it reaches the player | `audioBusLayout` | Four bus names in code | New kind, `config/audio.json`, section 12.1 |
| Physics layers and bodies, movement feel | `physics3D`, `movement3D` | Yes | Annotations |
| The same two for 2D (A23) | `physics2D`, `movement2D` | No | New kinds, section 3.8. Their schemas are in `@automataframework/physics/kinds`. |
| Effects | `effects3D` | Yes, opaque | Structural schema. Its `particles` move to `emitter`. |
| Particle emitters, 2D and 3D | `emitter` | `particles` in `effects3D`. They are seeded, and nothing draws them yet. | New kind and a runtime, section 12.7 |
| Audio | `sound` | Manifest path plus options in code | New kind: a file, a small voice (section 2.14) or a `source` made of other sounds (section 12.1), gain, pitch spread, distance, bus, loop points |
| Controls | `controls` | Yes | Annotations |
| Screens, HUD, flow, theme, page, credits, online, character select | `screen`, `hud`, `flow`, `theme`, `page`, `credits`, `online`, `select` | Yes | Annotations, transform removed |
| Episodes | `episodes` | Yes | Annotations |
| Author settings for an imported asset | `assetSettings` | Command flags in `manifest.json` | New kind, section 12.2 |
| Export targets and their settings | `export` | None | New kind, section 11.2 |
| What an extension offers and needs | `extension` | None | New kind, section 7.3 |
| Named test states | `testState` | None | New kind, never exported, section 12.5 |
| Game-defined kinds | any `content/kinds/*.json`, or `kinds` in `defineGame` | Yes | Annotations, stable ids, references |

**The manifest, format 2.** Five things change. All five come in A-14a, so the file changes its format once.

- `kinds` is a map from a kind's name to its schema file: `{ "wave": "content/kinds/wave.json" }`. In format 1 it is a list of `{ kind, path }`, and those items have no id. A name can only be there once, so the map needs none.
- `extensionTargets` is new. It says what to do with an extension for one export target. This is its only home. The export settings do not repeat it (section 11.2).
- Each row of `content` and of `assets` gains `uid`, the stable name of the file that it lists (section 4.2).
- `overrides` is new. It replaces settings of the manifest while a tag holds, such as a smaller picture for `mobile` or another start for `debug`.
- `direction` is new. It says which languages are written from right to left.

```ts
/** The part of the kind `manifest` that is new in format 2. All other fields stay as they are. */
export type ManifestAdditions = {
  format: 2
  /** A kind's name, and the JSON Schema file of that kind. */
  kinds?: Readonly<Record<string, string>>
  /** Target id, then extension id. A target with no entry follows the extension's own file. */
  extensionTargets?: Readonly<Record<string, Readonly<Record<string, 'strip' | 'refuse'>>>>
  /** A tag, and the settings that replace the manifest's own while that tag holds. */
  overrides?: Readonly<Record<string, ManifestOverride>>
  /** A language, and the way it is written. A language with no entry is `ltr`. */
  direction?: Readonly<Record<string, 'ltr' | 'rtl'>>
}
/** The settings that a tag may replace. Never `format`, `id`, the lists of kinds, files, assets and extensions, or `overrides` itself. */
export type ManifestOverride = {
  name?: string
  size?: readonly [number, number]
  look3D?: string
  grows?: 'both' | 'wider' | 'taller' | 'none'
  orientations?: 'landscape' | 'portrait' | 'both'
  fullscreen?: 'required' | 'optional'
  languages?: readonly string[]
  start?: 'menu' | 'play'
}
/** The manifest as one run reads it. Pure. The tags are applied in their order, and a later one wins. */
export declare function applyOverrides<Manifest extends { overrides?: Readonly<Record<string, ManifestOverride>> }>(
  manifest: Manifest,
  tags: readonly string[],
): Manifest
```

**Tags (A13).** A tag is a short name for where and how a game runs. It is the same idea as a feature tag in other engines, and it has one home, `overrides`.

| Tag | Holds when | Who applies it |
| --- | --- | --- |
| `web`, `itch`, `desktop`, `mobile`, and each other target's id | The build is for that target. A target lists its tags in `ExportTarget.tags` (section 11.2), so `itch` also has `web`. | `automata export`, in the trimmed `automata.json` |
| A game's own, such as `demo` | The export settings of that target list it in `tags` | The same |
| `touch` | The device's first way of input is touch | `startGame`, when the page opens |
| `debug` | The game runs from the development server | `startGame`. An export drops the block. |

The order is: the tags of the target as it lists them, the game's own, then `touch`, then `debug`. A later one wins. An override replaces a whole setting and merges nothing, so `size` is given as both numbers. `automata check` reports a tag that is not known, with the closest names, and a key that is not in `ManifestOverride`. From A-14c the known tags are the eight built-in ones: the six target ids `web`, `itch`, `ruken`, `wavedash`, `desktop` and `mobile`, and the two that `startGame` applies, `touch` and `debug`. From A-31b the list also holds the id and the `tags` of every registered `ExportTarget`, and the game's own tags from `tags` in `config/export.json`. So a tag of the game's own, such as `demo`, is accepted from A-31b on, which is the unit that first applies one. **No tick reads a setting of the manifest,** so a tag changes no state hash. A test plays one recorded play under every tag of both starters and compares the hashes. A-14a adds the two fields and their schema. A-14c adds `applyOverrides` and what `startGame` does with `touch` and `debug`. A-31b adds what an export does.

The upgrade turns the list into the map. It is exact, because the reader refuses two rows with one name today.

**The kind `messages`** is one JSON object for each language and each area. A key is the name of a text, and a value is a text or a list of variants, as the message format of today has it. The words are Paraglide's input, so the bytes on disk keep that form. They have no `format`, `id` or `kind` line. The kind takes them from the key: `messages/shop/en.json` has the id `shop/en`. A file is a sorted map, so adding a text is one `set`. A-17 gives every text the control `words` and adds two checks: a text that is missing in one language of `languages`, and a `{name}` in one language that the others do not have.

**Context, plurals and direction (A13).** A translator needs three more things, and none of them can stand in a language file, because those bytes belong to Paraglide.

```ts
/** The six plural categories of CLDR. Every language has `other`, and its own rules say which of the rest it uses. */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other'
/** What the kind `messages` knows about the texts of one area beyond their words. Paraglide never reads this file. */
export type MessageNotes = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'messageNotes'
  /** By the name of a text. */
  texts: Readonly<Record<string, {
    /** Which meaning the text has: `Open, as a verb, on a door`. Two texts with equal words and other contexts stay two texts. */
    context?: string
    /** The name of the value that counts. Each language then needs at least one variant for each of its plural categories. */
    plurals?: string
  }>>
}
export declare const messageNotes: ContentKind<MessageNotes>
/** The categories that a language needs, in the order above: `other`, and each one that `Intl.PluralRules` selects for a whole number from 0 to 199. */
export declare function pluralCategories(language: string): readonly PluralCategory[]
```

- **`context`** is what other tools call a message context. Here a text is found by its name and never by its words, so two meanings already have two names. The note tells the translator which one is meant, and Automata Studio shows it beside the text.
- **`plurals`** names the counting value of a text. The words stay in the variant form that the message format of today has. A-17 adds a third check, in two parts. A text with `plurals` has at least the categories of `pluralCategories` in every language of `languages`, and every key of its variants is one of the six names of `PluralCategory`. One more valid category is allowed. English needs `one` and `other`, and Arabic needs all six. **The list is the same on every runtime.** `pluralCategories` does not take the list that `resolvedOptions().pluralCategories` gives, because that list follows the version of ICU. *Measured* with ICU 79.1: it holds `many` for Portuguese, Spanish, French and Italian, where `many` stands for a million, and an ICU without that rule leaves it out. No whole number from 0 to 199 selects `many` in those four languages, and in Arabic the numbers 0 to 199 select all six. So Node 24 and Node 26 ask for the same categories, and a French text may hold `many` or leave it out. The owner rule of 2026-12-19 that put plurals off is replaced by this.
- **`direction`** belongs to a language and not to a text, so it stands in the manifest beside `languages`. The shell sets `dir` on the root of the page from it when a language is chosen. That one attribute is A-14c. Moving every screen from left and right to start and end, and testing each in one `rtl` language, is the shell sweep before Gate A (section 10.5). A browser already lays out mixed text of both directions by the Unicode rules, so the Framework adds no code for that.
- The notes file of an area is `messages/notes.json` or `messages/{area}/notes.json`. `notes` is refused as a language in `languages`. A note for a text that no language has is reported as unused. Two places walk `messages/` today and take every `.json` file for words. `wordsFiles` in `packages/tools/src/features/check/words.ts` would report the file as the unlisted language `notes`. `areasOf` in `packages/shell/src/features/words/plugin.ts` would take a folder that holds only notes for an area. Both leave out a file with the name `notes.json` from A-14c on.

**Skins for panels and buttons: `nineSlice` (A13).** A pixel-art game wants a panel that is a picture. A picture that is stretched loses its corners. A nine-slice keeps them.

```ts
/** A picture cut into nine parts. The corners keep their size, the edges grow along one side and the middle fills the rest. */
export type NineSlice = {
  /** A picture id. */
  picture: string
  /** How many pixels of the picture belong to each edge. */
  edges: { top: number; right: number; bottom: number; left: number }
  /** How an edge and the middle fill a larger box. `repeat` and `round` keep pixel art sharp. `stretch` when left out. */
  fill?: 'stretch' | 'repeat' | 'round'
  /** How many screen pixels one pixel of the picture takes. A whole number. Left out, the shell takes the largest that fits. */
  scale?: number
  /** Other pictures of the same size, for a button that is pointed at, pressed, switched off or in focus. */
  states?: { hover?: string; pressed?: string; disabled?: string; focus?: string }
}
```

The kind `theme` gains `skins`, a map from a name to a `NineSlice`. `panel` and `button` are the two names that the shell's own screens use, and a `screen` file may name any other in the field `skin` of a panel or a button. The shell draws a skin with the border image of CSS, so it needs no canvas and text stays text. A theme with no `skins` draws as today. A-31c adds it, with one check: every picture of `states` has the size of `picture`.

**Stable ids.** Garment trims, hair pieces, dialogue lines and choices, sequence steps, and rule conditions and actions have no ids today. Each kind gets one format upgrade that assigns them. The upgrade derives an id from the parent id and the position (`line-3`), so two machines that upgrade the same file get the same bytes. After the upgrade an id never depends on position.

**Small content stays code or JSON.** A game may still write a value in TypeScript with the same schema: `material3D.schema.parse({...})`. The kind does not care where the value came from. Only values in files are editable in a tool.

### 4.4 `AtomicOp`

```ts
/** A key, an item found by id, or an index into a fixed-length tuple such as a vector. */
export type ContentStep = string | { readonly id: string } | number
export type ContentPath = readonly ContentStep[]

export type AtomicOp =
  /** A missing `from` means the key was absent. A missing `to` removes the key. */
  | { op: 'set'; file: string; path: ContentPath; from?: Json; to?: Json }
  /** `path` names the list. `after` is the id of the item before it, or null for the front. */
  | { op: 'insert'; file: string; path: ContentPath; value: Json; after: string | null }
  /** `path` ends with `{ id }`. The item is found by that id and never by its place. */
  | { op: 'remove'; file: string; path: ContentPath; value: Json; after: string | null }
  /** `path` names the list. */
  | { op: 'move'; file: string; path: ContentPath; id: string; from: string | null; to: string | null }
  /** `path` names a long list of numbers, such as one block of tiles. */
  | { op: 'setCells'; file: string; path: ContentPath; cells: readonly { index: number; from: number; to: number }[] }
  | { op: 'createFile'; file: string; value: Json }
  | { op: 'deleteFile'; file: string; value: Json }
  | { op: 'renameFile'; file: string; to: string }

export type Transaction = {
  readonly id: string
  /** The revision the author had when making it. */
  readonly base: number
  readonly author: string
  readonly label: string
  /** Transactions made for one request share a group, so they can be accepted or reverted together. */
  readonly group?: { readonly id: string; readonly label: string }
  readonly ops: readonly AtomicOp[]
  /** Blobs that must exist before this transaction is accepted. */
  readonly blobs?: readonly Sha256[]
}
export type Sha256 = string & { readonly brand: 'sha256' }

export type Conflict = {
  readonly index: number
  readonly reason:
    | 'stale-value' | 'missing-target' | 'missing-neighbour' | 'duplicate-id'
    | 'missing-file' | 'file-exists' | 'missing-blob' | 'too-large' | 'invalid-result'
  readonly file: string
  readonly path: ContentPath
  readonly expected?: Json
  readonly found?: Json
  readonly problems?: readonly ContentProblem[]
}
/** From a file's key (section 4.2) to its value. */
export type ContentFiles = ReadonlyMap<string, Json>
export type Applied =
  /** `ops` is what was really done, in canonical form. The log stores these. */
  | { ok: true; files: ContentFiles; changed: readonly string[]; ops: readonly AtomicOp[] }
  | { ok: false; conflicts: readonly Conflict[] }
/** The one form of a value. See "One form of a value" below. */
export declare function canonicalize(kind: ContentKind, value: Json): Json

export declare function applyOp(files: ContentFiles, op: AtomicOp): Applied
export declare function invertOp(op: AtomicOp): AtomicOp
export declare function applyTransaction(
  files: ContentFiles,
  transaction: Transaction,
  kinds: ReadonlyMap<string, ContentKind>,
): Applied
/** Inverts each op and puts them in reverse order, so the last change is undone first. */
export declare function invertTransaction(transaction: Transaction, id: string, base: number): Transaction
/**
 * Moves local work on top of newer remote work.
 * `files` is the state after all of `remote`. `remote` is only read, to say who changed what.
 */
export declare function rebase(
  local: readonly Transaction[],
  remote: readonly Transaction[],
  files: ContentFiles,
): { rebased: readonly Transaction[]; conflicts: readonly { transaction: string; conflict: Conflict }[] }
/** Undoes a whole group, newest first, on top of the current files. Later edits to the same paths are conflicts. */
export declare function revertGroup(
  history: readonly Committed[],
  group: string,
  files: ContentFiles,
  kinds: ReadonlyMap<string, ContentKind>,
): { ok: true; transaction: Transaction } | { ok: false; conflicts: readonly Conflict[] }
/** Turns an edit made outside the tools into ops. */
export declare function diffFiles(before: ContentFiles, after: ContentFiles): readonly AtomicOp[]
```

**Laws.** Each is a property test over generated files for every kind.

1. `applyOp(applyOp(files, op), invertOp(op))` equals `files`.
2. `invertOp(invertOp(op))` equals `op`.
3. `applyTransaction` changes every file or none.
4. `applyTransaction(before, diffFiles(before, after))` equals `after`, when both are canonical.
5. Applying the same transaction id twice changes nothing the second time. The log knows the id.
6. `applyOp` never changes its input.
7. Applying a transaction and then `invertTransaction` of its stored ops gives the first files, also when two ops touch the same path.
8. `canonicalize` of a canonical value is that value.
9. `rebase(local, remote, files)` needs `files` after `remote`. With the files from before `remote`, a test shows a wrong answer, so nobody can mix them up unseen.

**Why an op carries its old value.** An inverse that has to look up the previous state needs the whole history. With `from`, `value` and `after` in the op, undo is a pure function and a stale edit is found by comparing one value.

**A `remove` checks what it removes.** It finds the item by id. If the item now differs from `value`, somebody changed it, and the result is a `stale-value` conflict. A changed neighbour is not a conflict: the inverse then puts the item at the end and says so.

**Lists.** A list of things with ids uses `insert`, `remove` and `move`. A short list of plain values, such as tags or colours, is one value and is set as a whole. A long list of numbers uses `setCells`. Long means more than 64 numbers.

**One form of a value.** Two people can write the same thing in two ways: a default written out or left away, `-0` or `0`, an accent as one sign or as two. Equal content must give equal hashes. So `applyTransaction` calls `canonicalize` for every changed file before it checks the result. `canonicalize`:

1. leaves out each value that equals its schema default, but never inside `overrides`, where writing a default is a choice;
2. writes `-0` as `0`;
3. writes every text and every key in Unicode form NFC;
4. sorts the keys of a record.

If this changed something, the returned `ops` are `diffFiles(before, after)` of the canonical files. Otherwise they are the ops that came in. So the log holds only ops whose inverse is exact. The files in a port are always canonical. A file on disk that is not gets its canonical form with its next write, or with `automata check --write`.

**Tiles: make the block, then paint.** These are two ops, so two people can paint in one new block at the same time.

1. `set` with the path of the block, no `from`, and 1,024 zeros in `to`. It only makes room.
2. `setCells` for the painted cells.

`rebase` and `revertGroup` drop a `set` that only makes room when the room is already there. They also drop the undo of it when somebody else has painted there since. The painted cells are compared one by one, so only two different tiles in one cell are a conflict. The rule is about the form and not about tiles: an op makes room when it has no `from` and its `to` is `{}`, `[]` or a list of zeros. `diffFiles` writes both ops for a new long list. A block whose cells were all erased stays as zeros, so an undo finds it.

**Size.** One edit must stay small, because it is stored for ever. Painting a tile is one entry in `setCells`. A tilemap is stored in blocks of 32 by 32 (section 3.5), so even filling a block is about 35 KB. A transaction over 1 MB of JSON is refused with `too-large` before it is sent.

**Validation runs once, at the end of a transaction.** Adding a door and the wall it cuts is two ops, and the middle state is invalid. The end state must pass the schema, the references and `check` for every changed file and for every file that refers to one.

**A new file and its manifest line** are one transaction: `createFile` plus an `insert` into `content` in `automata.json`. A renamed file is `renameFile` plus a `set` of its path there. The manifest is a content file like any other.

**Groups.** An agent that changes forty files for one request submits its transactions with one `group`. The tool holds them outside the log until a person accepts. Accepting submits them in order. Reverting calls `revertGroup` and makes one new transaction, so history is never rewritten.

**Where held work waits.** One file for each group: `.automata/held/<batch>.json` in the project folder, where `<batch>` is the group's id. The CLI and MCP write it when they are called with `--hold`. Every tool that opens the folder reads the same files.

```ts
export type HeldBatch = {
  format: 1
  /** The same as `group.id`. */
  id: string
  label: string
  author: string
  made: string
  /** In order. Not in the log yet. */
  transactions: readonly Transaction[]
}
```

`.automata/` is a working folder and never part of the game. It is in the `gitignore` of both starters (A-13a). The watcher does not report changes in it, `automata check` does not read it, and no export copies it (A-31b). Tests hold all three.

**A slider drag** makes one transaction when the pointer is released. The values during the drag are preview ops. `content.preview` applies them to the running game and `content.cancelPreview` takes them back (section 6.6). They are not stored.

**Conflict rule.** There is no silent last-writer-wins. A rebased `set` whose path was not touched by the remote work is accepted. If it was touched, both values are returned and the author chooses. A client may offer "keep mine", which submits a new `set` with the fresh `from`.

### 4.5 Files, formatting and parity

- **One canonical form, one to one.** `writeContent(kind, value)` writes UTF-8 JSON with two-space indentation and a final newline. Two equal values always give equal bytes, whatever the file looked like before.
  - Object keys follow the order in the schema. Keys of a record, such as `prefabs` or `components`, are sorted. List order is meaning and is never changed.
  - **A value equal to its schema default is always left out.** The one exception is a map of overrides, such as `overrides` on a prefab instance. There a value that equals the default is a choice, and leaving it out would change the result. `canonicalize` (section 4.4) does this work, so a value in memory and its bytes agree. `writeScene3D` already works this way for scenes. It becomes the general rule.
  - A list of plain numbers stays on one line. A block of tiles is 32 lines of 32 numbers, so one painted tile is one changed line.
  - Because files leave defaults out, **changing a default changes every file that relied on it.** It counts as a format change and needs an upgrade that writes the old value down. A schema snapshot test catches it.
- Numbers use the shortest form that reads back to the same value. `-0` is written as `0`. Tools round a dragged value to the field's `step` before it becomes an op.
- `automata check` reports a file that is not canonical and `automata check --write` fixes it. Unit A-14b formats every content file in the repository once, in a commit with no other change. After that, one changed field is one changed line in Git, and a save with no edit writes identical bytes.
- `contentHash` uses the key-sorted form that `hashState` already uses, on the canonical value, so formatting never changes it.
- **Parity test.** For every example and template: load, save, load again, replay. The bytes, the content hash and the play hash must match. The same edit made through code, through the JSON file, through `automata edit` and through a `SyncPort` must give the same content hash.

### 4.6 `AssetServer`

```ts
export type AssetState = 'waiting' | 'loading' | 'ready' | 'failed'
export type Handle<Value> = {
  readonly id: string
  /** Undefined for an asset that the manifest does not list. */
  readonly uid: ResourceUID | undefined
  readonly kind: string
  readonly sha256: Sha256 | undefined
  readonly [valueType]?: Value
}
export type AssetProgress = {
  readonly group: string
  readonly loaded: number
  readonly total: number
  readonly bytesLoaded: number
  readonly bytesTotal: number | undefined
}
export type Loader<Value = unknown> = {
  readonly kind: string
  readonly extensions: readonly string[]
  /** Reads bytes and nothing else. Same bytes give the same value. */
  read(bytes: Uint8Array, context: LoaderContext): Promise<Value>
  /** Main memory and GPU memory, for the tier budgets. */
  size?(value: Value): { bytes: number; gpuBytes: number }
  release?(value: Value): void
}
export type LoaderContext = { load<Value>(id: string): Promise<Value>; readonly signal: AbortSignal }

export type AssetServer = {
  add(loader: Loader): void
  /** By id, or by a `uid://` name. Both give the same handle. */
  load<Value>(id: string): Handle<Value>
  /**
   * Development only. Asked once for a file whose manifest path holds nothing, or holds a file with another `uid`.
   * It answers the key that holds that `uid` now. `liveContent()` sets it. A build has none.
   */
  locate(find: (uid: ResourceUID) => Promise<string | undefined>): void
  state(handle: Handle<unknown>): AssetState
  /** Throws a clear error when not ready. */
  get<Value>(handle: Handle<Value>): Value
  ready<Value>(handle: Handle<Value>): Promise<Value>
  onProgress(listener: (progress: AssetProgress) => void): () => void
  /** Loads everything or nothing. */
  loadGroup<Group extends Record<string, Handle<unknown>>>(name: string, group: Group): Promise<LoadedGroup<Group>>
  release(handle: Handle<unknown>): void
  destroy(): void
}
export type LoadedGroup<Group> = {
  readonly [Key in keyof Group]: Group[Key] extends Handle<infer Value> ? Value : never
}
```

Three helpers sit on `loadGroup`. Each returns one value that is ready to use, or fails and leaves the current one on screen.

| Helper | Package | Loads |
| --- | --- | --- |
| `loadScene3D(assets, id)` | `3d` | Scene file, models, materials, textures, sounds |
| `loadEnvironment3D(assets, id)` | `worlds` | Built shell, anatomy, light field, colliders, navigation, sectors |
| `loadCharacter3D(assets, id)` | `characters-3d` | Figure, appearance, outfit, hair, clips, sockets |

`loadEnvironment3D` is in `worlds`, because it needs colliders and navigation. `3d` must not import `worlds` (section 8.2). The three helpers replace the 20 hand-written loading lines in the 3D starter.

**Blobs.** In A-18 each manifest asset entry gains `sha256` and `bytes`, beside the `uid` that A-14a gave it. `automata check --write` fills them. From then on `repairOps` finds a moved asset by its digest (section 4.11). The loader checks the digest in development and in `automata check`. A production page relies on the build, because `crypto.subtle` exists only in a secure context and a phone on a local network address has none. The digest is also the file name in an export and the key in a blob store, so a cached file is never stale.

**A moved file still loads while a game is developed (A13, unit A-18a).** A person moves `yard.json` into a folder while the game runs. The manifest still names the old key. `load` then asks `locate` for the key that holds the file's `uid`, loads from there, and prints one warning with both keys and the command that mends the project, `automata check --write`. Nothing is written by the game. A build never does this: `automata export` runs the check first (section 11.2), so a build holds only paths that are right. `load` with a `uid://` name is for a tool that must keep a handle through a rename. A game's own code keeps using ids.

**S8. Loading time never enters the simulation.** `onTick` has no access to `AssetServer`. When a portal or a level change needs new content, the simulation emits a load request. The host stops ticking at that tick boundary and continues when the group is ready. The replay records nothing, because no tick ran.

**Online, all players wait together.** The room protocol has no message for this today. A seat that sends nothing for `quietMs`, which is 3 seconds, is treated as gone. A slow load would throw a player out. A-18 adds a load barrier to `packages/rooms`.

**First the room learns which protocol a client speaks.** There is no number today. A-18 adds `protocol` to `make` and `join`. A message without it means 1. The messages below are **protocol 2**.

- A room keeps the number of the client that made it. A `join` with another number is refused with the new reason `onlineWrongVersion`. So is a `make` with a number that the server does not know. No tick is played before that.
- A server of protocol 2 still serves clients of protocol 1 among themselves, without the barrier.
- An old server drops a message with an unknown field and sends nothing back (measured). So a client that hears nothing for five seconds after `make` or `join` on an open connection shows the same words as for `onlineWrongVersion`.
- The words are in all six languages of the shell. They say that one of the two games must be updated.
- `packages/rooms/src/protocol.ts` and the copy in the shell, `online-port/protocol.ts`, change together. A test compares the two.

A-25a raises the number to **3**, because its saved frames hold two more fields (section 2.14).

| Message | From | Meaning |
| --- | --- | --- |
| `{ type: 'hold', tick, reason: 'load' }` | Client | "I stopped before this tick to load." The room passes it on with the player's place. |
| `{ type: 'ready-at-tick', tick }` | Client | "I have loaded and can play this tick." |
| `{ type: 'resume', tick }` | Room | Every present player is ready. All continue. |

1. The barrier starts only at a tick whose inputs are confirmed. A load request in a predicted tick starts the download early and holds nobody. If the correction removes the request, nothing happened.
2. While a hold is open, the room does not use `quietMs` for the players in it. It uses `holdMs`, which is 60 seconds today. A player who is not ready by then is treated as gone, as now.
3. A lost connection during a hold follows the rules for a lost connection.
4. The start tick is the same for everyone, and no tick ran in between. The hashes stay equal.

### 4.7 `SyncPort`

```ts
export type SyncPort = {
  open(project: string, since?: number): Promise<SyncSnapshot>
  /** Idempotent by transaction id. */
  submit(transaction: Transaction): Promise<SubmitResult>
  subscribe(listener: (event: SyncEvent) => void): () => void
  /** History, newest last. Used for version lists and undo after a reload. */
  history(range: { from: number; to: number }): Promise<readonly Committed[]>
  /** Brings edits that were made in Git into the log. See section 4.10. */
  reconcile(request: ReconcileRequest): Promise<ReconcileResult>
  /** Returns the hashes that are missing. */
  missingBlobs(hashes: readonly Sha256[]): Promise<readonly Sha256[]>
  readBlob(hash: Sha256): Promise<Uint8Array>
  /** Rejects when the bytes do not match the hash. Writing the same blob twice is not an error. */
  writeBlob(hash: Sha256, bytes: Uint8Array): Promise<void>
  /** Tells the others what this person looks at. Never stored and never in the log. Absent where nobody else can be. */
  present?(data: Json): void
  close(): Promise<void>
}
export type SyncSnapshot = {
  revision: number
  files: ContentFiles
  /**
   * What was committed after the revision that `open` was given.
   * 'tooOld' means that the log was compacted past it. The client then takes `files` and rebases its own work on them.
   */
  since?: readonly Committed[] | 'tooOld'
}
export type Committed = { revision: number; time: string; transaction: Transaction }
export type SubmitResult =
  | { ok: true; revision: number }
  | { ok: false; revision: number; conflicts: readonly Conflict[]; newer: readonly Committed[] }
export type SyncEvent =
  | { type: 'committed'; committed: Committed }
  | { type: 'connection'; state: 'open' | 'retrying' | 'closed' }
  | {
      type: 'presence'
      /** `data` is what that person's tool gave to `present`. The port passes it on and does not read it. */
      people: readonly { id: string; name: string; selected?: ContentPath; data?: Json }[]
    }
```

**Blobs go first.** A client calls `missingBlobs`, uploads those with `writeBlob`, and only then submits the transaction that names them. A transaction with a missing blob is refused with `missing-blob`. One function, `submitWithBlobs(port, transaction, read)`, does these three steps, so no caller has to know the order.

`core` ships the type, an in-memory reference port and `syncPortSuite(makePort)`, a conformance suite that every adapter runs. Sign-in is not part of the port. An adapter receives credentials when it is created.

### 4.8 The two adapters

| | Local-First | Cloudflare |
| --- | --- | --- |
| Where | `@automataframework/tools/sync`, which imports nothing from Node. The dev server and the CLI give it a folder. | `@automataframework/rooms/sync` |
| Source of truth | The project folder. Git holds history between sessions. | The log in one Durable Object per project |
| Commit | The journal below. Changed files only. | One storage transaction adds the log row and updates file rows |
| Order | One queue in the dev server process | One queue in the object |
| Edits from outside | File watcher, then `diffFiles`, then a transaction by author `files` | Not possible |
| Blobs | Files in the project's asset folder, found by digest | R2 objects at `blobs/<sha256>`, written once with a SHA-256 check |
| Offline | Always works | Local transactions wait and are rebased on reconnect |
| Undo after reload | The session's list of transactions in `.automata/` | The log |
| Reach of `since` | The current session. Before that, `'tooOld'`. | Back to the last compaction. Before that, `'tooOld'`. |

**The folder adapter works without Node.** A tablet has no Node, and it must keep the same rules. So the adapter takes a small folder interface and nothing else.

```ts
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number }
/** A project folder. Paths are from the project folder, written with `/`. */
export type FolderFiles = {
  list(folder: string): Promise<readonly FolderEntry[]>
  read(path: string): Promise<Uint8Array>
  /** The file is either the old one or the new one, never half of one. */
  writeWhole(path: string, bytes: Uint8Array): Promise<void>
  remove(path: string): Promise<void>
  watch(listener: (paths: readonly string[]) => void): () => void
}
export declare function folderSync(files: FolderFiles, kinds: ReadonlyMap<string, ContentKind>): Promise<SyncPort>
/** In memory, for tests and for a page with no folder. It can stop after any write. */
export declare function memoryFolder(files?: Readonly<Record<string, Uint8Array>>): FolderFiles
```

`nodeFolder(path)` is the Node version. It is in `@automataframework/tools` and not in the `/sync` entry. It writes to a temporary file in the same folder, calls `fsync` and renames. A bundle test builds `/sync` for a browser and fails if a `node:` import is in it.

**Several files change together, or none do.** No file system renames two files at once. So a commit is written down first and then done.

1. Write each new file into `.automata/journal/<txId>/files/`, under its key.
2. Write `.automata/journal/<txId>/commit.json`. It holds the transaction and, for each file, its key, the digest from before and the digest from after, or that it goes away. **This one write is the commit.**
3. Copy each file to its place with `writeWhole`. Delete the ones that go away.
4. Delete the journal folder.

When a project is opened, a journal folder without `commit.json` is deleted: nothing happened. One with it is done again from step 3. Doing it twice gives the same bytes. If a file has neither the digest from before nor the one from after, somebody else wrote it in between. The adapter then keeps that file, reports it as an edit by `files`, and never overwrites it. The test uses `memoryFolder`, stops after every single write, opens again and finds all of the old files or all of the new ones.

The watcher skips `.automata/`, and it skips a file whose digest is the one that the adapter itself wrote.

**S9. The Cloudflare logic is pure code with a thin binding.** `rooms` already separates `logic.ts` from its hosting code. The adapter follows it.

```ts
/** Runs anywhere. Tested with an in-memory storage. */
export type LogStorage = {
  transaction<Result>(run: (rows: LogRows) => Result): Result
}
export type LogRows = {
  head(): number
  committed(id: string): number | undefined
  append(entry: Committed): void
  entries(from: number, to: number): readonly Committed[]
  file(path: string): Json | undefined
  files(): Iterable<readonly [string, Json]>
  writeFile(path: string, value: Json | undefined): void
}
export type BlobStore = {
  has(hash: Sha256): Promise<boolean>
  read(hash: Sha256): Promise<Uint8Array | undefined>
  write(hash: Sha256, bytes: Uint8Array): Promise<void>
}
export type AuthoritativeLog = Pick<SyncPort, 'submit' | 'history' | 'reconcile'> & {
  open(since?: number): SyncSnapshot
}
export declare function authoritativeLog(
  storage: LogStorage,
  blobs: BlobStore,
  kinds: ReadonlyMap<string, ContentKind>,
): AuthoritativeLog
```

**One change at a time, also while it waits.** Asking R2 whether a blob exists is asynchronous. During that wait a Durable Object may start the next request, and two submits could then check against the same head. So `authoritativeLog` keeps its own queue. `submit` and `reconcile` enter it, ask for the blobs, and then read the head, check and write inside one synchronous storage transaction. The next one starts after that. A test submits two conflicting transactions while the first one waits for its blob.

The binding file describes the platform objects with structural types. It adds no dependency, account or deployment. Deploying it belongs to Spec B.

**Limits to design for** (from the provider's published limits, section 13): a SQLite-backed object holds 10 GB, and a row, string or blob holds at most 8 MB. The Framework stays far below that on purpose, because a client reads these rows too: one transaction is limited to 1 MB of JSON, and one content file to 1 MB. Binary data never enters the log. The log is compacted by writing a new base snapshot, with one row for each file. Compaction keeps every transaction id for duplicate detection. After it, `open(since)` with an older revision answers `since: 'tooOld'` and all files.

### 4.9 Edits while a game runs

- A content edit reaches a running game between two ticks, by the swap in rule S23. All systems in one tick read the same files. `Events.contentReloaded` then runs before the phase `input`.
- **Authoring edits and runtime changes are different things.** A crate the player moved is simulation state (`changeObject3D`, `state.changes`). A crate the author moved is a transaction. A tool shows both and never writes the first into a content file without an explicit "keep this change" step.
- A recorded play that contains live edits stores them in the optional `edits: {tick, transaction}[]`. Replaying applies each before its tick. This gives the save, reload and replay parity that C1 asks for, including edits made during play.
- A preview during a drag is a content set too, and is recorded the same way. When the drag is cancelled, the set from before comes back with a second entry.

**While the game is paused** no tick runs, so nothing may change in the simulation. A person who edits a paused game still wants to see the edit.

```ts
/** For tools. Draws the simulation with another content set. The simulation is not touched. */
export declare function swapPaused(renderer: Renderer, simulation: Simulation, next: ContentSet): void
```

1. `swapPaused` gives `next` to the renderer alone. `onPrepare` and `onDraw` run once and read it. The tick, the saved state, the entities and `hashState(simulation.state)` are the same before and after. A test compares them.
2. The simulation gets the set with the first tick after the pause, by the ordinary swap of rule S23, recorded at that tick. If ten edits were made in the pause, it is one swap to the last set.
3. A new thing in a scene file is drawn from the file while the game is paused. It becomes an entity in the first tick after the pause.
4. **At tick 0,** before the first tick of a run, there is nothing to keep. An edit there makes a new simulation from the new set with the same seed. An editor shows the game in this state most of the time.
5. **Stop** makes a new `Simulation` from the content as it is now, with the seed and the start options of the last run, and leaves it at tick 0. It never goes back to an old content set.

`Remote` offers this as `content.swapPaused`, and `content.preview` uses it when the game is paused (section 6.6).

### 4.10 Git and the op log

Both can be edited, so the Framework defines how they meet. The merge policy and its screens belong to Spec B.

```ts
/** Written to `automata.sync.json` by an export from the log to Git, and committed with the files. */
export type SyncMark = {
  readonly revision: number
  /** Of all content files at that revision. */
  readonly contentHash: string
  /** Files with an open conflict. Each keeps its own older base until somebody decides. */
  readonly open?: readonly { readonly file: string; readonly commit: string; readonly contentHash: string }[]
}
export type ReconcileRequest = {
  readonly mark: SyncMark
  /** The files as they were in Git at the mark. Checked against `mark.contentHash`. */
  readonly baseFiles: ContentFiles
  /**
   * For each file in `mark.open`, that file as it was at its own older commit.
   * Needed when `mark.open` is not empty. Each one is checked against its own `contentHash`.
   */
  readonly openBaseFiles?: ContentFiles
  /** The files as they are in Git now. */
  readonly files: ContentFiles
  readonly commit?: string
  /** Decisions for files that came back as conflicts. */
  readonly resolutions?: Readonly<Record<string, 'git' | 'log' | { readonly merged: Json }>>
}
export type ReconcileResult =
  | {
      ok: true
      /** Files whose Git edits are now in the log. */
      accepted: readonly string[]
      /** Files that were left alone. The rest is accepted all the same. */
      conflicts: readonly { file: string; conflicts: readonly Conflict[] }[]
      mark: SyncMark
    }
  | { ok: false; reason: 'wrong-base'; files?: readonly string[] }
  | { ok: false; reason: 'missing-blobs'; blobs: readonly Sha256[] }
```

1. An export from the log to Git writes canonical files and the mark, with the revision and the content hash.
2. **The caller brings the base.** The tool reads the content files from the last commit that changed `automata.sync.json` and sends them as `baseFiles`. The log checks their hash against the mark. It never needs to keep an old snapshot, so it may compact at any time. If the hash differs, the result is `wrong-base`. It never guesses.
   - **A file with an open conflict has another base.** Its base is the file at the commit in `mark.open`, because that is the last state both sides agreed on. The tool reads each one from its commit and sends it in `openBaseFiles`. The log checks it alone, with the `contentHash` of that entry. A missing or wrong one gives `wrong-base` with the file's key.
   - `baseFiles` still holds all files at the mark, so its hash can be checked. For an open file the log then uses the entry from `openBaseFiles` in the comparison.
3. The tool uploads missing blobs before it calls `reconcile`.
4. The log runs `diffFiles(base, files)`, where `base` is chosen for each file as in point 2, and makes **one transaction per connected part**: files that refer to each other's new or renamed ids stay together. Each is applied to the current head by the author `git`. An op carries its old value, so a remote edit to the same path is found with no history.
5. One conflict does not block the rest. Accepted parts are committed. The others come back with both values. The person or the agent decides for each file: `git`, `log`, or a merged value. The next call sends these as `resolutions`.
6. The result holds the new mark. A file that is still open keeps its old commit and hash in `open`, so the next reconcile compares the right pair. When it is decided, it leaves `open`. A test takes one file through three reconciles while another person edits it in the log: open, open again, decided.
7. The transaction id is the hash of the base hash, the new content hash and the file names. Running the same reconcile twice changes nothing the second time.

### 4.11 Reference graph and safe rename

```ts
export type ReferenceNode = {
  readonly kind: string
  readonly id: string
  readonly file: string
  /** Where the id is written in that file. */
  readonly path: ContentPath
}
export type ReferenceEdge = {
  readonly file: string
  readonly path: ContentPath
  readonly kind: string
  readonly id: string
  readonly found: boolean
}
export type CodeMention = { readonly file: string; readonly line: number; readonly id: string }
export type ReferenceGraph = {
  readonly format: 1
  readonly nodes: readonly ReferenceNode[]
  readonly edges: readonly ReferenceEdge[]
  /** Ids that also appear as text in the game's source code. Empty when no source was given. */
  readonly code: readonly CodeMention[]
}
export declare function referenceGraph(
  files: ContentFiles,
  kinds: ReadonlyMap<string, ContentKind>,
  sourceFiles?: ReadonlyMap<string, string>,
): ReferenceGraph
/** Fails when the new id is taken, is not a valid id, or the file name is taken. */
export declare function renameOps(
  files: ContentFiles,
  graph: ReferenceGraph,
  kind: string,
  from: string,
  to: string,
): Result<readonly AtomicOp[]>
```

```ts
/** Every check that needs only content: schemas, keys, canonical form, references, `check` of each kind, budgets. */
export declare function checkProject(
  files: ContentFiles,
  kinds: ReadonlyMap<string, ContentKind>,
  options?: {
    /** Checks that extensions and tool modules add. */
    checks?: readonly ((project: ProjectView) => readonly ContentProblem[])[]
    /** What is known of the assets, by path. Without it a missing asset is not reported. */
    assets?: ReadonlyMap<string, { readonly bytes: number; readonly sha256?: Sha256 }>
    sourceFiles?: ReadonlyMap<string, string>
  },
): readonly ContentProblem[]
```

```ts
/** Where each `uid` is, and which ones more than one file holds. */
export type UidIndex = {
  readonly files: ReadonlyMap<ResourceUID, string>
  readonly twice: readonly { readonly uid: ResourceUID; readonly files: readonly string[] }[]
}
export declare function uidIndex(files: ContentFiles): UidIndex
/**
 * What mends a project after files were moved, renamed or copied outside a tool. The answer is one transaction.
 * It is empty when nothing is wrong, so running it twice changes nothing the second time.
 */
export declare function repairOps(
  files: ContentFiles,
  graph: ReferenceGraph,
  /** Added in A-18, with the digests of the manifest rows. Without it only a `uid` proves which file is meant. */
  assets?: ReadonlyMap<string, { readonly bytes: number; readonly sha256?: Sha256 }>,
): Result<readonly AtomicOp[]>
```

- **One check, everywhere.** `checkProject` is in `core`, is pure and imports nothing from Node. `automata check` reads the folder, calls it and prints. A tablet reads the folder through `FolderFiles` and calls the same function. Checks that start a program, such as `tsc`, stay in the CLI and are not part of it.
- **References come from the fields.** A field with `reference: 'material3D'` is an edge. Nobody writes it a second time. `moreReferences` on a kind is only for what a field cannot say, and today that is one case: the picture `<id>-normal` that belongs to a sprite. The `LinkCheck` entries in today's `Extension.links` become field metadata, so there is one source for checks and for the graph.
- `automata check --graph` prints it as JSON. The same data is an MCP result.
- `automata rename <kind> <from> <to>` makes one transaction: a `set` of the id at the node's `path`, a `set` for every edge that names it, a `renameFile` if the file name follows the id, and the manifest line. `renameOps` needs the files, because an op holds the old value.
- **Code is reported and never edited.** A string such as `playSound(simulation, 'coin')` cannot be renamed safely by a content tool. The command lists the lines and stops unless `--code-reviewed` is given.
- A rename also breaks old saves that hold the id. The command says when the kind is named in saved state and prints the version step to add.

**What happens outside a tool, and how it is mended (A13, units A-16 and A-18).** `checkProject` reports each row of this table as a problem with its fix. `automata check --write` applies `repairOps`, which is one transaction, so it can be undone and it goes through a `SyncPort` like any edit. Automata Studio calls the same two functions. A-16 makes every row that a `uid` proves. The two rows for assets need the `sha256` that A-18 writes into each manifest row (section 4.6), so A-18 adds them, with the `assets` argument of `repairOps` and their tests. Until A-18 an asset row whose `path` holds no file is the error that it is today.

| What a person did | How it is seen | What `repairOps` writes |
| --- | --- | --- |
| Moved a file, or changed its file name | The row's `path` holds no file, and another key holds the row's `uid` | The row's `path`, which is then the new key. The id, the `uid` and every reference stay, and the project passes `automata check` (section 4.2). |
| Changed an id by hand | The row and the file have one `uid` and two ids | The rename of this section, finished: every reference to the old id, and the row. Code is reported and never edited, as above. |
| Copied a file | Two files hold one `uid`. The problem is `uid-twice`, with both keys. | A `newUid` in the copy. The copy is the one that no row names. When no row names either, or when a row names each, as after a merge in Git or when two ids hash to one value, the two keys are compared as plain text and the one that sorts later is the copy. A copy with a row gets the new `uid` in the file and in its row. If its id is also the id of the first file, it gets the first free id of `{id}-2`, `{id}-3` and so on, in the file, in its row and, when its file name follows the id, in its key. References by the old id stay with the first file. The answer depends on the files alone, so two machines write equal bytes. |
| Changed a `uid` by hand | The row and the file at its `path` disagree | The row's value, back in the file |
| Moved an asset (from A-18) | The row's `path` holds no file, and one file has the row's `sha256` | The row's `path`. The settings file keeps its key, because that follows the id. |
| Moved an asset and changed it at once (from A-18) | No file has the digest | Nothing. The problem `asset-missing` lists the closest names. |
| Added a file with no `uid` | The line is missing | `newUid` |

A row that nothing matches stays the error it is today. Nothing is guessed: `repairOps` writes only where a `uid` or a digest proves which file is meant.

---

## 5. One shared renderer and an executable render graph

### 5.1 One shared renderer, and one 3D package with its looks

**S28. `three` is the GPU layer, and the framework keeps none of its own (A14).** `core/render` opens one `WebGPURenderer` of `three` 0.188.0 for a canvas and owns it for as long as the canvas is used. Devices, buffers, textures, pipelines, the WebGL2 fallback and the two shader languages are the library's business. The framework keeps what makes its pictures its own: the looks, the passes and their order, the splat figures, the light arithmetic, the owner ids and the trace. Every part of this section stands on that line. The first drafts planned a GPU layer of the framework's own here, under the name `RenderCore`. Section 3.11 says why it was dropped.

| Entry | Holds | May import |
| --- | --- | --- |
| `@automataframework/core/render` | The owner of the `three` renderer, programs, targets, the runner for full-screen steps, screen filters, the batch of sprite quads with its unlit shader (A17), and the TSL functions that 2D and 3D share. No 2D and no 3D idea in it, and no light. | `core`, `three/webgpu`, `three/tsl` |
| `@automataframework/3d` | The render graph, materials, lights, cameras, figures, `module3D`, and the small `plainLook3D()` | `core`, `core/render`, `three/webgpu`, `three/tsl` |
| `@automataframework/3d/vintage` | `vintageLook3D()`, its nodes and TSL modules | `core/render`, `three/tsl`, and `3d` internals listed in the layer map |
| `@automataframework/3d/modern` | `modernLook3D()`, its nodes and TSL modules | Same |
| `@automataframework/3d/scene`, `/bake` | As today: usable in Node with no GPU and with no file of `three`. `/scene` gains the `sectors3D` schema. | `core` |

**S18. The render graph lives in `3d`. What 2D and 3D share lives in `core/render`.** Only 3D needs a graph: a Modern frame on Ultra has more than 20 passes, and many read each other's pictures (section 5.4). The screen filters of a 2D game are a short list of full-screen steps, and a small runner in `core/render` puts those in order (section 5.7). So the graph has one user, and it stays with that user, under the names `RenderNode3D`, `RenderGraph3D`, `createRenderGraph3D` and `NodeTrace3D`. The package `2d` never depends on the package `3d`. A game that lights its sprites names both modules, and then the look draws the lit cards (A17, section 3.6).

**S29. One picture and one depth buffer.** A canvas has one render owner. `module2D()` and `module3D()` in one game get the same one, whichever opens first. The cards of the 2D stage and the things of the 3D world can then be drawn into the same colour and depth targets. A card at a depth is hidden by what stands in front of it, and it hides what stands behind. This is what A11.6 means by "2D is orthographic 3D", and the spike measured it with an orthographic and with a perspective camera (section 3.11). The targets of the render owner hold depth in a 2D game too. A-22 proves the shared buffer with the two fixtures of the spike: strips that pass behind, in front of and through a turned box, and a crisp layer of pixel art laid over a world in perspective. The first user is the `layers` pane of A-25b, which tilts the planes of a 2D scene in space (section 5.8). Since A17 a game also places a sprite in the world itself, with `drawSprite3D` of unit A-25k (section 5.6).

**Where display values and linear light meet (S29).** A 2D card holds display values, which are the bytes of its picture, and it blends in them (section 3.2). A 3D look works in linear light by its own arithmetic: its shader turns a colour into linear numbers, and its tone step turns the result back, as today. The library converts neither (section 5.3). One rule joins the two: **a card is drawn into the shared picture only where that picture holds display values, which is after the last pass of the look that tones.** Modern at `low` tones inside its forward program, so the cards follow `forward`. Vintage tones in its screen pass, and Modern from `medium` up in `composite`, so the cards follow those. The cards are tested against the depth picture of the scene, at the size at which the look drew it, and they keep their own order among themselves. Where that size is not the size of the toned picture, the card shader samples the depth texture of the scene and compares in the shader. Vintage is the case: its scene and its depth have the 360-line grid, and its screen pass writes a picture of full size. A depth of one size is never attached to a colour target of another. Where the two sizes are equal, the pass may attach the depth and let the GPU test it. So a thing of the world in front of a card still hides it. A card that is drawn by this rule never goes into a target of linear light. It is therefore not lit, not toned and not bloomed, and its edge blends as it does in a 2D game. **Since A17 this rule has a name, the mode `raw`, and it is one of three.** Rule S30 adds `unlit` and `lit`, which a look draws in its scene pass. A-22 and A-24d prove `raw`, and their fixtures name it from A-25c on. One limit follows and is accepted: a clear thing of the world was blended before the cards were drawn, so it does not tint a card behind it. A-22 proves the rule with fixtures in flat colours. A-24d proves it again with a look that tones in its forward program and with one that tones in a later pass.

**S30. Three shading modes, on every material and every drawn thing (A17).** A mesh, a figure and a sprite each take light in one of three ways. `Shading` in `core` is the type.

| Mode | Lights and shadows on it | Drawn | Fog, tone curve, grade and bloom | Depth |
| --- | --- | --- | --- | --- |
| `lit` | Yes | In the scene pass of the look | Yes | Tests and writes, as today |
| `unlit` | None | In the same pass, by the same program without its light term | Yes | Tests and writes, as today |
| `raw` | None | After the last pass that tones, in display values (rule S29) | None | Tests against the depth of the scene, at the size of that depth, and writes none |

- **Where the mode comes from.** A `Material3D` has `shading`, and `lit` is its value when the file leaves it out (section 5.6). One drawn thing may say its own: `shading` of `Placement3D`, of `FigureOptions3D`, of a sprite, and of the components `material3D` and `sprite3D` of a scene. The thing wins over its material. A sprite that names no material is `unlit`.
- **`unlit` is the picture without the light.** The standard shader of the look, or the `shader` of the material, gives the base colour as before: the colour map, the colour and the fade. The light term is left out: no sun, no lamp, no shadow on it, no light of the sky, no light field and no ambient occlusion. The colour is read as a colour map is, so the tone step gives back nearly what the picture holds. The passes after it treat the thing as any other: fog lies over it, the tone curve and the grade change it, a bright texel blooms, and every screen filter covers it. It writes depth and its owner id as a lit thing does. A mesh casts its shadow as before, because a caster is a matter of shape. A sprite casts one only with `castsShadow`.
- **`raw` is for exact bytes.** A texel of full alpha keeps the bytes of its picture or of its palette, at any quality level and in any air. Nothing of the look touches it. A filter that a game turns on comes after it and covers it, as it covers the whole picture, apart from `grade`, which a look draws inside its toning passes (section 5.7). A `raw` thing casts no shadow and writes no owner id. `Picking` finds a `raw` sprite by its quad (section 6.4). The limit of rule S29 holds: a clear thing of the world does not tint a `raw` thing behind it.
- **One program more, and only where it is asked for.** `unlit` is the feature `UNLIT` of the same TSL module (section 5.5). `raw` is the feature `RAW`, which leaves out the light and the step into linear light, and holds the depth test of rule S29. A sprite with no material needs neither: the plain quad shader of `core/render` draws it. A program with it is built when the first thing asks, and the list of programs to warm holds it for a game whose files name the mode. A feature that is off adds no text, so no program of today gets another hash, and `shaders.snap` gains lines and changes none.
- **With no look in the game** nothing tones the picture. `unlit` and `raw` are then one draw, with the bytes of A-22, and a thing that says `lit` is drawn `unlit` with a note (section 3.6). Under `plainLook3D()` an `unlit` thing leaves out the one fixed light of that look.
- **The 2D stage in a game with a look (unit A-25c).** Until A-25c every card of a stage is drawn by rule S29, which is `raw`. From A-25c a card is `unlit` unless it or `module2D({ shading })` says otherwise, so it takes the fog and the tone of the world it stands in. A game that wants the crisp layer of before says `raw`. No approved picture holds a stage beside a look, and the fixtures of A-22 and A-24d say `raw`.
- **Nothing that is approved moves.** The 22 material files of A-24 leave `shading` out, and so does every scene of the corpus. They are `lit`, by the programs they had. No frame of A-01, no golden picture of A-22 and no picture of the record of A-24d changes, and a test of A-24e reads equal program hashes for all of them.

`core/render` is a second entry point of `core` and not a new package, because A1 asks for fewer packages. The root entry of `core` never imports it, so rules and tests still run in Node with no GPU and with no file of `three`, and a bundle test proves it. `three` is an exact dependency of each package that imports it, which is `core`, `2d` and `3d`. A test fails when two of them name different versions (section 8.6).

**S27. One graph, and presets on it (A12).** `vintageLook3D()` and `modernLook3D()` are not two renderers and not two modes. Each gives nodes, shaders and one starting preset to the same `createRenderGraph3D`. A `look3D` file is one flat list of settings (section 5.2). Its `lighting` picks the node that draws the light, and every other setting is free of that choice. So a file may keep the retro light and ask for ambient occlusion, or keep the physical light and draw on the 360-line grid. Whether the picture appears then depends on the device and on what the nodes in the graph can read, never on a rule that forbids the pair. **Only the two presets at the four levels are approved pictures through Gate A.** Every other mix is legal and is a picture that nobody has approved yet. M4A.0 goes through the mixes (section 10.5).

`tests/dimension-names.test.ts` asks every export of `2d` to end in `2D` and every export of `3d` to end in `3D`. It is extended in A-09 and A-21 to read the new entry points `core/render`, `3d/vintage` and `3d/modern`, and to fail on a public name that shadows a TypeScript global such as `Pick`. Shared names need a shared home. `Stage` is already on that test's short list of names that are the same in both, and keeps its name. *Changed by A21:* from A-33b the test asks for a suffix only where a name has both forms, and section 8.1 has the rule.

A game that imports only `/vintage` must not ship Modern shaders. A bundle test builds one game per look and fails if a shader name from the other look appears. Vintage and Modern never import each other.

Source size at the baseline: `3d` 8,792 lines, `vintage-3d` 2,839, `modern-3d` 3,860, together 15,491.

### 5.2 `module3D`

```ts
export type ModuleOptions3D = {
  looks: readonly LookDefinition3D[]
  /** An environment3D or scene3D id. */
  scene?: string
  /** A look3D id. The manifest's look3D is the default. */
  look?: string
  /** Added in A-25. */
  filters?: readonly ScreenFilter[]
  /** Added in A-24d. */
  nodes?: readonly RenderNode3D[]
  /** Added in A-24. A studio's own TSL modules, which a `shader` file names. Section 5.5. */
  shaders?: readonly ShaderSource[]
  /** Added in A-24c. Names that every shader may read, with their types. Section 5.3. */
  globalUniforms?: Readonly<Record<string, GlobalUniformType>>
  /** Runs after `onPrepare` and before the look draws. It may change what this frame draws. */
  beforeDraw3D?(draws: FrameDraws3D, renderer: Renderer): void
}
export declare function module3D(options: ModuleOptions3D): Module

/** What this frame is about to draw. */
export type FrameDraws3D = {
  readonly camera: CameraView3D
  readonly figures: readonly FigureDraw3D[]
}
export type FigureDraw3D = {
  readonly figure: string
  readonly layer: number
  readonly layerMask: number
  /** The object the game gave to `drawFigure3D`, to know its own draws again. */
  readonly tag?: object
  readonly regions: Uint8Array | undefined
  setColours(colours: Uint8Array): void
}
/** Adds a soft dark patch under a thing for this frame. Call it from `onPrepare`. */
export declare function drawContactPool3D(renderer: Renderer, pool: ContactPool3D): void
export type ContactPool3D = { position3D: Vector3D; radius: number; strength: number; aspect?: number }

/** What draws the light. A setting like the others. A studio's look may add a name. */
export type Lighting3D = 'plain' | 'retro' | 'physical' | (string & {})

/** The kind `look3D`. One flat list. No field is allowed or forbidden because of another one. */
export type LookSettings3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'look3D'
  /** The preset this file started from, such as `vintage` or `modern`. A label for people. Nothing is read through it. */
  preset: string
  lighting: Lighting3D
  /** An atmosphere3D id. */
  atmosphere: string
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  edges: boolean
  toneMap: 'none' | 'ACES' | 'AgX'
  /** The list of section 5.7. `grade` is one of its entries. */
  filters: readonly { id: string; name: string; settings: Json; on: boolean }[]
  /** For each quality level, what its passes do. The schema defaults are `qualityPresets3D`, so a file writes only the cells it changes. */
  passes: Readonly<Record<QualityLevel, PassSettings3D>>
  /** The scene is drawn on a grid with this many lines along the short side of the picture, and the screen pass scales it to the canvas. Left out or 0, it is drawn at the size of the canvas. */
  gridLines?: number
  /** False holds the camera still under temporal anti-aliasing. Left out, true. */
  jitter?: boolean
  /** Fades a thing through an ordered pattern of whole pixels in colour, depth and owner, in place of blending. Left out, false. */
  ditherFades?: boolean
  /** The share of the sky's light that a splat figure takes, from 0 to 1. Left out, 0. */
  splatSky?: number
  /** @deprecated Temporary, for the approved Vintage pictures. M4A.0 deletes it (section 5.6). */
  hybridScreen?: boolean
}
/** What the passes do at one quality level. Each line is changed alone, and only the device limits it. */
export type PassSettings3D = {
  /** Sun shadow cascades, from 0 to 4. */
  shadowCascades: number
  /** Metres that the first sun cascade covers. Each next one covers twice as much. */
  shadowReach: number
  /** How many lights have a shadow map of their own. Four of them share one layer of the shadow picture. */
  localShadows: number
  /** Pixels along one side of a shadow map. */
  shadowSize: 1024 | 2048
  /** Samples of the soft shadow filter. */
  shadowTaps: 4 | 9 | 16
  /** How many point lights the forward pass shades. They are the first ones of the scene, in its order. */
  lights: number
  /** Sorts the lights into cells with a compute pass before the forward pass. Off, every pixel tests every light. */
  clusteredLights: boolean
  /** Pixels along one side of the sky cube that reflections read. */
  skyCubeSize: 64 | 128 | 256
  /** Numbers that a probe of the light field holds for each colour. */
  lightFieldCoefficients: 4 | 9
  ambientOcclusion: 'off' | 'half' | 'full'
  /** Dims a reflection where the ambient occlusion of the frame before found a corner. */
  specularOcclusion: boolean
  /** Steps of the bloom chain. 0 is off. */
  bloom: number
  antiAliasing: 'off' | 'fast' | 'temporal'
  /** Colour pictures with 16 bits for each channel. */
  hdr: boolean
  /** Water as a pass of its own that bends what lies behind it. Off, water is one flat mesh of the forward pass. */
  refraction: boolean
  caustics: boolean
  /** How many waves the water pass adds up. */
  waves: number
  /** `bloom-histogram` counts the picture in the first step of the bloom chain, and its last step gives the result. */
  exposure: 'off' | 'areas' | 'reduction' | 'bloom-histogram'
  /** The most device pixels that the picture has for one CSS pixel. Left out, the cap that the shell gives the stage decides. */
  pixelRatio?: number
  /** A share of the screen's own pixels, or `dynamic`, which holds the frame time. */
  resolutionScale: number | 'dynamic'
  /** The smallest share that `dynamic` goes down to. */
  minimumScale: number
}
/** The four starting presets. They hold the numbers of today's four tiers, line for line, as the table below lists them. */
export declare const qualityPresets3D: Readonly<Record<QualityLevel, PassSettings3D>>
export type LoweredPass3D = {
  /** A line of `PassSettings3D`, or `lighting`, or the name of a node that the device left out. */
  readonly pass: keyof PassSettings3D | 'lighting' | (string & {})
  readonly from: number | boolean | string
  readonly to: number | boolean | string
  readonly reason: string
}

/** What a look function returns: nodes, shaders and one starting preset for the one graph. A studio can write one. */
export type LookDefinition3D = {
  readonly name: string
  /** The `lighting` whose forward node comes from here. */
  readonly lighting: Lighting3D
  /** The starting preset with this look's name, as a whole `look3D` value. */
  readonly start: LookSettings3D
  /** Sets each pass setting that this device cannot run to the value that it can, and says why. It never throws. */
  fit(gpu: GpuInfo, passes: PassSettings3D): { readonly passes: PassSettings3D; readonly lowered: readonly LoweredPass3D[] }
  /** The nodes that this look gives for these settings. None when another look draws the light and it has nothing else to add. */
  nodes(owner: RenderOwner, settings: LookSettings3D, passes: PassSettings3D): readonly RenderNode3D[]
  /** Turns a unified material into this look's uniforms and textures. */
  material(material: Material3D, owner: RenderOwner): MaterialBinding3D
}
/** A material as one look reads it. */
export type MaterialBinding3D = {
  readonly shader: ShaderSource
  readonly choice: ShaderChoice
  /** The uniform values, in the order in which the shader declares its `inputs`. */
  readonly values: Float32Array
  /** The fields that each drawn thing may set for itself, in the order of the instance block. Section 5.6. */
  readonly instanceUniforms: readonly string[]
  readonly textures: Readonly<Record<string, GpuTexture>>
  /** False when it must be drawn after everything solid. */
  readonly solid: boolean
}
/** Flat colour and depth, with no light. For tests and small fixtures. */
export declare function plainLook3D(): LookDefinition3D
/** In `@automataframework/3d/vintage` and `@automataframework/3d/modern`. */
export declare function vintageLook3D(): LookDefinition3D
export declare function modernLook3D(): LookDefinition3D

/** The scene file, and the two calls that place its things. `Scene3D` and `SceneChange3D` are today's types. */
export declare const scene3D: ContentKind<Scene3D>
/** Where the file puts a thing. An unknown name throws and lists the closest ones. */
export declare function placeOf3D(scene: DeepReadonly<Scene3D>, path: string): Vector3D
/** Changes a thing of the running scene. The change is saved with the game and never written to the file. */
export declare function changeObject3D(simulation: Simulation, path: string, change: SceneChange3D): void

export declare const render3D: RendererKey<Render3D>
export type Render3D = Stage & {
  setLook(change: string | Partial<LookSettings3D>): void
  look(): Readonly<LookSettings3D>
  /** What `fit` turned down for the level that runs now. `LookPort.lowered` shows the same list. */
  lowered(): readonly LoweredPass3D[]
  readTargets(): Promise<Targets3D>
}
/** Sets a value that `globalUniforms` declared. Call it from `onPrepare`. An unknown name throws and lists the known ones. */
export declare function setGlobalUniform3D(renderer: Renderer, name: string, value: number | readonly number[]): void
```

`module3D` registers the kinds that every 3D game needs (`scene3D`, `figure3D`, `sectors3D`, `look3D` and so on). The `kinds` option and `studioShell` exist today only to do that by hand. Like `module2D`, it imports its GPU code only in `openRenderer` (rule S22).

**`plainLook3D()` stays.** `packages/sample-3d` uses the plain look, `REVIEW.md` asks reviewers to check `plain` on every affected route, and `tests/examples-3d-shell.test.ts:70` expects the choice. It becomes a small look definition with one node. `R5-8`, which removes the old fixtures, decides about it later. `automataLook3D` and looks written as one shader string go away.

**The settings are flat (A12).** Today `LookSettings3D` is one of two types, `RetroLook3D` or `PhysicalLook3D`, and a setting of the other one throws a `RangeError` (*measured* in `look-settings/settings.ts`). That wall goes. Each field of today has one place in the flat file:

| Today | Whose it is today | In `look3D` |
| --- | --- | --- |
| `lighting` | Decides the type | `lighting`, a free choice |
| `mood` | Both | `atmosphere`, the id of an `atmosphere3D` file. The file holds every number of the mood, and its grade too (section 5.6). |
| `textures`, `textureFilter` | Both | The same two fields |
| `filter`, `grade` | Both | The entry `grade` in `filters`: the controls of the named preset, and then those of `grade`. It is laid over the grade of the atmosphere (section 5.6). |
| `lessMotion` | Both | Not in the file. It is the player's setting, and `ScreenFilter.safe` reads it (section 5.7). |
| `edges` | Retro only | `edges` |
| `bloom`, on or off | Retro only | `bloom` in `passes`, for each level. The retro light reads it as on or off: above 0 its screen pass draws its own halo, and at 0 it draws none (the list below). |
| `hybridScreen` | Retro only | `hybridScreen`, temporary (section 5.6) |
| `shadowCascades`, a number or `'tier'` | Physical only | `shadowCascades` in `passes`. `'tier'` is the number of the preset. |
| `resolutionScale` | Physical only | `resolutionScale` in `passes` |
| `toneMap` | Physical only | `toneMap`, with `none` for what the retro light does today |
| The native grid of 360 lines | Retro only, fixed in `nativeGrid3D` | `gridLines`: 360 in the `vintage` preset, and left out in `modern` |
| `ditherFades` | Retro only, an option of the look function | `ditherFades` |
| `splatSky` | Physical only, an option of the look function | `splatSky` |
| `film.jitter` | Physical only, set by the game for a frame | `jitter` |
| `bark`, a function from an owner to yes or no | Retro only, an option of the look function | Not in the file, because it names single draws. It is `bark` in `Placement3D` (used by `drawModel3D`, `drawBox3D`, `drawPlane3D`, `drawCapsule3D`) and `FigureOptions3D` (section 2.12). |

1. **A quality level is a starting preset.** `passes` holds one `PassSettings3D` for each of `low`, `medium`, `high` and `ultra`. The schema defaults are `qualityPresets3D`, so the file of the `modern` preset writes none of them, and `vintage` writes the cells where it differs. An author changes one cell, such as bloom on `low`, and everything else stays. A changed preset counts as a format change, because files rely on it (section 4.5). **A node gets its numbers from `passes` and from nowhere else.** `nodes()` is given no level, and the table below gives every number of today's tiers its line. `modernTiers3D` keeps only its budgets (section 5.9).
2. **Nothing is refused because of another setting.** When a pass reads a picture that no node in the graph writes, the graph leaves that pass out and the trace says which input was missing. When no node reads a setting, the setting does nothing and the trace lists it as unread. Neither is an error in a file. `automata check` reports both as notes, so an author sees why a setting shows nothing. A note is written for a cell that a file sets itself, and never for a default of `qualityPresets3D`, so a preset is silent.
3. **Only the device limits a setting.** `fit` turns down what the device cannot run and gives the reason, such as "ambient occlusion needs WebGPU". The file keeps its value, so the same file gives more on a better device. `Render3D.lowered` and `LookPort.lowered` show the list, and the shell prints it beside the setting. A level is in `LookPort.qualities()` when `fit` turns down nothing in its preset. With the `modern` preset on WebGL2 that is `low` alone, as today (A4). Before A14 the physical light had only the programs of the `low` column there. One TSL source could now build more for WebGL2. No phone has measured that, so A4 stands through Gate A as a rule of the look, and M4A.0 asks again with numbers (section 10.5). So on WebGL2 `fit` of `modernLook3D()` sets each line that differs from the `low` value of `qualityPresets3D` to that value, whether the file asks for more or for less, and gives A4 as the reason. `shadowReach` shows why "more" is not the test: `medium` holds 8 and `low` holds 16, and the one cascade of WebGL2 covers 16 metres, as `forward-lights/lights.ts:15` works it out for the tier `low` today. `clusteredLights` is another such line: the compute pass `light-clusters` leaves the graph, the forward pass tests every light, and nothing is refused. Three lines are kept as the file has them, because they are sizes and no program depends on them: `pixelRatio`, `resolutionScale` and `minimumScale`.
4. **Two names are kept for later passes.** `reflections` and `motionBlur` will be lines of `PassSettings3D` when M4B.2 and M4B.6 make their passes. No file may use them before that.
5. **The proof.** Through Gate A the two presets at each level hold today's numbers, so they give the approved looks. Until A-24d that means the frames of A-01, bit for bit. From A-24d it means the record that rule P3 accepted (section 1.3). A-24b adds one test of a mix for each direction: the retro light with a pass that only the physical preset turns on, and the physical light with `edges`. Each must build a graph, draw, and name in its trace what was left out. Their pictures are not approved pictures. A-24b also changes each line of `PassSettings3D` alone and sees what the last column of the table below names for that line. It sets `gridLines`, `jitter`, `ditherFades` and `splatSky` alone too, and sees the size of the scene targets, the jitter of the projection, the blend state of a faded draw, and one number of the splat block.
6. **A `lighting` that no look of `looks` draws is turned down like a pass.** A game that imports only `/vintage` may still be given a `look3D` file with `lighting: 'physical'`, from a shared project or through `setLook`. In the step that calls `fit`, `module3D` then draws with the first look of `looks`. `lowered` gets one entry with `pass: 'lighting'`, the value of the file in `from`, the `lighting` of that look in `to`, and a reason such as `No look of this game draws the physical light. Add modernLook3D() to looks.` Nothing throws and nothing is hidden: the file keeps its value, `Render3D.look()` still returns it, and in development the console prints the reason once. The entry belongs to no level, so `qualities()` is worked out from the passes of the look that draws. A-24a makes the fall-back, and A-24b puts it into `lowered`. This takes the place of `RST-113` of the companion spec. `looks` with no look at all is an error when the plan is built, because nothing can draw.

**Every number of a tier has one home (measured at `65cf8ee4`).** `modern-3d/src/features/tier-table/table.ts` gives each of its four tiers 55 fields. The drawing code reads 16 of them. It also tests the name of the tier in `irradiance-volumes/pipeline.ts:61`, `:74` and `:78`, in `forward-lights/lights.ts:15`, and in the pass lists of `render-graph/graph.ts`, which A-23 replaces. After A-24d each of these is a line of `PassSettings3D`, or follows from one by a rule that stands here. No node tests the name of a level, and no node reads `modernTiers3D`. The paths in the table are in `modern-3d/src/features`.

| Line | `low` | `medium` | `high` | `ultra` | Read today | What a test sees when the line changes |
| --- | --- | --- | --- | --- | --- | --- |
| `shadowCascades` | 1 | 2 | 3 | 4 | `cascades`, `forward-lights/lights.ts:10` | The count of `shadow-cascade` nodes |
| `shadowReach` | 16 | 8 | 8 | 8 | The test for `low` in `forward-lights/lights.ts:15` | The cascade matrices |
| `localShadows` | 0 | 0 | 4 | 8 | `forward-lights/lights.ts:28` | The local shadow passes, and the layers of the shadow picture |
| `shadowSize` | 1024 | 1024 | 2048 | 2048 | `shadow-cascades/gl.ts:18`, `shadow-cascades/gpu.ts:27` | The size of the shadow picture |
| `shadowTaps` | 4 | 9 | 16 | 16 | `pcf`, `forward-lights/lights.ts:23` | One number of the light block |
| `lights` | 4 | 16 | 64 | 256 | `forward-lights/lights.ts:16` and `:27`, `shadow-cascades/gpu.ts:50` | The text of the forward program, and the size of the light block |
| `clusteredLights` | no | yes | yes | yes | `clustered`, `light-clusters/grid.ts:21` | The node `light-clusters` |
| `skyCubeSize` | 64 | 128 | 256 | 256 | `cubeSize`, `forward-lights/lights.ts:22`, `shadow-cascades/gpu.ts:39` | The size of the sky cube |
| `lightFieldCoefficients` | 4 | 9 | 9 | 9 | The test for `low` in `irradiance-volumes/pipeline.ts:74` | The size of the data of the light field |
| `ambientOcclusion` | off | off | half | full | `gtao`, `temporal-aa/post.ts:35` | The node `ambient-occlusion`, and the size of its picture |
| `specularOcclusion` | no | no | yes | yes | `shadow-cascades/gpu.ts:50` | The text of the forward program |
| `bloom` | 0 | 3 | 4 | 6 | `temporal-aa/post.ts:36` | The count of `bloom-down` and `bloom-up` nodes |
| `antiAliasing` | fast | temporal | temporal | temporal | `fxaa` and `taa`, by the test of `hdr` in `temporal-aa/post.ts:23` | The node `temporal-aa`, or the smoothing in `present` |
| `hdr` | no | yes | yes | yes | `colour`, `irradiance-volumes/pipeline.ts:61` | The format of the colour picture |
| `refraction` | no | yes | yes | yes | The test for `low` in `irradiance-volumes/pipeline.ts:78` | The node `clear-and-water`, or one more draw in `forward` |
| `caustics` | no | no | yes | yes | `temporal-aa/post.ts:60` | The text of the water program |
| `waves` | 2 | 4 | 6 | 8 | `temporal-aa/post.ts:61` | The text of the water program |
| `exposure` | areas | reduction | bloom-histogram | bloom-histogram | `bloom/chain.ts:29`, `temporal-aa/frame.ts:12-19` | The node `exposure`, or the buffer of the histogram |
| `pixelRatio` | left out | left out | left out | left out | `packages/examples-3d/modern/src/main.ts:109` and `:112` alone, with 1.5, 2, 2 and 2.5 from the tier table | The size of the canvas in pixels |
| `resolutionScale` | dynamic | dynamic | dynamic | dynamic | `dynamic-resolution/scale.ts:62` | The size of the targets |
| `minimumScale` | 0.67 | 0.67 | 0.67 | 0.75 | `dynamic-resolution/scale.ts:23` | The smallest targets that `dynamic` reaches with a slow clock that the test injects |

- **Five things follow from a line and are no line themselves.** The format of the colour picture follows from `hdr`, and so does the tone map inside the forward program when no picture has 16 bits (`colour`, `surfaceToneMap`). The layers that the shadow picture has for local shadows are `localShadows` divided by 4 and rounded up (`atlases`, `shadow-cascades/gpu.ts:28`). The camera jitter is on when three things hold: `antiAliasing === 'temporal' && !lessMotion && jitter !== false`. Today `temporal-aa/frame.ts:22` tests `hdr && !film.lessMotion && film.jitter !== false`, and `hdr` and `temporal` are on in the same three columns. `lessMotion` is the player's setting, and `jitter` is the field of the look. `examples-3d/modern` holds the camera still for its still view by day (`packages/examples-3d/modern/src/main.ts:81`), so it calls `setLook({ jitter })` when that changes. The velocity picture and the pose history are written when a node of the graph reads them (`motion`). Which levels a device offers follows from `fit` (`webgpuRequired`, `modernTier3D`).
- **Water on Low.** The pond is one mesh command of the forward pass when `refraction` is off, with the two waves that its own shader holds (`pbr-surface/scene.ts:76`, `water-low/pond.ts`). So `waves` is read by the water pass alone.
- **The exposure line names the way.** Today `bloom/chain.ts:29` counts a histogram when the bloom chain has more than three steps, and meters with one small picture when it has fewer. The tier table calls the first way `bloom-histogram` on High and `histogram` on Ultra, and both run the same code. So the line has one name for it, and a node reads the line in place of the count of steps. **The meter of the air sets the exposure, at every level.** `Atmosphere3D.meter` is the lux that `temporal-aa/frame.ts:16` gives to the exposure by areas, for `areas`, `reduction` and `bloom-histogram` alike, and `frame.ts:23` sets a flag that says so. With the flag the composite multiplies by 1 in place of the measured light (`temporal-aa/post.ts:48`). The pass that the line names, the node `exposure` or the histogram in the bloom chain, still runs as the line says, because the pass order of A-01 has it. Its result changes no pixel. Every `atmosphere3D` file has a `meter`, so this holds for every look that a file makes. `off` is the one value that reads no meter: the exposure is 1, and no pass measures.
- **What goes and what stays in `modernTiers3D`.** A-24b deletes `quality` and the 19 fields that are equal in all four tiers and that no code reads: `lightmaps`, `bentSky`, `physicalSun`, `analyticSky`, `lumens`, `cascadeBlending`, `bakedAO`, `contactShadows`, `fresnel`, `multiScatterGGX`, `normalMaps`, `heightFog`, `toneMapping`, `dynamicResolution`, `skinning`, `cloth`, `secondaryMotion`, `renderGraph` and `timing`. Ten budgets stay, and nothing reads one while it draws: `passes`, `smaller`, `compute`, `triangles`, `draws`, `figures`, `textureMB`, `gpuMB`, `heapMB` and `gpuMilliseconds`. `lights` and `pixelRatio` were counted among the budgets. The forward pass reads `lights` for every frame, so it is a line with the same numbers. One example alone reads `pixelRatio`, so it is a line that the presets leave out (the next point but one).
- **The one place that knows the name of a level.** `module3D` picks the cell of `passes` for the level that runs. When the picture is too slow at `minimumScale`, it goes to the next level down and at last to Vintage, in the order of section 5.9 (`dynamic-resolution/scale.ts:32-37` today).
- **One cap sizes the canvas, and the line of the look comes before the shell's.** The canvas has `Math.min(devicePixelRatio, cap)` device pixels for one CSS pixel, as `3d/src/features/stage/stage.ts:105` works it out today. `cap` is the `pixelRatio` cell of the level that runs, when the look has one. When the cell is left out, `cap` is the number that the shell gave to `Stage.limitPixelRatio`. That number follows the graphics level of the shell, which is the player's choice or Auto: 1 for `low`, 1.5 for `medium`, and no cap for `high` and `ultra` (`pixelRatioCap`, `packages/shell/src/features/stage-open/open.ts:41`). The two are never joined, so a cell of 1.5 on `low` gives 1.5 and not 1. `qualityPresets3D` leaves the line out at all four levels, and so do the files of `vintage` and `modern`. The tier table's caps reach a canvas in one example alone today (`1.5`, `2` and `2`, because `modernTier3D` returns `low`, `medium` or `high`, with `2.5` kept in the `ultra` cell), which puts them in the place of the shell's number (`packages/examples-3d/modern/src/main.ts:109` and `:112`). That example sets the four cells in both of its looks, and 1.5 in all four on WebGL2, where its wrapper names the tier `low` at every level. Every other game keeps the shell's cap, so every canvas of A-01 keeps its size.
- **What the `vintage` preset writes.** `/vintage` reads no quality number today (measured: no line of `vintage-3d/src` names one), so its four levels are equal. Its file sets `gridLines: 360`. It sets `bloom: 1` at each level, for `bloom: true` of `vintageDefaults3D`. It writes no `pixelRatio`, so the shell's cap sizes its canvas, as today. Beyond these it sets, for each level, every line whose default would bring a pass into the graph that the Vintage pictures of A-01 do not have when both looks are in `looks`. A-24d takes that list from the pass order that A-01 recorded for Vintage. The frames of `examples-3d/looks`, which holds both looks, prove it.
- **`bloom` and the retro light.** The retro light has no bloom chain. Its screen pass draws a halo of its own, and one flag turns it on (`vintage-3d/src/features/hybrid-screen/screen.ts:20` and `:27`). So with `lighting: 'retro'` any `bloom` above 0 sets that flag and 0 clears it, and the number of steps is not read. No `bloom-down` and no `bloom-up` node joins the graph: both belong to the physical light and read its colour picture of 16 bits. The count in the table above is that of the physical light.
- **`gridLines` is a size of the look and no line of a level.** `module3D` reads it when it sizes the scene targets: `scale = gridLines / Math.min(width, height)`, and each side of the canvas times `scale`, rounded. That is `nativeGrid3D` with its 360 as a field (`vintage-3d/src/features/settings/settings.ts:4`). The canvas keeps its own size, and the screen pass of the look scales the picture up to it. With a grid, `resolutionScale` and `minimumScale` are read by nobody, and the trace says so. Left out or 0, the targets have the size of the canvas times `resolutionScale`, as the physical light draws today. So the physical light on the grid of 360 lines is one file, `lighting: 'physical'` with `gridLines: 360`, and no later unit needs a new setting for it.
- **No line for `effectQuality3D`.** No renderer reads that table (measured: its only users are the export in `3d/src/scene.ts:32` and its own test). A line that nothing reads could not pass the test of A-24b, so `PassSettings3D` has none, and A-24b deletes the table with its test case. A line for how rich rain or reflections are comes with the first node that reads one, as `reflections` and `motionBlur` do.

**Two hooks keep existing games working.** `examples-3d/seams` wraps `FramePipeline3D.draw` today to recolour figure batches. It moves to `beforeDraw3D`. The 3D starter and others change contact shadows each frame through `vintage.update({ contactPools })`. They call `drawContactPool3D` for each pool.

**Four options of today's look functions keep their pictures.** Each is in the table of settings above. `ditherFades` is `ditherFades` of `VintageSettings3D`, which only the retro light reads (`vintage-3d/src/features/transparency/order.ts:55`, `figure-splats/splats.ts:129`). `splatSky` is `splatSky` of `ModernSettings3D`, which only the physical light reads (`modern-3d/src/features/skinned-splats/splats.ts:162`). `jitter` is `film.jitter`. All three are fields of `LookSettings3D`, like `gridLines`. `bark` is a function from an owner to yes or no today (`vintage-3d/src/features/figure-shaders/mesh.ts:41`), and no file can hold a function. It becomes `bark` in `Placement3D` (and `FigureOptions3D`), and the game gives it with `drawModel3D` for each trunk (`packages/examples-3d/orbit/src/room.ts:61` and `:74`). `examples-3d/orbit` is the one game that sets `ditherFades`, `bark` and `splatSky`, the last one to 0.18. These four fields and `gridLines` are optional and they stay, and none is a shim. A light that does not read one lists it as unread (point 2).

**How A-10 can land before the graph exists.** The types of this section need units that come later: `ProgramManager` and `RenderOwner` (A-21), `RenderNode3D` (A-23), `Material3D` (A-24), and `ScreenFilter` (A-25). So the options grow, and each step compiles by itself.

| Unit | `ModuleOptions3D` | `LookDefinition3D` |
| --- | --- | --- |
| A-10 | `looks`, `scene`, `look`, `beforeDraw3D` | Opaque: `{ readonly name: string }` and a private brand. Only the three look functions can make one. |
| A-24a | No change | Still opaque. The `look3D` and `atmosphere3D` files exist, flat from their first day, and the look inside reads them. |
| A-24d | and `nodes` | The full type above, so a studio can write a look |
| A-24b | No change | `fit` gives its reasons, and `Render3D.lowered` shows them |
| A-25 | and `filters` | No change |
| A-24c | and `globalUniforms` | No change |

Until A-24d each look is still a `FramePipeline3D` inside. A private `LookAdapter3D` in `module3D` wraps it. From A-24a the adapter hands that inside the numbers of the `look3D` and `atmosphere3D` files, in the two settings types that it reads today. A-24d replaces the inside and deletes the adapter, `FramePipeline3D` and the two types. Every step only adds, so no game changes twice.

**Build beside, then move once (A14).** Until A-24d that inside also still draws on the framework's own GPU layer, the folders `gpu`, `gpu-webgl2` and `gpu-webgpu` of `packages/3d/src`. A-21 to A-24 build the TSL modules, the figure drawing, the graph and the materials beside it, on the render owner, and prove each with fixtures. A-24a then puts the looks and the atmospheres into files while the old renderer still draws, so every number of a file is proved against the frames of A-01, bit for bit, before one picture may move. A-24d then moves the plain look, Vintage and Modern in one unit and deletes the GPU layer. It cannot move one look at a time: the looks of a game share one canvas, and a player may switch between them in one sitting. That is the one unit where every 3D picture is recorded again, by rule P3.

### 5.3 The render owner

```ts
export type GpuInfo = {
  readonly api: 'webgpu' | 'webgl2'
  readonly name: string
  readonly limits: { maxTextureSize: number; maxColourTargets: number; storageBuffers: number }
  readonly features: ReadonlySet<string>
}
export type RenderOwnerOptions = {
  /** A test, or a player's own setting, asks for WebGL2. Left out, WebGPU is used where the browser has it. */
  readonly api?: 'webgl2'
}
/** Opens the `three` renderer of a canvas. Asking again for the same canvas gives the same object. */
export declare function openRenderOwner(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  options?: RenderOwnerOptions,
): Promise<RenderOwner>
export type RenderOwner = {
  readonly gpu: GpuInfo
  /** The `WebGPURenderer` of `three` itself. A node that needs what this type does not offer uses it, and needs no fork. */
  readonly renderer: WebGPURenderer
  readonly programs: ProgramManager
  readonly targets: TargetSet
  /** Added in A-24c. */
  readonly globalUniforms: GlobalUniforms
  buffer(name: string, use: 'vertex' | 'index' | 'instance' | 'storage', data: ArrayBufferView<ArrayBuffer>): GpuBuffer
  texture(name: string, description: TextureDescription): GpuTexture
  renderTexture(name: string, description: RenderTextureDescription): RenderTexture
  /** Reads a picture back, top row first on both backends. This is the one place that flips a row order. */
  read(texture: GpuTexture): Promise<Uint8Array>
  bytes(): { textures: number; buffers: number }
  /** The run is over (section 2.8). It clears what belongs to the run. The renderer, its context and the loaded pictures and buffers stay for the next run on the canvas. */
  shutdown(): void
  /** The last use of the canvas. It awaits `dispose()` of the renderer and then, on WebGL2, gives the context back with `WEBGL_lose_context`. The canvas cannot be opened again. */
  destroy(): Promise<void>
}

/** The formats that the looks use today. A node that wants another one asks `renderer`. */
export type TextureFormat =
  | 'rgba8unorm' | 'rgba16float' | 'rg16float' | 'rgba32float' | 'depth24plus' | 'depth32float'
  /** Depth with a stencil part. Only a graph with a stencil user asks for it (section 5.4). */
  | 'depth24plus-stencil8'
export type TextureDescription = {
  readonly width: number
  readonly height: number
  readonly format: TextureFormat
  readonly shape?: 'flat' | 'cube' | 'array'
  /** For `array`. A cube always has 6. */
  readonly layers?: number
  /** 1 when left out. */
  readonly mipLevels?: number
  readonly use: readonly ('read' | 'target' | 'storage' | 'copy')[]
  readonly filter?: 'linear' | 'nearest'
  readonly wrap?: 'clamp' | 'repeat'
}
export type GpuTexture = {
  readonly name: string
  readonly description: TextureDescription
  readonly bytes: number
  /** The texture of `three`, for a TSL function to sample. */
  readonly texture: Texture
  write(pixels: ArrayBufferView<ArrayBuffer> | ImageBitmap, place?: { layer?: number; mipLevel?: number }): void
  destroy(): void
}
export type GpuBuffer = {
  readonly name: string
  readonly use: 'vertex' | 'index' | 'instance' | 'storage'
  readonly bytes: number
  /** The attribute of `three`, for a geometry to use. */
  readonly attribute: BufferAttribute
  write(data: ArrayBufferView<ArrayBuffer>, atByte?: number): void
  destroy(): void
}
/** The pictures of one view, by name. All follow its size. */
export type TargetSet = {
  readonly width: number
  readonly height: number
  /** `scale` is a share of the view's size. `history` also keeps the picture of the frame before. */
  add(name: string, options: { format: TextureFormat; scale?: number; history?: boolean; storage?: boolean }): void
  get(name: string): GpuTexture
  /** Undefined in the first frame, after a resize and after a camera cut. */
  previous(name: string): GpuTexture | undefined
  /** Forgets every earlier frame. */
  forget(): void
  resize(width: number, height: number): void
  destroy(): void
}
export type GlobalUniformType = 'f32' | 'vec2' | 'vec3' | 'vec4'
/** Values that every shader may read by one name, such as the wind, the time of day or the player's place. */
export type GlobalUniforms = {
  /** Before the first program is made. A second declaration with another type is an error that names both. */
  declare(name: string, type: GlobalUniformType): void
  /** At any time. The values of a frame go out once, before its first pass. */
  set(name: string, value: number | readonly number[]): void
  readonly names: readonly string[]
}
```

`WebGPURenderer`, `Texture` and `BufferAttribute` are types of `three/webgpu`. With `Node` and `NodeMaterial` in section 5.5 they are the only types of the library in a public contract of `core/render`.

**The render owner is thin.** `three` makes and frees the GPU objects, chooses the backend and builds the shaders. The render owner gives each object a name, counts bytes, flips a readback once and ends everything in one place. The copied helpers of today have no successor: `resources3D`, `buffer3D`, `targetTextures3D`, `gpuPipeline3D`, `glPipeline3D`, `gpuDraw3D`, `glDraw3D` and `pipeline3D` leave with the GPU layer in A-24d. `readTexture3D` and `glRead3D` become `read`, and `unpackDepth3D` gets its one copy here. `renderer` stays in reach, because a node that needs the library itself should not need a fork. The first drafts also planned `wrapTexture`, so that a pass could read a picture that PixiJS made. No second library owns a picture now, so it is gone.

**One render owner for a canvas (S29).** `openRenderOwner` keeps what it opened by canvas. `module2D` and `module3D` in one game therefore draw with one renderer into one picture. The render owner lives as long as its canvas is used: a second run and a second game on the same canvas get the same one.

**The backend is the library's choice.** The render owner asks for WebGPU, and `three` goes on in WebGL2 where the browser has none. `gpu.api` says which one runs, and `fit` and the capability table of section 5.9 read it. The classic `WebGLRenderer` is never loaded (A14).

**Ending cleanly, in two ways.** The two calls have the meanings of section 2.8, and they never stand in for each other.

- *`shutdown` is for a canvas that is used again.* The run is over. The render owner clears what belongs to the run and calls nothing of the library that could end a context. `openRenderOwner` then gives the same render owner for that canvas.
- *`destroy` is the last use of a canvas.* `dispose()` of `three` frees its buffers, textures and programs, and on WebGPU it destroys the device. On WebGL2 it leaves the context open when the caller gave the canvas, and a browser allows 16 contexts and then drops the oldest. So `destroy` awaits `dispose()` and then calls `loseContext()` of `WEBGL_lose_context`, in that order. `dispose()` is asynchronous, and a context that is lost while it still runs leaves it half done. After that the canvas is spent: `openRenderOwner` refuses it with an error that says so and names this rule.
- *`Renderer.destroy()` stays synchronous, and `RenderOwner.destroy()` is asynchronous.* `Renderer.destroy()` of section 2.2 returns nothing, as section 2.8 says. It marks the canvas as spent at once, so `openRenderOwner` refuses it from that moment, starts `RenderOwner.destroy()` and returns. It attaches a handler to that promise. A late rejection is caught there and reported once through `console.error`, so it never becomes an unhandled rejection. `RenderOwner.destroy()` gives the same promise each time it is called. A test or a teardown that must know the end awaits it and sees the rejection itself.
- *A lost context does not come back by itself.* The audit of this amendment opened one canvas again after `dispose()` and `loseContext()`, and the second and the third open threw. With `dispose()` alone the same canvas opened three times. So no path of the framework loses a context and then draws on its canvas. A-21 keeps the second measurement as a test of the library: `dispose()` alone, then a new renderer on the same canvas, three times. A later unit that must close a renderer and keep its canvas then knows which call is safe.

A test of A-21 runs on each backend. It opens and destroys 40 render owners, each on a new canvas, counts under the library and finds no buffer, no texture, no program, no device and no context left. It runs 40 runs on one canvas, each ended by `shutdown`, gets the same render owner each time, and finds the counts after the last run equal to those after the first. And it opens a canvas after `destroy` and gets the error. The spike measured the first of these (section 3.11).

**Extensions on WebGL2 (`K16`, `RST-85`).** `K16` of the companion spec says that WebGL2 runs with no extension, and `RST-85` is its test. The WebGL2 backend of `three` cannot keep that rule. When it starts it asks the context for twelve extensions (`WebGLBackend.js` of the pinned source): `EXT_color_buffer_float`, `WEBGL_clip_cull_distance`, `OES_texture_float_linear`, `EXT_color_buffer_half_float`, `WEBGL_multisampled_render_to_texture`, `WEBGL_render_shared_exponent`, `WEBGL_multi_draw`, `OVR_multiview2`, `EXT_clip_control`, `EXT_disjoint_timer_query_webgl2`, `KHR_parallel_shader_compile` and `OES_draw_buffers_indexed`. The framework cannot stop that without a fork. **So the owner answers one question in A-21, together with the dependency (`[!]`, section 10.6): does `K16` bind the library?** This spec plans for the answer that A14 implies. `K16` goes on binding the framework's own code, and the library may ask for the names of one recorded list. If the owner says that `K16` binds the library too, A14 cannot stand as it is, and the renderer question goes back to the owner. A-21 does not merge before the answer. This is what holds after a yes:

- *The framework's own code asks for one extension,* `WEBGL_lose_context` in `destroy`. The two searches of `RST-85` stay as they are: `packages/3d/tests/architecture.test.ts` finds no `getExtension` in the source of `3d`, and `tests/package-boundaries.test.ts` finds none in a look. A-21 adds the same search over `core/src/render`, with that one name allowed.
- *The library's list is recorded.* A-21 writes one test helper that wraps `getExtension`. It lets thirteen names through and throws on any other: the twelve that the library asks for when it starts, and `WEBGL_lose_context`, which `destroy` asks for and which the library also asks for when it made the canvas itself. The list is a committed file, made from the pinned library on the reference setups. A new version of `three` that asks for one more name fails until its own pull request records it.
- *The companion spec is brought into line by A-21, after the yes.* `docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md` says in many places that WebGL2 turns on no extension: in its table of backends, in the rows and notes that name `K16`, in its text on warm pipelines, which names `KHR_parallel_shader_compile`, and in tests such as `RST-23`, `RST-50` and `RST-85`. A change to two of them would leave the others in conflict. So once the owner has answered yes, A-21 adds one overriding note at `K16` in that file, in the same pull request, and updates the `K16` row of its decisions and its note on pipeline pre-warming so that both point to it. The note says this: every line of that spec that says WebGL2 turns on no extension binds the framework's own code only, the lines of `RST-23` and `RST-50` and the lines on `KHR_parallel_shader_compile` among them. None of them binds the list that `three` asks for when it starts, which the recorded list above holds. This amendment does not touch that file.
- *No picture of today needs an extension.* Today's WebGL2 pictures are drawn with none. So A-21 also runs its fixtures with every name answered by `null`, as a browser without them would answer, and a picture that changes then is a defect of the unit.
- *Seven harnesses throw on every call today, and each changes to the helper in the unit that first draws its page through `three`.* A-22a changes `tests/looks/bone-rows.ts`, for its run on the new figure module. A-24d changes the other six: `tests/looks/look-browser.ts`, `packages/3d/tests/features/page.ts`, `packages/3d/tests/features/frame-pipeline/browser.ts`, `packages/3d/tests/vintage/browser.ts`, `packages/3d/tests/vintage/lighting-browser.ts` and `packages/examples-3d/modern/tests/modern.spec.ts`. Four more tests record the names and expect an empty list, and they come to expect the recorded list: `packages/3d/tests/features/figures/browser.ts` in A-22a, and `packages/3d/tests/features/fade.spec.ts`, `packages/3d/tests/journeys/baked-figure.spec.ts` and `packages/examples-3d/figure/tests/figure.spec.ts` in A-24d. Until its unit, each of them still runs on the old pipeline and still allows no extension at all.

**Reading a picture back.** A target comes back bottom row first on WebGL2 and top row first on WebGPU. `read` flips once and always gives the top row first. No test, capture or pick flips by itself, and a search holds that.

**Bytes.** `three` counts objects and not bytes. `bytes()` is the render owner's own sum: each texture and target from its description, each buffer from its data. What the library makes for itself inside, such as the map of a shadow light, is counted from the size that the node asked for. A-21 says in its report what the sum leaves out, and the budgets of section 5.9 are read against it.

**Colour: the library converts nothing.** `three` manages colour by default. It turns a texture that is marked as sRGB into linear light when a shader reads it, and it turns the picture back at the output. For that last step it draws into a hidden linear target first, as `needsFrameBufferTarget` of the pinned source says. The framework's pictures want neither. 2D blends in display values (section 3.2). The 3D looks go from a colour to linear light and back by their own arithmetic, with numbers that rule P1 keeps. So the render owner sets four things once, and a test holds each:

- `ColorManagement.enabled` of the library is off. With it on, the library converts every colour that is given as a hex number or a name, apart from any texture and any output. The audit of this amendment gave a mid-grey tint as `0x808080` with the three settings below in place, and it read back as 55. With the switch off it reads 128, and white at half opacity over black still reads 128. The tint of a 2D shape is such a colour (`packages/2d/src/draw/shapes.ts:40`). The switch belongs to the whole library and not to one renderer, so the render owner sets it before it opens the first renderer, and a search finds no other place that sets it.
- No tone mapping and no dithering of the library's own.
- The output colour space is the working colour space of the library. Nothing is then converted at the end, and no hidden target is made. A `RenderPipeline` of the graph runs with `outputColorTransform` off for the same reason.
- Every texture that the render owner makes carries no colour space, so its bytes reach a shader as they are. `TextureDescription` therefore has no field for one, and a search finds no `SRGBColorSpace` in the packages.

A test draws every colour of a palette atlas and reads the same bytes back. A second one draws white at half opacity over black and reads a value from 110 to 145, where the library's default gave 188. A third one gives a mid-grey tint as the hex number `0x808080` and reads 128. Where 2D and 3D share a picture, rule S29 of section 5.1 says which values it holds.

**Targets.** The shared set stays what it is now: colour (`rgba8unorm` or `rgba16float`), depth and `owner`. An owner id is a whole number up to 65,535, as before, and one above that is an error with the object's name. It no longer lives in an integer target. Through `three` an `r16uint` target fails on WebGL2: the first frame is right, and the next clear raises `INVALID_OPERATION`. So the id is packed into two 8-bit channels of an `rgba8unorm` target, the low byte in red and the high byte in green. `Targets3D` keeps its `Uint16Array` and unpacks on read. One uniform on the renderer gives each object its id, so no material has to know about picking. The target is never filtered. A test draws the ids 1, 255, 256, 4097 and 65,535, reads each back on both backends, and shows that the main frame has equal bytes before and after a pick.

**A draw that blends writes nothing to `owner`.** That is the rule of today: the old pipelines give the owner target a write mask of zero for such a draw (`modern/surface/draw.ts:106`, `vintage/scene/draw.ts:160`). Through `three` a mask cannot hold it on WebGL2. Where the browser lacks `OES_draw_buffers_indexed`, the library blends every target of a pass with the blending of the material, and a half-clear thing would mix its id into the id behind it. So the pass holds the rule, and no device has to: a scene pass with the output `owner` takes only draws that do not blend. Clear and additive things are drawn by a pass without that output, over the same colour and depth (section 5.4), and a graph that gives `owner` to a pass of clear draws is refused when it is built. The owner target then keeps the id of the solid thing behind them. A fade by ordered coverage does not blend, so it writes its id as today. A test draws a half-clear thing and an additive thing with one id in front of a solid thing with another, and reads the id of the solid one. It runs on WebGPU, on WebGL2, and on WebGL2 with that extension hidden from the library.

**Global values (A13, unit A-24c).** Grass, flags, water and cloth all want the same wind. Today each material would need its own copy of the number, and each copy would have to be set. `globalUniforms` holds such a value once. A game declares the names in `module3D({ globalUniforms: { wind: 'vec3' } })` and sets them with `setGlobalUniform3D`. A TSL module reads one through `globals('wind')` of its build context (section 5.5), which gives the one uniform node of that name. The nodes are made from the declared names, in the order in which they were declared, before any program is built. Only a module that asks can see one, so no existing program changes. A value is presentation: no tick reads it, and a game that sets one from the simulation does so in `onPrepare`. The type lives in `core/render`, so the shader of a sprite and a screen filter of a 2D game can read the same values.

```ts
export type RenderTextureDescription = {
  width: number
  height: number
  colour: 'rgba8unorm' | 'rgba16float'
  depth?: boolean
  owner?: boolean
}
/** An off-screen target: a mirror, a security screen, a portrait, an editor thumbnail. */
export type RenderTexture = {
  readonly name: string
  readonly width: number
  readonly height: number
  /** Can be used as a material map from the next frame on. */
  readonly texture: GpuTexture
  read(): Promise<Uint8Array>
  destroy(): void
}
/** In `3d`: makes a picture to draw into, for a game that never sees the `RenderOwner`. Whoever makes it calls `destroy`. */
export declare function createRenderTexture3D(
  renderer: Renderer,
  name: string,
  description: RenderTextureDescription,
): RenderTexture
/** In `3d`: draws the scene from another camera into a texture. */
export declare function renderView3D(renderer: Renderer, into: RenderTexture, view: SecondView3D): void
export type SecondView3D = {
  readonly camera: CameraView3D
  readonly look?: string
  readonly filters?: readonly ScreenFilter[]
  /** Leaves out everything above this height, in metres. A floor plan needs it. */
  readonly cutAt?: number
}
```

**Each view has its own memory of earlier frames.** Temporal AA, exposure and motion vectors read the frame before. If two views shared that, one would smear into the other. So each `RenderTexture` that `renderView3D` draws into gets its own `TargetSet`, its own last camera and its own exposure value, kept with the texture and freed with it. The main picture has the same three. What does not depend on a camera is drawn once for the frame and shared: poses, uploads and the static shadow maps. A cascade depends on the camera, so each view has its own.

- A test draws the main view alone, and then again with two other views that show something else. The main picture is equal bit for bit, over 30 frames. Each other view equals the same view drawn alone.
- `cutAt` is a shader feature, `CUT_ABOVE`. The scene is drawn without the parts above the height, also in the depth and `owner` pictures, so a click in a plan never hits the ceiling. Shadows still come from the whole scene.

### 5.4 Nodes and the graph

```ts
/** In `core`, because the simulation, 2D and 3D all use it. */
export type Projection =
  /** `fieldOfView` is in degrees, from top to bottom. */
  | { type: 'perspective'; fieldOfView: number }
  /** `height` is how much of the world is shown from top to bottom, in world units. Pixels in 2D, metres in 3D. */
  | { type: 'orthographic'; height: number }
/** What a frame is drawn from. Worked out from the saved camera, which holds a running blend too. The renderer adds shake and `tickProgress`. */
export type CameraView3D = {
  readonly position3D: Vector3D
  readonly target3D: Vector3D
  readonly up3D?: Vector3D
  readonly projection: Projection
  readonly near: number
  readonly far: number
}

/** What every frame knows. 2D and 3D add their own fields. */
export type FrameView = {
  readonly tick: number
  /** How far this frame is between the last tick and the next one, from 0 to 1. */
  readonly tickProgress: number
  readonly milliseconds: number
  readonly width: number
  readonly height: number
}
export type FrameView3D = FrameView & {
  readonly camera: CameraView3D
  readonly draws: DrawList3D
  readonly quality: QualityLevel
  readonly photo: boolean
  readonly fading: boolean
}
/** One step of a 3D frame. In `3d`. */
export type RenderNode3D = {
  readonly name: string
  readonly reads: readonly string[]
  readonly writes: readonly string[]
  /** Only needed when reads and writes do not decide the order. */
  readonly after?: readonly string[]
  readonly before?: readonly string[]
  when?(frame: FrameView3D): boolean
  /** For a node whose steps only compute, which WebGL2 cannot run. With `optional` the node is left out there. With `required` nothing can stand in for it, so the graph is refused there when it is built. */
  readonly compute?: 'optional' | 'required'
  /** For a node whose passes test or write the stencil. The graph then gives the depth picture its stencil part. Added in A-24c. */
  readonly stencil?: StencilState3D
  /** Runs once, when the graph is built. It gives each picture of `writes` as a TSL node, by name. */
  build(context: NodeContext3D): Readonly<Record<string, ShaderNode>>
  /** Runs before each frame in which the node takes part. It sets values and moves nothing else. It makes no GPU object. */
  update?(frame: FrameView3D): void
  resize?(owner: RenderOwner, width: number, height: number): void
  shutdown?(): void
  destroy?(): void
}
/** What a node is built with. */
export type NodeContext3D = {
  readonly owner: RenderOwner
  /** A picture by name, as a TSL node: a target of the view, or what an earlier node writes. An unknown name is an error. */
  read(name: string): ShaderNode
  /** The same picture one frame ago. Only for a target with `history`. */
  previous(name: string): ShaderNode
  /** Draws the things of the frame from a camera into targets of the render owner, at their size. It gives `colour`, `depth` and each extra output as TSL nodes. Section 5.4 says why this is not the bare `pass` of `three`. */
  scene(pass: ScenePass3D): Readonly<Record<string, ShaderNode>>
  /** A step that only computes. WebGPU only. It runs before the pictures of its frame. */
  compute(step: ShaderNode): void
}
export type ScenePass3D = {
  readonly name: string
  /** Which draws of the frame take part. Left out, all of them. */
  readonly draws?: 'solid' | 'clear' | 'shadow-casters'
  /** Left out, the camera of the frame. A shadow cascade gives its own. */
  camera?(frame: FrameView3D): CameraView3D
  /** Extra colour outputs beside `colour`, by name, such as `owner`. Each is one more target of the same pass. `owner` is allowed only with `draws: 'solid'` (section 5.3). */
  readonly outputs?: readonly string[]
  /** `clear` is the colour to start from. Without it the pass draws over what an earlier pass left in the same targets. */
  readonly clear?: readonly number[]
}
export type RenderGraph3D = {
  readonly names: readonly string[]
  run(frame: FrameView3D): void
  trace(): readonly NodeTrace3D[]
}
export type NodeTrace3D = {
  node: string
  passes: number
  draws: number
  triangles: number
  cpuMilliseconds: number
  gpuMilliseconds: number | undefined
  skipped: boolean
}
export declare function createRenderGraph3D(owner: RenderOwner, nodes: readonly RenderNode3D[]): RenderGraph3D
```

**The graph is the framework's. What runs it is `RenderPipeline` of `three` (A14).** `createRenderGraph3D` sorts the nodes, calls `build` on each in that order and joins what they give into one `RenderPipeline`. A scene pass is the framework's own pass node over the library's (below). A full-screen step is a TSL function from pictures to a picture. `run` sets the values of the frame and renders the pipeline once. The first drafts gave a node a drawing context with a command encoder, pass descriptions and draw calls. Those were the framework's own GPU layer, and they are gone with it. Three names changed with the library and are used in their new form: `RenderPipeline` took the place of `PostProcessing` in r183, `pass` makes a scene pass, and `GPUTimer` took the place of `trackTimestamp` in r188.

*Planned.* `NodeContext3D` is the smallest contract that the spike's code needed. A-23 reads `RenderPipeline` and `pass` in the pinned source first and may change a field of it. The node names, `reads`, `writes` and the trace may not change.

- `createRenderGraph3D` sorts nodes with the `ordered` function that sorts systems. A cycle, a missing target or two writers with no order between them is an error when the graph is built. On a device with no compute, a node with `compute: 'optional'` is left out, its line of the trace has `skipped`, and from A-24b `Render3D.lowered` names it. A node with `compute: 'required'` is the one case in which a graph is refused because of the device, when it is built and with the name of the node. No node of this repository says `required`.
- A graph is built when the look, tier, size or filter list changes. It is not rebuilt per frame. `build` runs once for a graph, and a frame only calls `update`.
- **The trace is kept.** The graph itself measures each node, and a node has no hooks for that. `draws` and `triangles` are what `renderer.info` counted for the node. `cpuMilliseconds` is the clock around it. `gpuMilliseconds` is read through `GPUTimer` on a device with `timestamp-query`, and is `undefined` elsewhere. `passes` counts the node's own steps: its scene passes, full-screen steps and compute steps. It does not count the raw GPU passes that the library makes under them.
- **A scene pass draws into a target of the framework, at a size that the framework worked out.** `PassNode` of the pinned library does three things that the looks cannot use as they are. It reads the size of the canvas in every frame and multiplies it by a scale, rounded down, so a grid of 360 lines came out as 359 for 108 of the short sides from 300 to 3,000. It owns its target, so a second pass cannot draw over the picture of the first. And it cannot draw into a picture that it is handed, which `renderView3D` and a pane need. So `NodeContext3D.scene` does not use the bare `pass`. It uses one node of the framework in `3d`, which is a subclass of `PassNode` or a node of its own beside it. A-23 chooses after it has read the pinned source, and three rules hold either way:
  1. *The size of a scene pass is the size of its targets in the `TargetSet`, in whole pixels.* The look works that size out once, with today's arithmetic, which for Vintage is `nativeGrid3D`. Nothing multiplies and rounds it a second time.
  2. *The targets belong to the render owner.* A pass with no `clear` draws over what an earlier pass left in them. That is how clear things follow solid ones (section 5.3) and how the cards of a 2D stage follow a look. Rule S29 says what a card does where the depth of the scene has another size than the picture it is drawn into.
  3. *`renderView3D` and a pane draw through the same node,* into the `RenderTexture` that they were given.

  A test builds a 360-line look for every short side from 300 to 3,000 and finds 360 lines each time. A second one draws a pass over the picture of another and finds both. A third fills a `RenderTexture` that it was given.
- **Colour, owner and depth come from one scene pass of solid draws.** The `forward` node asks for the extra output `owner`, and the library draws both colour targets and the depth in one pass. The owner id is packed as section 5.3 says. Things that blend follow in a pass without that output. The spike read exact ids and a depth within one step of 24 bits from such a pass.
- **The stencil (A13, unit A-24c).** Each pixel can keep a small number beside its depth. One draw writes it and a later one tests it. That is how a portal shows another room only inside its frame, how a character behind a wall gets an outline, and how a mask cuts a picture. A material asks for it with `stencil` (section 5.6), and a node with `stencil` above. The graph sorts the stencil users by `order`, draws them after the solid things that have none, and sets the reference for each. **The depth picture gets its stencil part only in a graph that has a stencil user.** In every other graph the format, the bytes and the frames are what they are without it. The spike did not try a stencil, so A-24c proves it on both backends before anything is built on it.
- **Values for each instance (A13, unit A-24c).** Things that share a material and differ in one colour or one number are drawn as one batch. The block is an instance buffer of the render owner (section 5.3), and section 5.6 says which fields go into it.

**A pass may start from a node of `three` (A16), and it is proved in two steps.** `three` 0.188.0 ships screen effects as TSL nodes, at about 2 to 5 KB each: ambient occlusion, blurs, bloom, temporal anti-aliasing with `TRAANode`, and more. The framework's own code for these is 630 lines today, in `modern/post` and `modern/occlusion`. A node of the library has arithmetic of its own. It cannot be within one level of a reference that was written from the framework's shader, and its look cannot be judged before a game draws with it. So the two kinds of node have two proofs, and the judgement has its own unit.

- *A node with the framework's arithmetic* is within one colour level of its TypeScript reference, on WebGPU and on WebGL2. The reference is written from today's shader text, so today's arithmetic defines it. A-21c has ported that arithmetic to TSL for every pass, so A-23 has such a node for every row of the table below.
- *A candidate node of the library* is built in A-23 beside it, for ambient occlusion, the blurs, temporal anti-aliasing and bloom. A fixture proves what a fixture can: the candidate builds on both backends, its pictures on WebGPU and on WebGL2 are within one colour level of each other for equal inputs, each line of `PassSettings3D` still moves what the table of section 5.2 names for it, and its name, its reads and writes and its line of the trace are those of the row. A-23 says nothing about its look, because no game draws with the graph yet.
- *The look is judged in A-24d, under rule P3,* where a pass first draws an approved picture. A-24d draws the corpus with the candidates. Its row names each pass that runs on a node of the library, and the reviewer looks at those first. Where the reviewer or the owner says no, A-24d switches that pass to the framework's arithmetic of A-23, which is already built and proved. Where the answer is yes, A-24d deletes the framework's module for that pass. Nothing above the node can tell which one runs.

The passes that make a look what it is stay the framework's own in every case: the retro light, the hybrid screen, edge reconstruction, the dither, the forward light arithmetic, the exposure meter and the composite. `light-clusters` is the framework's own in A-23 too. `ClusteredLighting` of the library, with its `ClusteredLightsNode`, is tried in A-24, where the one `Light3D` with its types arrives (section 5.6), and by the same two steps.

**The real order (measured in the draw code).** Today's `renderGraph3D` returns three separate lists and leaves out the shadow passes. It is not the order in which passes run. This table is, and A-23 must match it.

| Order | Node | Low | Medium | High | Ultra |
| ---: | --- | --- | --- | --- | --- |
| 1 | `light-clusters` (compute) | | Yes | Yes | Yes |
| 2 | `shadow-cascade-1` to `n`, then local shadow maps where the tier has them | 1 | 2 | 3 | 4 |
| 3 | `forward` | Yes | Yes | Yes | Yes |
| 4 | `ambient-occlusion`, `blur-x`, `blur-y` | | | Yes | Yes |
| 5 | `colour-copy` | | Yes | Yes | Yes |
| 6 | `clear-and-water` | | Yes | Yes | Yes |
| 7 | `temporal-aa` | | Yes | Yes | Yes |
| 8 | `exposure`, as a picture pass | | Yes | | |
| 9 | `bloom-down-1` to `n` | | 3 | 4 | 6 |
| 10 | `bloom-up-n` to `1`. On High and Ultra the last one also resolves the exposure histogram. | | 3 | 4 | 6 |
| 11 | `composite` | | Yes | Yes | Yes |
| 12 | `present` | Yes | | | |

`fade` and `photo` are in today's lists, and a search finds no Modern code that draws them. A-23 does not add empty nodes for them. The unit that writes such a pass adds a node with `when(frame)`: `fade` runs only while something fades, and `photo` only in photo mode. **The first proof of A-23 is by name.** For each tier and option set, the node names that the graph runs, in their order, equal the pass names in the recording that A-01 made of today's code. A-01 made that recording by wrapping `beginRenderPass`, `beginComputePass` and `drawArrays`. The lists from `renderGraph3D` are not the reference. The raw GPU passes under a node now belong to the library and are not compared. A library node that does the work of several rows, such as a bloom chain, is wrapped so that each row still has its node and its line in the trace. **The second proof is a picture for each node.** A fixture gives the node its input pictures, plain TypeScript works out the result, and the node is within one colour level of it on WebGPU and on WebGL2. That is the method of the spike (section 3.11), and it holds for every node with the framework's arithmetic. A candidate node of the library has the proof of the paragraph above in its place.

### 5.5 TSL modules and `ProgramManager`

**A shader is written once, in TSL (A14).** TSL is the shader language of `three`. A shader is a TypeScript function that builds a tree of nodes, and the library writes WGSL from it for WebGPU and GLSL for WebGL2. The first drafts asked for every shader twice, as a `.wgsl` file and a `.glsl` file, joined by a generator. That plan is withdrawn, and this section takes its place.

**Modules.** Shaders sit in the package that uses them. A-21 makes `core/render` with `core/src/render/shaders`, for the functions that 2D and 3D share: colour, full-screen drawing and filters. It also makes `3d/src/shaders/shared` and `3d/src/shaders/plain`. A-21b makes `3d/src/shaders/vintage`, and A-21c makes `3d/src/shaders/modern`. `2d/src/shaders` comes with the sprite card of A-22. A-25j moves that module into `core/src/render/shaders` under the name `quadCard`, because a sprite in a 3D scene is drawn by it too (A17). The baseline had one WGSL program in `build-3d`, for measurement. At `0b58ac94` every shader stage is in `packages/3d/src`, in 23 files, so `build-3d` holds none and never imports `three`.

**What the strings do today.** 163 places put a value or a piece of text into a shader with `${...}` (measured, in 32 files). Two more places build a shader by other means. They fall into seven groups, and each has one replacement:

| Today | Example | Replacement in TSL |
| --- | --- | --- |
| A shared piece of code | `${skinWGSL}`, `${gradeGLSL}` | An import of one function, such as `skinMatrix` from `shared/skin` |
| A table of numbers | `${thresholds}` and `${bayer}`, the same 16 numbers written in three files | One exported constant in `shared/bayer`, with the function that reads it |
| A choice | `${skinned ? 'let skin=...' : ''}`, `${fading ? ... : ''}` | A plain `if` on `choice.features` while the nodes are built |
| A number or a type fixed when the program is made | `${levels}`, `${limit}` | A parameter of the build, read as a plain number |
| A binding or a name that differs per user of the piece | `toneWGSL3D({ uniform: 'film', group: 0, binding: 9 })`, `sharpenGLSL3D('grade', 'image')`, and `boneRowsWGSL(0, 10)` next to `boneRowsWGSL(0, 11).replace('boneRows', 'priorRows')` | Nothing. The library gives every uniform and texture its binding. A function takes the node that it reads as an argument, so it is used twice with two inputs. |
| A program cut out of another one | `caster3D` in `sun-shadow/pass.ts` splits the text at `'@fragment'` and writes a new end | The feature `DEPTH_ONLY` of the same module, which gives the short result for shadows |
| Declarations made from what the text contains | `screenPasses3D` in `render-graph/screen.ts` looks for the words `linear` and `film[` in a body and writes the `@binding` lines | Nothing. Each pass is one function, and the library writes the declarations. |

```ts
import { Fn, float, uvec2 } from 'three/tsl'
import { shadowAt } from '../shared/shadow.ts'

/** How dark a place is. One source for WGSL and GLSL. */
export const shade = (choice: ShaderChoice) =>
  Fn(([position]) => (choice.features?.includes('SHADOWS') ? shadowAt(position) : float(1)))

/** Which cell of the 4 × 4 dither a pixel falls in. */
export const ditherCell = Fn(([pixel]) => uvec2(pixel).mod(4))
```

Six rules hold for every TSL module of this repository. A lint rule or a test keeps each one.

1. **Named imports only,** from `three/tsl` and `three/webgpu`. No file imports the bare `three` entry, and none imports a whole module under one name. A 2D game is about 45 KB smaller for it (section 3.11).
2. **`uvec2(value)`, never `.toUint()` on a vector.** `.toUint()` on a `vec2` gives one number, so `.y` then reads `x`. Neither backend reports it, and it broke the first dither of the spike.
3. **A module makes nothing when it is imported.** It exports functions. `build` is pure: an equal choice gives an equal tree of nodes. No module is imported at the top of a game file, because rule S22 lets no file of `three` load in Node.
4. **A choice is an `if`, and a number is an argument.** There are no directives. An unknown feature or parameter is an error that lists the known names.
5. **No shader text.** `wgslFn` and `glslFn` of the library take a text in one language, and using them would bring the second language back. No package of this repository calls them.
6. **One function has one definition.** `tests/duplicate-code.test.ts` reads the exported names of the modules (section 1.5).

**S10 is withdrawn.** It was a small generator that turned shader files into modules, with a committed `generated/` folder and a drift test. A TSL module is TypeScript already. `tsc` compiles it, and it works in Vite, Bun and Node with no plugin. The directives `#include`, `#feature` and `#param`, the include with arguments, the line table and the rule for the first line of a GLSL program are not built. An import, an `if` and an argument do their work. There is still no shader compiler dependency beside the library itself (A4).

```ts
/** A node of TSL. The type `Node` of the pinned `three/webgpu`. */
export type ShaderNode = Node
export type ShaderParameter = {
  readonly name: string
  readonly type: 'u32' | 'i32' | 'f32' | 'bool'
  readonly default: number | boolean
}
/** What a program reads while it draws, by name. */
export type ShaderInput = {
  readonly name: string
  readonly type: GlobalUniformType | 'mat4' | 'texture' | 'storage'
}
export type ShaderSource = {
  readonly name: string
  readonly features: readonly string[]
  readonly parameters: readonly ShaderParameter[]
  readonly inputs: readonly ShaderInput[]
  /** Builds the nodes of one program for one choice. */
  build(context: ShaderContext): ShaderResult
}
export type ShaderContext = {
  readonly choice: ShaderChoice
  /** The node of a declared input. */
  input(name: string): ShaderNode
  /** The node of a declared global value (section 5.3). */
  globals(name: string): ShaderNode
}
/** What a program gives. A full-screen step gives `colour` alone. */
export type ShaderResult = {
  /** Where a vertex goes. Left out, the library's own projection. */
  readonly position?: ShaderNode
  readonly colour: ShaderNode
  /** Extra outputs by name, such as `owner`. */
  readonly outputs?: Readonly<Record<string, ShaderNode>>
  /** Left out, the depth of the triangle. A splat writes its own. */
  readonly depth?: ShaderNode
}
/** A `ShaderSource` for one full-screen step. Its `texture` inputs are the pictures it reads, and it gives `colour` alone. */
export type ScreenShader = ShaderSource
export type ShaderChoice = {
  features?: readonly string[]
  parameters?: Readonly<Record<string, number | boolean>>
}
/** How a program writes its result. Part of the program key. */
export type DrawState = {
  readonly blend?: 'none' | 'over' | 'add'
  readonly cull?: 'none' | 'back' | 'front'
  readonly depth?: { readonly test: boolean; readonly write: boolean }
  /** The reference is set for each draw, so one program serves every reference. */
  readonly stencil?: Omit<StencilTest, 'reference'>
}
export type StencilCompare = 'always' | 'never' | 'equal' | 'notEqual' | 'less' | 'lessEqual' | 'greater' | 'greaterEqual'
export type StencilChange = 'keep' | 'zero' | 'replace' | 'invert' | 'increment' | 'decrement'
/** How a draw tests and writes the stencil. In `core/render`. */
export type StencilTest = {
  /** From 0 to 255. */
  readonly reference: number
  /** `always` when left out. */
  readonly compare?: StencilCompare
  /** What a pixel that passes does with the stored number. `keep` when left out, as for the next two. */
  readonly pass?: StencilChange
  readonly fail?: StencilChange
  readonly depthFail?: StencilChange
  /** Which of the eight bits are read and written. All when left out. */
  readonly readMask?: number
  readonly writeMask?: number
}
/** The same for a 3D material or node, with its place among the others that use the stencil. In `3d`. */
export type StencilState3D = StencilTest & {
  /** Lower draws first. A mask is drawn before what reads it. 0 when left out. */
  readonly order?: number
}
/** A program that is built or on its way. */
export type ShaderProgram = {
  readonly name: string
  /** The program key: the source name, the sorted features, the sorted parameters and the draw state. `program` knows it at once, and it is the name of the material. */
  readonly key: string
  /** What the shader declares, by name. A draw that gives a missing or an unknown input is an error. */
  readonly inputs: readonly ShaderInput[]
  /** The fields of the instance block, in order. Empty for a program with none. */
  readonly instanceUniforms: readonly { readonly name: string; readonly type: GlobalUniformType }[]
  /** The node material of `three` that draws it. */
  readonly material: NodeMaterial
  readonly ready: boolean
  /**
   * Set when a pipeline of this program did not build, with any targets and any geometry. The library reported it,
   * or the manager remembered the failure of an equal pipeline or of an equal shader text.
   * It holds the first such failure, with the module, the choice, the backend, the targets and the geometry and
   * the library's message, and it stays set for as long as the manager lives. Undefined for every other program.
   */
  readonly error: string | undefined
}
/** One program as the cache knows it. Plain data, so a list of them is a file. */
export type PipelineEntry = {
  /** The pipeline key: the program key, the target formats and the kind of geometry. One program may have several. */
  readonly id: string
  /** The name of a `ShaderSource`. */
  readonly source: string
  readonly choice?: ShaderChoice
  readonly state?: DrawState
  readonly targets: readonly TextureFormat[]
  /** What it is drawn on, such as `mesh`, `skinned`, `splat`, `card` or `screen`. The library keys a pipeline by the layout of the geometry too. */
  readonly geometry: string
}
/** The kind `pipelines`, stored as `config/pipelines.json`: the programs to build before the first frame. */
export type PipelineManifest = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'pipelines'
  entries: readonly PipelineEntry[]
}
export type ProgramManager = {
  /** Makes shader modules known by name before any is used, so a pipelines file can name them. A look gives all of its own when it opens. */
  add(sources: readonly ShaderSource[]): void
  /**
   * Gives the handle of a program. It is synchronous and knows no targets and no geometry, so nothing is built here
   * and no build error is thrown. An unknown source, feature or parameter is the only error.
   */
  program(source: ShaderSource, choice?: ShaderChoice, state?: DrawState): ShaderProgram
  /**
   * Builds one entry with its targets and its geometry through `compileAsync`. It waits for a failure signal of
   * the library or for the promise, whichever is first, and throws the build error, though the promise of the
   * library resolves or stays open. It throws at once for a failure that the manager remembers. The answer is the
   * handle that `program` gives for the source, the choice and the draw state of the entry, made here if nobody
   * asked before. Added in A-21.
   */
  build(entry: PipelineEntry): Promise<ShaderProgram>
  /**
   * Builds every program of the manifest ahead of the first frame, without stopping the page, and reports progress
   * to the loading screen. An entry that names an unknown source, feature or parameter is skipped with a warning.
   * The answer is how many were built.
   */
  warmPipelines(manifest: PipelineManifest): Promise<number>
  /** Every pipeline that was built since the start, in the order of first use. */
  seen(): readonly PipelineEntry[]
  readonly count: number
  shutdown(): void
  destroy(): void
}

/** A studio's own shader as content, so a material can name it and a tool can show its fields. */
export type ShaderFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'shader'
  use: 'material' | 'filter'
  /** The name of a `ShaderSource` that the game or an extension made known. */
  source: string
  /** Shown in the inspector. Each is an input of the source with this name. */
  fields: readonly {
    id: string
    label: string
    type: 'number' | 'colour' | 'vector2D' | 'vector3D' | 'image'
    unit?: FieldUnit
    start: Json
    min?: number
    max?: number
    /** `instance` lets each drawn thing set its own value with no second material. Not for an `image`. `material` when left out. */
    per?: 'material' | 'instance'
  }[]
}
```

- **Two keys, and each has one use.** The *program key* is the source name, the sorted feature list, the sorted parameters and the draw state. `program` works it out with no GPU. It is `ShaderProgram.key`, it is the name of the program's material, and one key has one handle. The *pipeline key* is the program key with the target formats and the kind of geometry. It is `PipelineEntry.id`, and it is what the library builds, so one program may have several pipelines. `build(entry)` gives the same handle that `program` gives for the source, the choice and the draw state of that entry, and it makes the handle if nobody asked for it before.
- **A build error is thrown where a build is awaited, and the library does not throw it.** The audit of this amendment gave a broken shader to `compileAsync` on both backends. The promise resolved both times, and the error went to the console alone. So the render owner catches the two signals of the pinned library itself.
  - *On WebGL2* a program that does not link calls `renderer.debug.onShaderError`, with the program and both shader objects. The library has that hook on WebGL2 only.
  - *On WebGPU* the library puts its own error scope round each pipeline, so no outer scope sees the error. It reports through its log function `error`, and `setConsoleFunction` of `three` hands every such line to one function. The line has two forms in the pinned source, and the manager reads both. A pipeline that a draw builds gives `Render pipeline creation failed`. A pipeline that `compileAsync` builds gives `Async render pipeline creation failed`, with a small `r`, so a search for the first form alone would miss every failure of `build`. Both lines carry the label of the pipeline, `renderPipeline_<name>_<id>`, where the name is the name of the material. The manager finds the program by that name, which is the program key. Other lines of the same failure carry the label of a shader module, `<stage>_<name>`, where the stage is `vertex` or `fragment`. The library makes one module for each text, so that name is the name of the material that built the text first.

  The render owner sets both hooks when it opens, and `ProgramManager` collects what arrives. Three calls differ in what they do with it.
  - *`program` never throws a build error.* It gives a handle at once. It has no targets and no geometry, and a pipeline needs both, so nothing can be built there.
  - *`build` throws, and it does not wait for the promise alone.* It looks in the memory of failures first, as below, and throws at once if the pipeline key is there. Otherwise it makes the material with its draw state, sets the targets and the geometry of the entry and calls `compileAsync`. Then it waits for the first of two things: a failure signal that the rules below tie to the program of this entry, or the promise of `compileAsync`. The promise does not always settle. The audit built a second material with the same broken text and another `side` on WebGPU in Chromium. The library reported the new failure and asked the shared shader module for its compilation info a second time. That second request never settled, and `compileAsync` stayed open. So on a signal `build` throws, leaves the promise behind and the manager goes on to the next entry. A hang with no failure signal could come only from a stall of the browser's own pipeline promise or error scope promise, because the library writes its failure line before the request that stalled, and the spec accepts that case with no time limit. When the promise settles first, the built text is known. `build` then looks in the memory again with that text, and throws if a signal came or the memory holds the failure. The error names the module, the choice, the backend, the targets and the geometry and carries the library's own message. It also sets `error` on the handle. The manager builds one entry at a time, so at most one `build` is open. The compile check and `warmPipelines` build through it, so both fail on a broken shader. This also applies to a studio's own shader.
  - *A program that is first built by a draw does not throw into the frame.* The library builds it when it is first drawn, and the same two signals report a failure: `onShaderError` at once on WebGL2, and the log line after the frame on WebGPU. `ProgramManager` then sets `error` on the program and writes one console error with the module, the choice and the backend.
  - *A signal goes to one program, or to none, and three rules decide it in this order.* The loading screen draws while `warmPipelines` builds, so a signal that arrives during a build is not always that build's. A broken draw must not fail the good build that is open beside it. *First, the label, on WebGPU.* A line that carries the label of a pipeline, `renderPipeline_<name>_<id>`, or the label of a shader module, `<stage>_<name>`, goes to the program with that name. The name is the program key and may hold underscores, so the manager cuts the fixed parts from the ends of the label. *Second, the draw, on WebGL2.* `onShaderError` carries no material. The render owner sets `onBeforeRender` and `onAfterRender` on each thing that it draws. The first notes the material that is about to be drawn, and the second clears the note. The library links the program of a draw between those two calls, so a shader error that arrives while a note is set goes to the program of that material. *Third, the open build, for `onShaderError` of WebGL2 alone.* An `onShaderError` that arrives while no note is set goes to the `build` that is open, if one is. This is how a build gets its error on WebGL2, because the library reports a link error of `compileAsync` outside every draw. No line of WebGPU goes this way. The failure line of a WebGPU pipeline always carries a label. A validation line of WebGPU that names no program only waits and folds, as below, and it never fails an open `build`. `error` is set only on a program that one of the three rules names. A signal that no rule ties sets `error` on none. It is written to the console as it came, and a test run fails on it all the same.
  - *One failure is one console error.* The audit counted five lines of the library for one broken draw on WebGPU in Chromium, and all of them come through the same log function. They are of three kinds. The first is the failure line of the pipeline. The second is the diagnostics of each shader stage, which start with `[<label of the pipeline> / <stage> error]`. The third is three lines that start with `Uncaptured WebGPU GPUValidationError`: one for the shader module, which names `<stage>_<name>`, one for the pipeline that is not valid, and one with the words `Invalid CommandBuffer`, which names no program. The last two both name the command encoder of the frame, `CommandEncoder "renderContext_<n>"`, which is the label that the library gives the encoder of a render context. The manager ties the first two kinds and the line of the shader module by their labels, with the first rule above. It ties the line of the pipeline by the label of the pipeline where the line carries one, and the line waits where it carries none. When the line is tied, the manager keeps the name of its encoder with that failure, for as long as the manager lives. An `Invalid CommandBuffer` line goes to the failure that holds the name of its encoder, and it waits if no failure holds it yet. At the start of each frame the manager closes what arrived since the start of the frame before. Each failure that was found in that time writes one console error with every line that was tied to it. A line that still waits is folded into the first of those failures, with the name of its encoder, and it is written as it came if there is none. A line that is tied to a failure after its console error adds to the record of the failure and writes nothing. That is often the fate of the `Invalid CommandBuffer` line. The audit closed by the frame alone at first, and that line then came after the close and wrote a second console error in 4 of 24 runs on an AMD card and in 12 of 24 on SwiftShader. With the name of the encoder kept, it was 0 of 24 on both. A validation line that is written as it came sets `error` on no program and fails no `build`. The manager closes in the same way when the render owner ends, so no line is lost where no frame follows. A failure that `build` throws writes no console error, because the thrown error reports it.
  - *The frame that finds the failure may be lost or wrong.* On WebGPU the commands of that frame are not valid, and the frame is lost. On WebGL2 the broken thing is still drawn in that frame. From the next frame on, `ProgramManager` hides the failed program: a studio's own shader is drawn with the standard shader (section 5.6), and a program of the framework's own is not drawn. A test run fails on the console error.
  - *A failure is remembered, under the key that fits its kind.* The library keeps one pipeline for each key of its own. On WebGPU that key holds the shader text, the draw state and the formats. A second material that is equal in all three gets the pipeline that failed and brings no new signal. A second material with the same broken text and another draw state is a new pipeline to the library on WebGPU, and it does bring a new signal. On WebGL2 `getRenderCacheKey` of the pinned backend gives an empty string, so the key is the shader text alone. A second material with the same broken text brings no new signal there, with any draw state, and `compileAsync` settles. WebGL2 therefore relies on the memory by text, and `build` still throws. So the manager looks in its memory before it takes silence for success, and the memory keeps two kinds apart. A *shader failure* is a failure to compile or to link. On WebGL2 that is every `onShaderError`. On WebGPU it is a failure with a line that names a stage, which is a diagnostic of a stage with an error or the validation line of a shader module. It is kept under the hash of the built text, which is the hash that `shaders.snap` holds, and every later pipeline with that text fails with any draw state. A failure becomes a shader failure when such a line is tied to it, which may be after `build` has thrown. A *state failure* is every other failure of a pipeline, such as a blend on an `rgba32float` target on a WebGPU device that was made without the feature `float32-blendable`. It is kept under the hash of the text with the draw state, the target formats and the kind of geometry, and never under the text alone. A second pipeline with the same text and a valid state is therefore not in the memory, and it builds. Each failure of either kind is also kept under its pipeline key, which `build` knows before it asks the library. The built text is known only when the library has written it, so `build` looks under the text when `compileAsync` has settled, and a draw looks there when the frame is closed. A `build` or a draw that finds its pipeline in the memory fails as the first one did: `build` throws the same failure, and a draw sets `error`.

  A-21 reads both signals in the pinned source again before it relies on them. Its tests plant broken modules on each backend, and they are four.
  - *Build.* The test awaits `build` and gets the error. It awaits `build` for a second program with the same broken text and an equal draw state, and for a third with the same text and another `side`. It gets the error both times, and no `build` stays open. A good entry that is built right after them builds.
  - *State, on a WebGPU device without `float32-blendable`.* The pinned library asks for every feature of its list that the adapter has, and `float32-blendable` is in that list. Both adapters of the audit have it, and with it a blend on an `rgba32float` target builds. So the test wraps `requestAdapter` and hides that one feature, as the helper of section 5.3 hides an extension, and the library makes its device without it. On that device a pipeline that blends on an `rgba32float` target fails `build`. A second pipeline with the same text and no blend builds.
  - *Draw.* The test opens a new render owner, which has built nothing, and draws a broken program beside a good one. It reads `error` on the broken program and `undefined` on the good one, and counts one console error for all the lines of the library, also when the `Invalid CommandBuffer` line comes after the close of the frame. The test runs 24 times on each WebGPU setup, because the second console error of the audit came in some runs only. In the next frame the good one is drawn and the broken one is hidden.
  - *Draw beside a build.* A broken program is drawn while `build` of a good entry is open. `build` resolves, and `error` is set on the drawn program alone.
- **A `shader` file names a module and holds no code.** A TSL function is TypeScript, and a content file is data. So the file holds the name of a `ShaderSource` and the fields that a tool shows. A game makes its modules known with `shaders` in the options of `module3D` or `module2D`, and an extension lists the names in `offers.shaders` (section 7.3). `automata check` reports a file whose `source` nobody offers, with the closest names.
- **Warm pipelines (A13, unit A-21a).** A program that is first needed in the middle of play makes that frame wait until it is built, and in a browser that wait is long. `warmPipelines` builds a known list while the loading screen shows. It maps to `compileAsync` of `three`: for each entry the manager makes the material with its draw state, puts it on one hidden thing of the entry's `geometry` in a scene that is never shown, sets the targets of the entry and calls `renderer.compileAsync(scene, camera)`. On WebGPU `createRenderPipelineAsync` lies under it. The promise resolves for a broken program too, so `warmPipelines` builds each entry through `build`, which takes its error from the two signals above and never from the promise.
  - ***The spike did not test `compileAsync`.*** So A-21a starts with three measurements on each backend, and fixes its code only after them. A counter under the library shows whether any pipeline is still made after the first frame of a warmed game. The longest frame of the loading screen shows whether the page really goes on drawing. And the longest frame with `KHR_parallel_shader_compile` present and with it hidden shows what that extension is worth on WebGL2.
  - *WebGL2.* The library asks for `KHR_parallel_shader_compile` when it starts, with eleven other extensions, and the owner has said in A-21 whether `K16` allows that (section 5.3). The framework's own code still asks for none of them, and the manager still builds one program between two frames of the loading screen. The pictures are the same with the extension and without it.
  - *Where the list comes from.* Each look ships a manifest of the programs that the corpus built for it, written by the script that records the corpus. A game adds its own in `config/pipelines.json`. `automata shot --pipelines` writes that file from `seen()` after a shot. `module3D` warms both when the renderer opens.
  - *An entry holds the whole pipeline key:* the source, the choice, the draw state, the target formats and the kind of geometry. A list of sources and choices alone would build another pipeline than the one that is drawn. A-21a reads the key of the pinned library first and adds a field if one is missing. The kind `pipelines` is born in that unit, so no file exists that could break.
  - *The file is a hint and never a need.* With no file, or with an old one, each program is built at first use as today, and no picture changes. A test deletes the file and compares the frames. It is content like any other, it is canonical, and it is part of every export, because it is read when a game starts.
- **Compile check on every pull request.** Unit A-01a builds every program on WebGPU and WebGL2 in the fast gate (decision A10.2). It started with the composed texts that A-01 recorded. From A-21 its script builds every TSL module that exists, with every recorded choice, on both backends, through `ProgramManager` and `compileAsync`, in the same job. `ci.yml` does not change. **The check does not trust the promise.** It awaits `build` for each entry and fails on the error that `build` throws, which stands on the two signals above. As a second net it fails on any error line that the page writes while it runs. One planted broken module for each backend is part of the check's own test, so a check that cannot fail is found. A broken shader then fails before the merge and names its module, its choice and the backend.
- **Migration proof.** The library writes the WGSL and the GLSL, so a TSL module has no text that could equal the recording of A-01. A-21, A-21b and A-21c prove each function by what it computes. The old strings stay where they are, because the GPU layer draws every 3D frame with them until A-24d.

| What | Proof |
| --- | --- |
| A function of numbers: a tone curve, fog, a dither threshold, a skin matrix, the splat projection, a light term | A fixture runs it over a grid of inputs on WebGPU and on WebGL2. Plain TypeScript, written from the old shader text, gives the reference. A colour is within one level. Any other number is within the tolerance that the 3D tests use. |
| A whole program | It builds on both backends in the compile check. The unit that first draws with it proves its picture: A-22, A-22a or A-23. |
| Drift | `shaders.snap` holds, for each program, the hash of the WGSL and of the GLSL that the pinned library wrote. A unit that means to change no shader shows that no hash moved. This is an alarm and no proof of a look. An upgrade of `three` moves every hash and is a pull request of its own that changes nothing else, like a new Chromium (section 10.1, rule 3). |

**One source for both backends.** The first column is *measured at the baseline*.

| Set | Before A14 | Now |
| --- | --- | --- |
| Shared draw, skin, light, grade, picture | WGSL and GLSL. 12 files in `3d`, 182 and 223 lines. | One TSL module each. Those that 2D also needs are in `core/src/render/shaders`. |
| Vintage | WGSL and GLSL. 15 files, 451 and 482 lines. | TSL |
| Modern Low | WGSL and GLSL: low forward, contact, FXAA, fog, image light, shadow filter, skinned PBR and splats, water-low | TSL |
| Modern Medium to Ultra | WGSL only: GTAO, bloom, exposure, light clusters, motion vectors, high forward, screen, resolve, post, water surface, cascades | TSL. Through Gate A they are still offered on WebGPU alone (A4, and point 3 of section 5.2). |
| Measurement | WGSL only. `build-3d` `measure.ts`, 31 lines. | Not there any more at `0b58ac94`. `build-3d` imports no `three`. |
| Screen filters, and the quad of a sprite | None | TSL from their first day |

### 5.6 Materials, lights and atmosphere

```ts
/** `#rrggbb`, in sRGB. The files hold colours in this form today. A look turns it into numbers once, when it binds. */
export type Colour3D = string

export type Material3D = {
  readonly id: string
  colour: Colour3D
  /** The exact three numbers of the colour. A look binds these when they are there, and `colour` is their rounding. */
  linearColour?: LinearColour3D
  roughness: number
  metallic: number
  /** `#000000` is no glow. Any other colour turns the glow on. */
  emissive: Colour3D
  /** How strong the glow is. Left out, 1. */
  emissiveStrength?: number
  normalStrength: number
  opacity: number
  repeat: readonly [number, number]
  maps: { colour?: string; normal?: string; roughness?: string; metallic?: string; emissive?: string; occlusion?: string }
  /** A `shader` content id. The look's standard shader is used when absent. */
  shader?: string
  /** Values for the fields of that shader. */
  params?: Readonly<Record<string, Json>>
  /** Tests or writes the stencil when it is drawn. Section 5.4. Added in A-24c. */
  stencil?: StencilState3D
  /** How a thing with this material takes light: rule S30 in section 5.1. `lit` when left out. Added in A-24e. */
  shading?: Shading
  /** @deprecated Temporary, only where the retro light needs another value to match its approved picture. M4A.0 deletes it. */
  retro?: Partial<RetroMaterial3D>
  /** @deprecated Temporary, for the same reason and the physical light. M4A.0 deletes it. */
  physical?: Partial<PhysicalMaterial3D>
}
/** The values of one drawn thing for the fields that its shader marks `per: 'instance'`. */
export type InstanceUniforms3D = Readonly<Record<string, number | readonly number[]>>
export type RetroMaterial3D = {
  /** The picture that the retro light draws for itself: one of the 22 names of `surfaceMaterials3D`. */
  texture: string
  shine: number
  /** The base colour of the retro light, in place of `colour`. */
  tint: Colour3D
  /** The exact three numbers of `tint`. */
  linearTint?: LinearColour3D
}
export type PhysicalMaterial3D = {
  directOnly: boolean
  calibration: boolean
  baked: string
  /** The base colour of the physical light, in place of `linearColour`. */
  albedo?: LinearColour3D
  /** How strong the glow of the physical light is, in place of `emissiveStrength`. One number, because its shader takes one. */
  emission?: number
  /** In place of `roughness`, for the physical light. */
  roughness?: number
  /** In place of `normalStrength`, for the physical light. */
  normalStrength?: number
  /** The tile that the physical light makes for itself: one of the eight names of `tiles.ts`. */
  tile?: string
  /** The roughness that the tile holds in the alpha of its normal picture. Left out, the roughness of the physical light. */
  referenceRoughness?: number
}

/** Three linear numbers for red, green and blue. As light, a number may be above 1. */
export type LinearColour3D = readonly [number, number, number]

type LightBase3D = {
  readonly id: string
  colour: Colour3D
  /** Exact linear RGB light colour (may exceed 1). Renderers bind it directly without sRGB hex rounding; `colour` remains its `#rrggbb` preview. */
  linearColour?: LinearColour3D
  shadow?: boolean
  /** The strength is multiplied by `Math.max(0, 1 + amount * Math.sin(time * speed * 2 * Math.PI + seed))`. `seed` is a phase in radians. Left out, 0. */
  flicker?: { amount: number; speed: number; seed?: number }
  /** Which gain of the atmosphere turns this light: a lamp outside, or one in a room. Left out, none does. As `lamp` of today's lights. */
  lamp?: 'exterior' | 'interior'
  /** @deprecated Temporary, for the approved Vintage pictures. M4A.0 deletes it. The schema asks for `radius` on a point, a spot and an area light, and takes none on a sun. */
  retro?: { strength: number; radius?: number }
}
/** Each type has exactly the fields it needs. */
export type Light3D = LightBase3D &
  (
    | { type: 'point'; position3D: Vector3D; lumens: number; range: number }
    | {
        type: 'spot'
        position3D: Vector3D
        direction3D: Vector3D
        lumens: number
        range: number
        /** The cosines of the two half-angles, as `innerCos` and `outerCos` of today's retro light. The light is full inside `inner` and gone outside `outer`, so `inner` is the larger number. */
        cone: { inner: number; outer: number }
      }
    | { type: 'area'; position3D: Vector3D; direction3D: Vector3D; lumens: number; range: number; size: { width: number; height: number } }
    | {
        type: 'sun'
        direction3D: Vector3D
        lux: number
        /** The colour temperature in kelvin. With it the physical light works out the colour by the rule below, and `colour` is its rounding. */
        kelvin?: number
        /** The light of the sky beside this sun, as a share of the day's, from 0 to 1. Left out, it is `lux / 95000`, held between 0 and 1. */
        ambient?: number
        /** Baked light field sun key id. Overrides `atmosphere.lightKey` when set. */
        sunKey?: string
        /** Half-width in metres of the orthographic sun shadow map around the focus. Defaults to 8 in the retro light. */
        shadowRadius?: number
      }
  )
export type Atmosphere3D = {
  readonly id: string
  time: number
  sky: { top: LinearColour3D; horizon: LinearColour3D; ground: LinearColour3D }
  /** `density` is the fog at `height`, and `falloff` says how fast it thins above that, for each metre. */
  fog: { colour: LinearColour3D; density: number; height: number; falloff: number }
  rain: number
  wind: { direction: number; speed: number }
  sun?: Extract<Light3D, { type: 'sun' }>
  /** The light that the camera meter takes as falling on the scene, in lux. */
  meter: number
  /** How strong each kind of light is in this air. 1 is a lantern at full light. */
  gains: { exterior: number; interior: number; emission: number; bounce: number; bloom: number }
  /** A light edge round figures, from 0 to 1. */
  figureRim: number
  /** The grade of this air. The look's own `grade` is laid over it, control for control. */
  grade: GradeSettings
  /** The colour of the daylight: three linear numbers that tint the sun and the light of the sky. Left out, `[1, 1, 1]`. */
  daylight?: LinearColour3D
  /** The brightness up to which the light of lamps stays linear. Above it the light rolls off, which leaves headroom for the sky and the sun. Left out, 0.3. */
  knee?: number
  /** How much of the light that falls on an emissive surface it gives back, from 0 to 1. Left out, 1. */
  emissiveReflection?: number
  /** A low sun. Above 0, shadows turn cool and lights warm, and the colour of the horizon stays low in the sky. Left out, 0. */
  lowSun?: number
  /** The key of the baked light field that belongs to this air, such as `dusk`. Left out, or unknown to the bake, it is the first key of the bake. */
  lightKey?: string
  /** How strong the light of the sky and of the baked light field is for the retro light. Left out, 1. */
  ambientStrength?: number
}
```

- **Overrides are how approved frames stay still, and they are temporary (A12).** Vintage lights use `strength` and `radius`. Modern lights use `lumens` and `range`. No conversion gives the same picture in both. The `retro` block keeps today's numbers: `strength` and `radius` for a point, a spot and an area light, and `strength` alone for a sun, whose reach is `shadowRadius`. A new light leaves it out and gets a documented conversion. Vintage point lights and suns keep their exact float RGB via `linearColour` (with `colour` as `#rrggbb` preview), and a Vintage sun's `sunKey` (overriding `atmosphere.lightKey`) and `shadowRadius` live directly on `Light3D` sun with no extra shim.
- **The four shims.** They exist so that the refactor can prove equal frames. They are not a second material and not a second light. Each is marked `@deprecated` in its TSDoc, as the four type blocks above show, and `tests/gate-a-shims.test.ts` holds the list. The test fails when a fifth such field appears, and when a content file outside the presets and fixtures of A-01 uses one. A-24 writes the test with the first three, and A-24a adds the fourth.

  | Shim | What it holds still | What M4A.0 does |
  | --- | --- | --- |
  | `Material3D.retro` | `texture`, the name of the picture that Vintage makes for itself in `material-shaders/material.ts`, with `shine`, and `tint` with its exact `linearTint` | Deletes the block and that generator. A material is the fields above, with real texture files that both lights read. |
  | `Material3D.physical` | `directOnly`, `calibration` and `baked`, the four numbers that Modern holds apart for a material (`albedo`, `emission`, `roughness` and `normalStrength`), and the tile that Modern makes for itself in `material-settings/tiles.ts`, as `tile` and `referenceRoughness` | Deletes the block and that generator. What a look needs it works out from the material and the pass settings. |
  | `Light3D.retro` | `strength` and `radius` of today's Vintage point lights, and `strength` of its sun | Deletes the block. The documented conversion from `lumens` and `range` is the only way. |
  | `LookSettings3D.hybridScreen`, with the hybrid screen in `hybrid-screen/screen.ts` and its part of `reconstruction/shaders.ts` | The Vintage pictures that were approved with it, and `examples-3d/looks` | Removes the setting and the code from this repository, before the first publish in M5.0. Section 5.7 says where it lives then. |
- **Every number of the two material tables has one home (A12, unit A-24, measured at `65cf8ee4`).** Today a surface has two entries with one name. `surfaceMaterials3D` in `3d/src/features/built-scene/material.ts:6` has 22, and the retro light reads them. `modernMaterials3D` in `modern-3d/src/features/material-settings/settings.ts:54` has 10 of the same names, and the physical light reads them. The two tables differ in every colour: brick is `[0.65, 0.335, 0.225]` with a roughness of 0.89 in the first and `[0.55, 0.29, 0.21]` with 0.88 in the second. So there are 22 `material3D` files. The fields of the material hold the first table, and the `physical` block holds the second. No `#rrggbb` holds 0.335, which is 85.425 of 255, so each colour is three numbers.

  | `surfaceMaterials3D` | Read at, in `vintage-3d/src/features` | In `material3D` |
  | --- | --- | --- |
  | The name, and its `id` from 0 to 21 | `geometry/resources.ts:164` and `:180` | `retro.texture`, the name. The retro light gives each vertex the place of the name in the table. |
  | `colour` | `transparency/order.ts:57` | `linearColour`, with `colour` as its rounding |
  | `roughness` | `transparency/order.ts:58` | `roughness` |
  | `bump` | `transparency/order.ts:58` | `normalStrength` |
  | `glow`: 1.22 for `glow`, and 0 for the other 21 | `transparency/order.ts:21`, `:58` and `:63` | `emissiveStrength: 1.22` for `glow`, with `emissive` equal to its `colour`. `emissive: '#000000'` for the other 21. |
  | `transparent`, for `glass` alone, which is drawn with an alpha of 0.22 | `transparency/order.ts:21`, `:57` and `:67` | `opacity: 0.22` for `glass`, and 1 for the other 21. The retro light blends a material whose `opacity` is below 1. |

  | `modernMaterials3D` | Read at, in `modern-3d/src/features` | In `material3D` |
  | --- | --- | --- |
  | `albedo` | `material-settings/settings.ts:85` | `physical.albedo`, in all 22 files |
  | `roughness` | `material-settings/settings.ts:74`, `:84`, `:86` and `:88` | `physical.roughness`, where it is not the `roughness` above: in 6 of the 10 |
  | `metallic` | `material-settings/settings.ts:85` | `metallic`. The retro light reads none (measured), so the field holds this number: 0.85 for `iron`, 0.9 for `brass`, and 0 for the other 20. |
  | `normalStrength` | `material-settings/settings.ts:75` and `:88` | `physical.normalStrength`, where it is not the `normalStrength` above: in 9 of the 10 |
  | `emissive`: 1.15 for `glow`, and 0 for the other 9 | `material-settings/settings.ts:88`, `pbr-shaders/high.ts:90` | `physical.emission: 1.15` for `glow` |
  | The tile of eight names, with its two pictures and the first two numbers of `repeat` | `material-settings/tiles.ts:31` and `:90`, `material-settings/settings.ts:86` | `physical.tile`, the name, and `repeat`, which the retro light does not read. A file with no tile holds `repeat: [1, 1]`. |
  | The third number of `repeat`: the roughness that the tile holds in the alpha of its normal picture | `material-settings/tiles.ts:72` and `:90`, `material-settings/settings.ts:86` | `physical.referenceRoughness`. Left out, it is the roughness of the physical light, as in all eight tiles today. |
  | `directOnly`, `calibration` and `baked` | `material-settings/settings.ts:87`, `pbr-surface/scene.ts:51` | `physical.directOnly` and `physical.calibration`, each a yes or a no as today, and `physical.baked` |
  | A name that the table lacks: the albedo of `stone`, a roughness of 0.85, a `normalStrength` of 0.3 and no tile | `material-settings/settings.ts:70` | The other 12 files hold these three in `physical`: `albedo: [0.43, 0.42, 0.38]`, `roughness: 0.85` and `normalStrength: 0.3` |

  - **How each light reads a file.** The retro light takes its base colour from `retro.linearTint`, else `retro.tint`, else `linearColour`, else `colour`. The physical light takes it from `physical.albedo`, else `linearColour`, else `colour`. A `#rrggbb` becomes three numbers as each byte divided by 255, which `rgb` in `3d/src/features/effect-settings/settings.ts:11` does today. Three numbers become a `#rrggbb` as each one held between 0 and 1, times 255 and rounded. `automata check` holds `colour` to the rounding of `linearColour`, and `tint` to that of `linearTint`, and `--write` sets them. The 22 files write no `tint` and no `linearTint`, because their colour for the retro light is `linearColour`. The pair is for a file whose own colour is not the one that the retro light was approved with.
  - **The glow.** For the retro light it is `emissiveStrength`, which is 1 when it is left out, and it is 0 when `emissive` is `#000000`. For the physical light it is `physical.emission`, else the same number. Both lights glow in their base colour, because the shader texts of A-01 multiply that colour by the one number (`vintage-3d/src/features/material-shaders/material.ts:62`, `modern-3d/src/features/pbr-shaders/high.ts:90`). So `physical.emission` is a number and no colour, and no shader text changes.
  - **Roughness, wear and the tile.** The physical light adds the wear of the mesh to its roughness, up to 1, and to its `normalStrength`, as `material-settings/settings.ts:74` and `:75` do. For a material with a `tile` it writes `repeat` and its roughness with the wear, less `referenceRoughness`. With no `tile` those three numbers stay 0, as today. The physical light draws every surface solid (measured: `material-settings/settings.ts:85` packs no alpha), so it does not read `opacity`, and glass is solid in its pictures as before.
  - **Proof.** A test of A-24 gives each of the 22 files to the material-packing function of each look (which becomes `material()` in A-24d). The numbers that reach the vertices and the uniforms are those of the two tables at the base commit, bit for bit: all 22 names for the retro light, and the 10 names and the 12 fallbacks for the physical light. `examples-3d/modern` changes four materials for the physical light alone (`public/content/materials.json` and `src/main.ts:24`), so its own four files differ from the stock ones only in `physical.albedo` and `physical.emission`.
- **A cone is two cosines, and a flicker has a seed (unit A-24, measured at `65cf8ee4`).** `cone.inner` and `cone.outer` are the cosines of the two half-angles, as `innerCos` and `outerCos` of today's retro light are (`vintage-3d/src/features/settings/settings.ts:30`). The light is full inside `inner` and gone outside `outer`, so `inner` is the larger number, and both lie between -1 and 1. `vintage-3d/src/features/point-lights/lights.ts:25` and `:26` pack the two as the file holds them, with no `Math.cos` on the way, so no angle is rounded. Only the retro light draws a cone today (measured: no light of `modern-3d/src` has one). `flicker` is today's `amplitude`, `rate` and `seed` under the names `amount`, `speed` and `seed`. The strength is multiplied by `Math.max(0, 1 + amount * Math.sin(time * speed * 2 * Math.PI + seed))`, as `point-lights/lights.ts:18` and `:19` do. `seed` is a phase in radians, which sets two lamps of one speed apart. Left out, it is 0. `lessMotion` holds the flicker still, as today.
- **Shading on a material and on one drawn thing (A17, unit A-24e).** `shading` of a material is `lit`, `unlit` or `raw`, by rule S30 of section 5.1. A thing in a scene may say its own in `shading` of its `material3D` component. A game that draws by hand says it in `shading` of a `Placement3D`, and a figure in `shading` of its `FigureOptions3D`. Things with one material and two modes are one draw for each mode. The field is optional and no file of today holds it, so the kind `material3D` keeps its format and the 22 files keep their bytes. It is not a shim and M4A.0 keeps it. There is still one material: `unlit` and `raw` are ways to draw it, and no second type.
- **Values for each instance (A13, unit A-24c).** A field of a `shader` file with `per: 'instance'` is not a uniform of the material. It is a line of the instance block, so a hundred crates with one material and a hundred tints are one draw. A thing in a scene sets its values in `instanceUniforms` of its `material3D` component, and a game that draws by hand gives an `InstanceUniforms3D` with the draw. A value that is left out is the field's `start`. A block holds at most 16 numbers, and a shader that asks for more is an error with its name. Pictures stay fields of the material.
- **A mood is a file that holds every number of the mood (A12, unit A-24a, measured at `65cf8ee4`).** Today the physical light takes a mood from four tables in code: `lightingMoods3D` in `modern-3d/src/features/exposure/moods.ts`, `moodGrades3D` in `3d/src/features/grade/grade.ts:31`, `moodSun3D`, and `moods3D`, which `modern-3d/src/features/tone-map/grade.ts:4` puts together. Each number has one field and goes into its file as the code holds it. The paths in the table are in `modern-3d/src/features`.

  | Today | Read at | In `atmosphere3D` |
  | --- | --- | --- |
  | `lux` and `outdoorLux`, the light for the camera meter | `temporal-aa/frame.ts:16` | `meter`. The two differ for `day` alone, 100,000 and 181,000, so the outdoor day is a file of its own. |
  | `exterior` and `interior`, the gains of lamps | `forward-lights/lights.ts:55` | `gains.exterior` and `gains.interior`. A light says which one turns it with `lamp`, as today. |
  | `emission`, `bloom` and `bounce` | `tone-map/grade.ts:38` | `gains.emission`, `gains.bloom` and `gains.bounce` |
  | `filter` and `grade` of the mood | `look/look.ts:66` | `grade`, written out: the controls of the named preset, and then those of the mood's own grade |
  | `figureRim` | `skinned-pbr/mesh.ts:39` | `figureRim` |
  | `density`, `colour` and `falloff` of the fog | `tone-map/grade.ts:35` | `fog`. The colour stays three linear numbers, because no `#rrggbb` holds `[0.58, 0.74, 0.96]` exactly. `height` is 0, and no node reads it before M4B.1. |
  | The sun of the mood | `look/look.ts:54` | `sun`, with the `kelvin`, the `lux` and the `ambient` that `moodSun3D` holds |
- **`modern` has six files and `vintage` has five.** The files of the physical light are `day`, `dusk`, `night`, `rain`, `fog` and `day-outdoors`. The sixth takes the place of the option `film.exterior`. Outdoors only the day differs: in its meter, in its sun, and in a `temperature` of 0.11 that `tone-map/grade.ts:32` adds when the look sets none. So `day-outdoors` holds those three, the last one in its `grade`, and a scene under the open sky names it. The files of the retro light are `vintage-day` to `vintage-fog`. They are files of their own, because the two lights were tuned apart. The retro light lays no grade of a mood under the grade of the look (`vintage-3d/src/features/adapter/adapter.ts:27`), so their `grade` is empty. The upgrade of a look turns `mood` into the id of the set that its `lighting` had. Any look may name any file. Only the pairs of the two presets are approved pictures.
- **The retro light reads its mood from the file too, and never by its name (A12, unit A-24a, measured at `65cf8ee4`).** Today it takes ten values from the name of the mood: two tables, `daylight3D` and `skies3D`, seven comparisons with `'day'`, `'dusk'` or `'rain'`, and one use of the name as a key. Each has a field now. An eleventh value comes from the game and not from the name: `ambientStrength`, which three examples set beside the mood. Six fields are new: `daylight`, `knee`, `emissiveReflection`, `lowSun`, `lightKey` and `ambientStrength`. They are optional and they stay. None is `@deprecated`, none is a fifth shim, and M4A.0 deletes none. The physical light reads none of the six today, so the six files of `modern` leave them out. `ambientStrength` is not the `ambient` of a sun: that one is the share of the sky for the physical light, and this one multiplies the sky and the light field for the retro light. The paths in the table are in `vintage-3d/src/features`.

  | Today | Read at | In `atmosphere3D` |
  | --- | --- | --- |
  | `daylight3D[mood]`, three linear numbers | `sun-shadow/sun.ts:37`, `transparency/order.ts:48` and `:59`, `figure-shaders/mesh.ts:48` | `daylight` |
  | `zenith` and `horizon` of `skies3D[mood]` | `hybrid-screen/screen.ts:16`, `transparency/order.ts:61`, `atmosphere/atmosphere.ts:13` | `sky.top` and `sky.horizon`. The horizon is also the colour of the haze, as today, so `fog.colour` holds the same three numbers. |
  | `haze` of `skies3D[mood]` | `atmosphere/atmosphere.ts:13` | `fog.density`. `height` and `falloff` are 0. |
  | `knee` of `skies3D[mood]` | `atmosphere/atmosphere.ts:13`, for `point-lights/lights.ts:51` | `knee`: 0.3, 0.3, 0.83, 0.55 and 0.3, from `vintage-day` to `vintage-fog` |
  | `mood === 'day' ? glow * 0.42 : glow` | `atmosphere/atmosphere.ts:59` | `gains.emission`: 0.42 in `vintage-day`, and 1 in the other four |
  | `mood === 'day' ? 0.24 : 1`, for the light that a glowing surface gives back | `transparency/order.ts:65` | `emissiveReflection`: 0.24 in `vintage-day`, and left out in the other four |
  | `mood === 'dusk'`, for the cool and warm tone and for the low horizon | `transparency/order.ts:32`, `hybrid-screen/screen.ts:22` | `lowSun`: 1 in `vintage-dusk`, and left out in the other four |
  | `mood === 'rain'`, for the drops, the wet ground and the screen | `pipeline/pipeline.ts:75`, `transparency/order.ts:60`, `hybrid-screen/screen.ts:22` | `rain`: 1 in `vintage-rain`, and 0 in the other four. Any value above 0 counts. |
  | The name of the mood as the key of the baked light field, when the sun names none | `figure-shaders/mesh.ts:53` | `lightKey`: `day`, `dusk`, `night`, `rain` and `fog` |
  | `settings.ambientStrength ?? 1`, which a game gives beside the mood | `sun-shadow/sun.ts:40`, and in the shader texts `sun-shadow/sun.ts:80` and `:112` and `reflections/finish.ts:54` and `:111` | `ambientStrength`. The five files leave it out, which is 1. The files of three examples hold their own: 1, 0.78, 3.7, 2.35 and 1 from day to fog in `examples-3d/looks`, 2.8 at night in `examples-3d/sectors`, and 1.45 in `examples-3d/physics`. |

  Each number goes into its file as the code holds it. The retro light packs the same uniforms from the fields: a slot that held `Number(mood === 'dusk')` holds `Number(lowSun > 0)`, and one that held `Number(mood === 'rain')` holds `Number(rain > 0)`. So no number that reaches a shader changes, and the five files draw the frames of the corpus. A field that is left out has the value that its line of the type names. In a blend of two files it takes part with that value, and the light field is read with both keys and the share, which `irradianceAt3D` takes today.
- **A sun keeps its kelvin and its sky (A12, unit A-24, measured at `65cf8ee4`).** A Modern sun is `{ direction, kelvin, lux, ambient? }` today, and `sunlight3D` in `modern-3d/src/features/sun-sky/sky.ts:4` makes its colour from the kelvin. No `#rrggbb` holds that colour: 5,900 K gives a green of 244.47 of 255. So a sun has `kelvin` and `ambient`. Both stay, and neither is a shim.
  - **Colour.** With `kelvin`, the physical light takes `t = clamp(kelvin / 100, 10, 400)`. Red is 255 for `t <= 66`, and else `329.7 * (t - 60) ** -0.1332`. Green is `99.47 * Math.log(t) - 161.12` for `t <= 66`, and else `288.12 * (t - 60) ** -0.0755`. Blue is 255 for `t >= 66`, 0 for `t <= 19`, and else `138.52 * Math.log(t - 10) - 305.04`. Each of the three then becomes `Math.pow(clamp(value / 255), 2.2)`. That is `sunlight3D`, moved and not changed (rule P1).
  - **One rule says which colour a light takes, and `colour` cannot disagree.** For a sun the physical light takes `kelvin`, else `linearColour`, else `colour`. The retro light takes `linearColour`, else `colour`, and so do both lights for a light that is no sun. A `#rrggbb` becomes three numbers as each byte divided by 255. `automata check` reports a light with both `kelvin` and `linearColour` as a problem, because one sun would have two exact colours. It also holds `colour` to the one that is exact. With `kelvin`, `colour` is the same three values before the power, each held between 0 and 255 and rounded: `#fff4ea` for 5,900 K. With `linearColour`, it is each number held between 0 and 1, times 255 and rounded: `#ffe6b5` for `[1, 0.9, 0.71]`. Any other value is a problem, and `--write` sets it. With neither, `colour` is the colour. So a swatch in a tool shows what is drawn, up to the rounding.
  - **Sky and power.** The sky gets `clamp(ambient)`. Left out, it gets `clamp(lux / 95000)`, and 95,000 is the lux of today's day sun. The power of the sun is `Math.max(0, lux) / 100000`.
  - **Files and proof.** The six files of `modern` hold the direction, the `kelvin`, the `lux` and the `ambient` of `moodSun3D`. `day-outdoors` holds 5,300 K and the direction `(-1, 0.79, 0.61)`, with the lux and the `ambient` of the day. A test of A-24 gives each of these suns, and one with no `ambient`, to the new light. It compares the colour, the sky and the power with `sunlight3D` of the base commit, number for number.
- **One rule joins the grade of the air and the grade of the look.** The grade that is drawn has the controls of `atmosphere.grade`, and over them those of the look's entry `grade`. A control of the look wins, and one that both leave out is neutral. Today `look/look.ts:66` lays four layers in this order: the mood's preset, the mood's grade, the look's preset and the look's grade. The first two are now `atmosphere.grade` and the last two are the look's entry, so the result is equal, control for control. The look's entry decides whether a grade is drawn at all: with `on: false` none is. A-24a makes this join, and the type `GradeSettings` in `core/render` as the one name of today's `Grade3D`. A-25 names the function that draws it `gradeFilter` and moves no drawing: the passes that grade today go on calling it where they stand (section 5.7).
- **A change of the weather changes the grade.** The step `weather` goes to another `atmosphere3D` file (section 12.1). `module3D` joins the two grades again in the frame in which the atmosphere changes. With a `strength` below 1 every number of the two files is mixed by it, the controls of their grades too, and a control that one file leaves out takes part with its neutral value. A test of A-24a takes each of the six files of `modern` and compares the numbers that reach the grade and the fog of a frame with those of today's tables, one by one.
- The `materials` and `lamps` blocks in `effects3D` move into the new kinds through a format upgrade.
- **Names that clash today.** Each one has a single meaning after unit A-24d. There are no aliases (A2).

| Name today | Where, and what it means there (measured) | After |
| --- | --- | --- |
| `Material3D` | `modern-3d`: physical shading inputs | The one material above. The old fields become `metallic`, `repeat` and the block `PhysicalMaterial3D`, as the table of the two material tables lists them. |
| `Light3D` | `3d`: a sun direction and an ambient number | The one light above. The old pair becomes `SceneLight3D`, a private type. |
| `PointLight3D` | Two shapes. Vintage has `radius` and `strength`. Modern has `range` and `lumens`. | `Light3D` with `type: 'point'` or `'spot'` |
| `Sun3D` | Two shapes. Vintage has a colour and a strength. Modern has kelvin and lux. | `Light3D` with `type: 'sun'`. It keeps `kelvin` and `ambient` of the Modern sun, and `linearColour`, `sunKey` and `shadowRadius` of the Vintage one, whose `strength` is in `retro`. |
| `LightArea3D` | Two shapes. `3d`: a region of a scene with its own lighting. Modern: a centre, a radius and a brightness for exposure. | The region keeps the name. The other becomes `ExposureArea3D`. A lamp with a surface is `Light3D` with `type: 'area'`. |
| `Atmosphere3D` | `vintage-3d`: a union of mood names | The one atmosphere above. The mood names become ids of files, one set for each preset. |
| `ContactPool3D` | The same type written twice, once per look | One type in `3d` |
| `Grade3D` | One type in `3d`, exported a second time by `modern-3d` | One export: `GradeSettings`, beside `gradeFilter` in `core/render` |
| `Filter3D`, `filters3D` | `3d`: a union of six grade preset names, and the table of them. `modern-3d` exports the table again. | Deleted. The six presets are `look3D` files. A screen effect is a `ScreenFilter`. |
| `cloth3D`, `Cloth3D` | Two functions in `characters-3d`: one moves cloth particles, one reads a finished panel. `clothGLSL3D` and `clothWGSL3D` in `3d` are shader text. | `simulateCloth3D` and `readClothPanel3D`. The two texts become one TSL module, `shared/cloth`. |
| `loadPalette3D` | `3d`: loads the material pictures of a built environment. `build-3d`: reads a list of colours. | `loadMaterialPictures3D`, and the `palette` kind |
| `renderGraph3D` | A function that returns pass names | Deleted. `createRenderGraph3D` makes a graph that runs. |
| `vintageLook3D`, `modernLook3D`, `plainLook3D` | Two functions that return a pipeline, and one constant | Same names. All three are functions that return a look definition. |

- A `shader` is one TSL module, so it draws on WebGPU and on WebGL2 with no second text. If its build fails on a backend, the renderer falls back to the standard shader with the same maps, and the console names the module and the backend once. `ShaderProgram.error` holds the same words (section 5.5).
- New names spell `colour`, as 303 places in the source do. The saved field `color` in `shape2D` and `label2D`, and `colors` in particles, change through a version step in the unit that touches the kind.

**Figures on the shared renderer (unit A-22a).** The procedural characters of this framework are Gaussian splats over a skinned body. They are the framework's own work, and section 1.3 keeps them. `three` draws them and decides nothing about them.

- **A splat is an instanced ellipse with the framework's projection.** The splat reader and the sorter are kept. One instanced draw places an ellipse for each splat. Its node material holds the projection of today's splat shader, written once in TSL, with its extent of 1.18 and its cutoff at half opacity. It writes colour, owner and depth in one pass. The spike drew the robot fixture as 287 such ellipses behind a box, in front of it and through it, with zero owner and colour failures against a CPU raster (section 3.11).
- **Skin is the framework's own bone rows.** `skinMatrix` of `shared/skin` reads the same bone rows as today. The `SkinnedMesh` of the library is not used, because the body, the cloth and the splats must follow one set of joints. The test `bone-rows` asks every vertex to follow its joints within one pixel in every look, and it stays.
- **Cloth keeps its simulation in `characters-3d`.** Only the last step, which reads a finished panel in the shader, becomes the TSL module `shared/cloth`.
- **The `figure` example is the proof that is not traded away.** `packages/examples-3d/figure` shows these characters as mesh, as splats and side by side, with cloth in the wind, in both looks. The owner names it `E3-04` and asks that it draws through the swap. A-22a proves the drawing on fixtures: the robot against the CPU raster, the approved splat pictures `statue.txt` and `crate.txt` through the test that reads them with neither file changed, `bone-rows` on both backends, and a clothed figure against the vertices that plain TypeScript works out. A-24d then moves the example itself, and its pictures are part of the review of rule P3. The spike tried no skin and no cloth, so A-22a is the first proof of both.

**Sprites in the world (A17, unit A-25k).** A sprite in a 3D scene is the quad of section 3.6 at a place in metres. Pixel-art figures in a lit room of meshes, the style that is known as HD-2D, need nothing else.

```ts
/** A sprite in a 3D scene. `QuadOptions`, `Shading` and `Billboard` are in section 3.6. */
export type Sprite3D = QuadOptions & {
  /** Where the pivot of the sprite stands. */
  position3D: Vector3D
  /** Read with `billboard: 'free'` alone. Left out, the sprite faces along `+z`. */
  rotation3D?: Quaternion3D
  /** Multiplies the size. 1 when left out. */
  scale?: number
  /** `free` when left out. */
  billboard?: Billboard
  /** A name from `sortingLayers` of the scene. It orders blended sprites. Left out, the first layer. */
  sortingLayer?: string
}
export declare function drawSprite3D(renderer: Renderer, id: string, sprite: Sprite3D): void
```

- **Size and place.** A picture of `w` by `h` pixels is a quad of `w / pixelsPerUnit` by `h / pixelsPerUnit` metres, times `scale`. With `pixelsPerUnit` left out, 100 pixels are a metre. The pivot stands at `position3D`, and it is the middle when it is left out. A figure that stands on a floor says `pivot: [0.5, 1]`.
- **Three ways to face.** `free` keeps `rotation3D`, for a poster on a wall. `y` turns the quad round the upright axis until it faces the camera, so a figure stays upright. `camera` lays it parallel to the screen, for a spark or a marker. The turn is worked out in the vertex stage from the view of the frame. It costs no draw, it follows every pane and every camera, and in a shadow map the quad keeps the facing that it has for the camera of the frame.
- **Shading.** A sprite is `unlit` when it says nothing, `lit` when it says so or names a material that is, and `raw` for exact bytes (rule S30). A `lit` sprite takes the sun, the lamps and their shadows on the face of its quad, bent by `normalMap`. Both sides are lit: the normal turns to the viewer. With `material`, the picture takes the place of the colour map, and the roughness, the metal, the glow and the `shader` of the material hold. With none, a lit sprite is matte.
- **Crisp pixel art.** `filter: 'nearest'` reads one texel and uses no smaller copy of the picture, so a turned, tilted or scaled sprite keeps hard texels.
- **Cutout and shadows.** `cutout` is 0.5 when it is left out. A texel under that share of alpha is not drawn, and the rest is solid: it writes depth and its owner id, and the depth buffer puts it in order with the meshes. With `castsShadow` it is drawn into the shadow maps by the feature `DEPTH_ONLY` with the same test, so the shadow has the outline of the picture.
- **Blended sprites.** `cutout: 0` blends the sprite by its alpha. It is drawn with the clear things of the scene, after the solid ones, in the order of `sortingLayer`, then `order`, then from far to near. It writes no depth and no owner id, as every draw that blends (section 5.3), and it casts no shadow.
- **Picking.** A solid sprite answers through its owner id. A blended or a `raw` one is found by its quad (section 6.4).
- **Clips.** A thing with the components `sprite3D` and `clip2D` shows the picture of the clip, frame by frame. A game that draws by hand asks `clipPicture2D` for the id. The kind and both functions are in `core`, so `3d` imports nothing of `2d`.
- **One draw for many.** Sprites of one atlas, one mode and one material that follow each other are one instanced draw, by the batch of `core/render` that the 2D stage uses.
- **In a scene file.** The component `sprite3D` holds `picture` and the fields of `Sprite3D` but the place and the turn, which are the object's. `sortingLayers` of a `scene3D` lists the layer names from back to front. Both are optional, so `scene3D` keeps its format, and a scene with neither builds no new program.
- *Planned, not measured.* The spike drew cards against the depth of a 3D scene, with both cameras (section 3.11). It lit no card and cast no shadow from one. The first commit of A-25k is the fixture that proves a lit quad equal to a wall of the same material at the same place.

### 5.7 Filters

```ts
export type ScreenFilter = {
  readonly name: string
  /** scene: at render resolution, before upscaling. display: at screen resolution, after it. */
  readonly space: 'scene' | 'display'
  readonly settings: ContentKind
  /** A TSL function from picture to picture (section 5.5). Its input `image` is the picture so far, and `imageSize` its size in pixels. */
  readonly shader: ScreenShader
  /** Named so a player with reduced motion or flashing effects off gets a safe value. */
  safe?(settings: Json, access: FilterAccess): Json
  uniforms(settings: Json, frame: FrameView): Float32Array
}
/** In `core/render`, made with `ScreenFilter`. What `safe` gets of the player's own settings. */
export type FilterAccess = {
  readonly lessMotion: boolean
  readonly lessFlashing: boolean
  /** Every registered presentation flag by its id, with its value for this player (section 7.3). Added by unit A-32a, and absent before it. */
  readonly flags?: Readonly<Record<string, boolean>>
}
/** The 17 controls of `grade`. They are those of today's `Grade3D`. */
export type GradeControl =
  | 'exposure' | 'brilliance' | 'contrast' | 'highlights' | 'shadows' | 'whites' | 'blacks' | 'temperature' | 'tint'
  | 'vibrance' | 'saturation' | 'lift' | 'gamma' | 'gain' | 'vignette' | 'grain' | 'sharpness'
/** The settings of `grade`. A control that is left out has its neutral value. `deband` is added in A-24c. */
export type GradeSettings = Readonly<Partial<Record<GradeControl, number>>> & { readonly deband?: boolean }
export declare const gradeFilter: ScreenFilter
export declare const crtFilter: ScreenFilter
export declare const lcdFilter: ScreenFilter
```

| Filter | Space | In this spec |
| --- | --- | --- |
| `grade` | scene | The existing 17 controls and 6 presets. In 3D it is drawn inside the passes that tone, as today (below). A-24c adds `deband`, off by default. |
| `crt` | display | New. Beam width, scan lines, mask, warp and glow. Off by default. |
| `lcd` | display | New. Sub-pixel grid and slight persistence. Off by default. |
| `pixel` | scene | Name reserved. Vintage Low/High Pixel is a later spec. |
| `paletteSnap` | scene | New in A-25c, as `paletteSnapFilter`. Each colour goes to the nearest one of a palette, compared in Oklab. Its settings name a `palette` file. Off unless a list names it. |
| Custom | either | A studio's own `ScreenFilter`, or a `shader` file with `use: 'filter'` |

- `ScreenFilter` lives in `core/render`, so the same filters work over 2D and 3D pictures. A `scene2D` may hold a list of its own, in the same form (section 3.9).
- Filters are a list in `look3D`: `filters: [{ id, name, settings, on }]`. Order in the list is order on screen inside one space. The list is edited with the same ops as other content.
- **A filter is a function from picture to picture, and a list of filters is a fold.** The spike swapped two filters, and the picture changed as the fold says (section 3.11). In 3D the graph makes one render node of each filter but `grade`, so it gets tracing, budgets and errors for free. In a 2D game with no look the runner for full-screen steps in `core/render` runs the same list over the picture of the stage. In a game with a look the filters cover the stage and the world together, because both are in one picture (rule S29). The shader is one `ScreenShader` for both. There is no second form of it and no binding to fill in.
- **`grade` is one function, and in 3D the passes that tone call it (unit A-25).** Today `tone` in `look/shaders.ts` is the grade and the tone curve in one. Exposure and white balance come before the curve, and contrast, saturation, the vignette and the grain come after it. Four places call it: the two forward programs of Modern (`pbr/low.ts`, `pbr/high.ts`), `composite` of Modern (`post/post.ts`), which also sharpens, and the screen pass of Vintage (`vintage/screen/shaders.ts`). A node of its own after those passes would grade a picture that is toned already, and every frame would change. So `gradeFilter` in `core/render` is that one function with its `GradeSettings`, written once in TSL, and the same passes call it where they call `tone` today. No pass is split. In a 3D look the entry `grade` of the filter list holds the settings and says whether a grade is drawn, and it adds no node. Its place is fixed by the passes, before every other filter of the list, and `automata check` notes a list that puts another scene filter in front of it. In a 2D game no pass holds it, so there `gradeFilter` is a step of the runner like any other filter. The tone curve is off in 2D. A 2D picture holds display values already, and `tone` skips both of its curves when the curve setting is below zero (`film[4].x < 0`), which is the value that 2D gives. So neutral settings leave a 2D picture unchanged, and a test of A-25 reads equal bytes. Whether the grade of 3D becomes a node of its own is a question for M4A.0, with pictures that the owner approves.
- **The CRT filter is written from the physics of the screen and not from another shader.** The author of A-25 starts from the signal: a line of light with a Gaussian profile, whose width grows with brightness, a mask of red, green and blue stripes, and a curved glass. The unit writes these equations in its description first. Nobody opens an existing CRT shader for it. If somebody wants to use published code instead, its licence is read at the original source and recorded in `THIRD_PARTY_NOTICES.md` before a line is copied.
- The shell's HUD and menus are HTML above the canvas, so a filter never distorts text. A screen inside the scene uses a `RenderTexture` with its own filter list.
- **Debanding (A13, unit A-24c).** A soft sky or a dark wall shows steps of colour when the picture is cut to eight bits. `deband` in the settings of `grade` adds a small fixed pattern of noise just before that cut, as the feature `DEBAND` of the grade shader. The pattern depends on the pixel alone and not on time, so a still picture stays still and a capture is repeatable. It is off by default, so no program hash and no approved picture changes before Gate A. Whether a preset turns it on is decided with the pictures of M4B.
- **The hybrid CRT and LCD screen is not a public filter (A12).** `crt` and `lcd` above are generic, written new and MIT, and they stay. The hybrid screen of Vintage is something else: a custom look that today sits in `vintage-3d` behind the setting `hybridScreen`. It stays in place through Gate A as the fourth shim of section 5.6, because approved pictures use it. M4A.0 then removes it from this repository, before the first publish in M5.0. It lives on as a private `ScreenFilter` in its owner's own repository, and M4B.8 proves that it plugs in through the public seam alone. Nothing in this repository names it after that.
- The CRT and LCD pictures are new, and both are off by default, so no approved frame changes. **A-25 makes the pictures that the owner decides on.** For each of the two filters it renders four stills through `automata shot`: a 2D scene and a 3D scene, each at desktop size (1920 by 1080) and at phone size (390 by 844 at three pixels to one). `automata shot` has neither size today. It knows `phone` (375 by 667), `tablet` and `computer` (1440 by 900). A-25 adds `phone-390` and `computer-1920` to the list `sizes` in `tools/src/features/browser/open.ts:84-88` and to the choices of `--size` in `tools/src/features/commands/shot.ts:25`. The three old ones stay as they are. Beside each stands the same frame with the filter off. An independent visual review looks at them before the merge. They are provisional until the owner signs them off at `[!]` Gate A (section 10.6). They are new files, and no approved golden picture changes.

### 5.8 Editor overlay

- The overlay is drawn last, after the display filters and at screen resolution. In 3D it is one render node, `editor-overlay`, and may read depth to hide lines behind objects. In 2D it is the last layer of the stage, above everything else. Only `editorModule3D()` or `editorModule2D()` adds it.
- It draws `Gizmos3D`, and the marks that a tool sends: selection outlines, light and camera icons, sector plans, handles and the grid. Its data lives in the `Renderer`. `Simulation` has no reference to it.
- **An editor camera for drawing only.** `editorCamera3D(renderer, view)` draws the frame from another place, in perspective or orthographic, while the game's own camera goes on unchanged. The simulation cannot see it, so looking around in an editor never changes a hash. `editorCamera2D(renderer, view)` does the same with pan and zoom.
- `readTargets`, film capture, golden pictures and `RenderTexture` do not contain the overlay. A test draws one frame with and without an active overlay and compares the target hashes.
- A production build that does not add the editor module contains none of its code. The bundle test checks this.

```ts
export type EditorView2D = { position2D: Vector2D; zoom: number }
/** `null` gives the picture back to the game's camera. */
export declare function editorCamera2D(renderer: Renderer, view: EditorView2D | null): void
export declare function editorCamera3D(renderer: Renderer, view: CameraView3D | null): void
export declare function editorModule2D(): Module
export declare function editorModule3D(): Module

/** One thing drawn over the picture. Places are in the world: pixels in 2D, metres in 3D. In `core`. */
export type OverlayMark =
  | { type: 'line'; from: Place; to: Place; width: number }
  | { type: 'box'; low: Place; high: Place; turn?: Quaternion3D }
  | { type: 'ring'; centre: Place; radius: number; facing?: Vector3D }
  | { type: 'cone'; tip: Place; direction: Place; angle: number; length: number }
  /** The edge of a thing, found in the `owner` picture. */
  | { type: 'outline'; thing: string }
  | { type: 'label'; at: Place; text: string }
export type OverlayScene = {
  readonly marks: readonly (OverlayMark & {
    /** Given back by a pick, so a handle can be grabbed. */
    readonly id?: string
    /** The tool's own word, such as `grid` or `colliders`. A pane shows a list of them. */
    readonly layer: string
    readonly colour: string
    /** What happens where something solid is in front. */
    readonly behind: 'faint' | 'hidden' | 'onTop'
  })[]
}
/** Replaces all marks. `null` removes them. */
export declare function editorOverlay(renderer: Renderer, scene: OverlayScene | null): void

/** One window onto the running game. All panes show one simulation and use one renderer. */
export type ViewPane = {
  readonly id: string
  /** Its place on the canvas, in CSS pixels. */
  readonly area: Rectangle
  readonly view:
    /** The game's own camera, in 2D or 3D. Made in A-25. */
    | { type: 'game' }
    /** Perspective in A-25. Orthographic, for a front or side view, from A-26 on. */
    | { type: 'free'; camera: CameraView3D }
    /** From above, orthographic. `cutAt` is a height in metres. Made in A-26. */
    | { type: 'plan'; camera: CameraView3D; cutAt?: number }
    /** A 2D scene with the editor's own pan and zoom. Made in A-25. */
    | { type: 'flat'; view: EditorView2D }
    /** The planes of a 2D scene tilted and pulled apart, so a person can see their order. Made in A-25b. */
    | { type: 'layers'; view: EditorView2D; spread: number }
  /** A share of the full size, from 0.25 to 1. */
  readonly resolution: number
  /** A pane that is not in use can be drawn less often. */
  readonly framesPerSecond: number
  /** The layers of the overlay to show here. */
  readonly show: readonly string[]
}
/** At most three. `null` gives the whole canvas back to the game. */
export declare function editorPanes(renderer: Renderer, panes: readonly ViewPane[] | null): void
```

- Every pane has its own targets and its own history (section 5.3). The first pane is the main picture. Each of the others is drawn into its own picture, with `renderView3D` in 3D and by drawing the same 2D stage again in 2D, and is then put on the canvas. Moving the camera in one pane never blurs another.
- `editorOverlay`, `editorPanes` and the types they take live in `core`, because a tool uses the same two calls for both kinds of game. `Quaternion3D` moves there with `multiplyQuaternions3D` in A-05a.
- A pane with `type: 'game'` holds what the player would see, with no marks unless `show` names them.
- **The kinds of pane come in three units.** Each unit adds its forms to the type when it can draw them, so the type never promises a pane that does not work.

| Unit | Panes |
| --- | --- |
| A-25 | `game`, `free` with a perspective camera, and `flat` |
| A-25b | `layers`, because it needs the planes of that unit |
| A-26 | `plan` with `cutAt`, and `free` with an orthographic camera for front and side views |

### 5.9 Capability and fallback matrix

| Capability | WebGPU | WebGL2 |
| --- | --- | --- |
| Plain and Vintage looks | Yes | Yes, same picture within the current test tolerance |
| Modern Low | Yes, `rgba8unorm` targets | Yes |
| The backend | WebGPU, where the browser has it | The library's own fallback. The classic `WebGLRenderer` is never loaded (A14). |
| 2D and 3D in one picture with one depth buffer | Yes | Yes |
| The `modern` preset at `medium`, `high` and `ultra` | Yes | **No** through Gate A (A4). `fit` sets the lines to their `low` values. The player gets `low`, and the setting says which pass and why. One TSL source could build more there, and M4A.0 asks again with phone numbers. |
| PBR, one shadow cascade, FXAA | Low and up | Low |
| HDR targets, temporal AA, clustered lights, refraction, motion vectors, bloom, exposure | Medium and up | No |
| GTAO | High at half size, Ultra at full size | No |
| Local shadow maps, caustics | High and up | No |
| Irradiance volumes, baked lightmaps | All Modern tiers that support them today | Low as today |
| Splat figures | Yes | Yes |
| Orthographic cameras | Yes | Yes |
| `grade`, `crt`, `lcd` filters | Yes | Yes |
| 2D sprites, tilemaps, planes, haze and palette snap | Yes | Yes |
| Sprites in a 3D scene, the three ways to face, `unlit` and `raw` on every drawn thing | Yes | Yes |
| Lit sprites with cutout shadows, on a 2D stage and in a 3D scene | Yes | Yes, with the passes that the level has there |
| Custom filter or material | Yes, one TSL module | Yes, the same module. One that needs compute is left out there, with a note of `automata check`. |
| Compute nodes, `light-clusters` | Yes | No. `fit` turns `clusteredLights` off, the forward pass tests every light, and `lowered` gives the reason (A12). A node of a game with `compute: 'optional'` is left out in the same way. Only a node that says `compute: 'required'` stops the graph when it is built, with its name (section 5.4). |
| `RenderTexture`, `owner` picking, editor overlay | Yes | Yes. The owner id is two 8-bit channels on both, because an integer target fails here. A draw that blends writes no id on either, with `OES_draw_buffers_indexed` or without it (section 5.3). |
| Extensions | Not applicable | The library asks for twelve when it starts, and the framework's own code for one, `WEBGL_lose_context`. A test holds the recorded list, and no picture of today needs one (section 5.3). |
| GPU timing | With `timestamp-query`, read through `GPUTimer` | No. CPU time only. |
| The stencil, global values, values for each instance, debanding | Yes | Yes |
| Warm pipelines | `compileAsync` of `three`, over `createRenderPipelineAsync` | `compileAsync`, one program between two frames of the loading screen. The library asks for `KHR_parallel_shader_compile` when it starts, and A-21a measures what that is worth (sections 5.3 and 5.5). |

Fallback order stays: lower resolution scale, then Medium, then Low, then Vintage. A lost device rebuilds the render owner from the plan and the `Renderer`. The simulation, the host and the settings keep their state, because none of them lives in the renderer (section 11.3).

The budgets of `modernTiers3D` do not change: passes, triangles, draws, figures, texture memory, GPU memory, heap and GPU time for each tier. The graph trace is compared with them in the existing budget tests, and nothing reads one while it draws. With `three` under the graph, a pass is a step of a node (section 5.4) and the memory is the render owner's own sum (section 5.3). A-24d shows the budget tests with those counts. If the library's inner work moves a budget, the unit names it and asks the owner, as rule 10 of section 10.1 says for a time. The number of lights keeps its numbers too. The forward pass reads it for every frame, so it is a line of `PassSettings3D` (section 5.2). The pixel ratio of the tier table is a line that the presets leave out, because one example alone reads it today. A budget belongs to a quality level by its name. What a level turns on is in `qualityPresets3D` and in the file, and this table says only what the device can run.

---

## 6. Ergonomics and the development spine

### 6.1 The one-page surface

`docs/cheatsheet.md` lists the whole beginner surface on one page, in the order a game needs it. A test extracts each line and compiles it, so the page cannot name a function that does not exist. The target is at most 120 lines.

| Group | Calls |
| --- | --- |
| Start | `startGame(defineGame({ modules, shared, traits, systems }))`, `module2D()`, `module3D({...})` |
| Your things | `const yard = shared('yard', { player: {...} })`, then `const { player } = simulation.shared(yard)` |
| Your functions | `systems: { onStart, onTick, onPrepare, onDraw }`, and `group('combat', [applyHits], { after: ['movement'] })` |
| Your files | `simulation.content(scene2D, 'yard')`, `placeOf2D(scene, 'coin')` |
| Input | `isDown(simulation, action)`, `wasPressed`, `takePress`, `heldTicks`, `stick` |
| Many things | `trait`, `relation`, `simulation.spawn`, `simulation.query(enemy, position2D)` |
| Chance and end | `random(simulation)`, `win(simulation)`, `lose(simulation)` |
| What happened | `simulation.trigger(Events.hit, { position2D: guard })`, `event`, `observe`, and rows in `config/feel.json` |
| Time | `timerAfter(simulation, ticks)`, `timerDone`, `gameTick`, `startTween`, `startTimeline`, `startScene`, `stopScene` |
| Sound and words | `playSound(simulation, id)`, `playMusic`, `popup`, `notice`, `hint` |
| 2D | `clear2D(renderer)`, `drawRect2D`, `drawCircle2D`, `drawLine2D`, `drawText2D`, `drawSprite2D`, `drawTilemap2D`, `drawEntities2D`, `view2D` |
| 2D scene, camera and movement | `playClip2D`, `cameraRig2D`, `useCamera2D`, `drawOnPlane2D` |
| 3D scene | `loadScene3D`, `loadEnvironment3D`, `loadCharacter3D`, `spawnFigure3D`, `drawSprite3D`, `playClip3D`, `changeObject3D`, `placeOf3D` |
| 3D view | `cameraRig3D`, `useCamera3D`, `cameraRay3D`, `project3D` |
| 3D shapes | `createMeshBox3D`, `createMeshSphere3D`, `createMeshCapsule3D`, `createMeshCylinder3D`, `createMeshPlane3D`, `createMeshHeightmap3D` |
| Images | `createImageColour`, `createImageGradient`, `createImageChecked`, `createImageNoise` |
| Questions | `distance2D`, `distance3D`, `rayBox3D`, `raySphere3D`, `rayTriangle3D`, `rayMesh3D`, `boxesTouch3D`, `worldQuery3D`, `worldQuery2D` |
| Debug | `drawGizmoLine3D`, `drawGizmoBox3D`, `drawGizmoSphere3D`, `drawGizmoText3D` |

**S11. Full words, no exception (A8.5).** The mesh and image names say `create` in full, so the full-word check has no allow-list entry for them. `createImage*` lives in `core`, because 2D games need it too, so it needs no suffix.

Generated meshes and images are pure functions. The noise functions take a seed. They return plain arrays, so they work in Node, in bakes and in tests.

### 6.2 `CameraRig3D`

```ts
export type CameraMode3D = 'orbit' | 'shoulder' | 'firstPerson' | 'rail' | 'fixed'
export type CameraRig3D = {
  readonly id: string
  mode: CameraMode3D
  readonly pose: DeepReadonly<CameraPose3D>
}
export type CameraPose3D = {
  position3D: Vector3D
  target3D: Vector3D
  projection: Projection
  yaw: number
  pitch: number
}
export type CameraRequest3D = {
  mode?: CameraMode3D
  /** Whom it follows. */
  target?: Subject
  /** A camera that stands in the scene file, by its path. It brings its own mode and settings. */
  camera?: string
  shot?: CameraShot3D
  /** Turns round a point. The camera keeps its distance and height, and its aim moves to the point. */
  orbit?: { centre3D: Vector3D; /** From -720 to 720, and not 0. Positive turns right. */ degrees: number; ticks: number }
  rail?: CameraRail3D
  /** How many ticks the camera takes to come here from where it was. 0 is a cut. Left out, it is `blend` in the cameras3D file. */
  blendTicks?: number
  /** For the blend, the turn and the ride. `smooth` when left out. */
  ease?: 'smooth' | 'straight'
  priority?: number
}
/** A projection that is left out stays as it was. */
export type CameraShot3D =
  | { position3D: Vector3D; target3D: Vector3D; projection?: Projection }
  /** From the place of a scene object, by its path, along its own -z. */
  | { object: string; projection?: Projection }
/** `id` names a `path3D`. A place on a rail counts its points: 0 is the first, 1 is the second, 1.5 is halfway to the third. */
export type CameraRail3D =
  | { id: string; /** 'follow' stays at the place nearest to the target. */ at: number | 'follow' }
  /** A ride. From the first point to the last one when `from` and `to` are left out. */
  | { id: string; from?: number; to?: number; ticks: number; /** Without it the aim stays as it was. */ aim3D?: Vector3D }
export declare function cameraRig3D(simulation: Simulation, settings: string): CameraRig3D
/** Returns the request's id. Give it to `releaseCamera3D` when the shot is over. */
export declare function useCamera3D(simulation: Simulation, request: CameraRequest3D): string
export declare function releaseCamera3D(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void

/** A starting preset for a rig. It fills fields and walls off nothing: every field can be changed after. */
export type CameraPreset3D = 'isometric' | 'topDown' | 'overShoulder' | 'firstPerson' | 'fixedAngle'
/** What a preset starts a rig with. Every other field keeps the default of its mode. */
export type CameraStart3D = {
  readonly mode: CameraMode3D
  readonly projection: Projection
  /** Degrees. */
  readonly pitch?: number
  readonly yaw?: number
  /** False keeps the player from turning the camera. */
  readonly turns?: boolean
}
export declare const cameraPresets3D: Readonly<Record<CameraPreset3D, CameraStart3D>>

/** A line through points in the world. A camera rail, a moving platform, a patrol, a cable and a chain of bones can all follow one. */
export type PathFile3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'path3D'
  closed?: boolean
  /** `straight` joins the points with lines. `smooth` rounds them. */
  curve: 'straight' | 'smooth'
  points: readonly { id: string; position3D: Vector3D }[]
}
export declare const path3D: ContentKind<PathFile3D>
/** The place at `at`, which counts the points as a rail does. Pure. */
export declare function pathPoint3D(path: DeepReadonly<PathFile3D>, at: number): Vector3D
/** The length from the first point to `at`, in metres. The whole line when `at` is left out. */
export declare function pathLength3D(path: DeepReadonly<PathFile3D>, at?: number): number
/** The place on the path that is nearest to a point, as a number for `at`. A rail in `follow` uses it. */
export declare function nearestOnPath3D(path: DeepReadonly<PathFile3D>, point3D: Vector3D): number
```

A request names at most one of `mode`, `camera`, `shot` and `orbit`. `rail` stands alone or with `mode: 'rail'`. `automata check` reports two in a file, and `useCamera3D` throws the same sentence.

| Mode | Built from |
| --- | --- |
| `orbit` | `createOrbitCamera3D`, `updateOrbitCamera3D`, `orbitShot3D`, unchanged |
| `shoulder` | `createShoulderCamera3D`, `updateShoulderCamera3D`, `shoulderShot3D`, unchanged |
| `firstPerson` | New. The look input and angle code of `shoulder` with a zero-length arm at the eye socket |
| `rail` | New. The camera rides a `path3D`. The paused rail-camera draft is the source to port. |
| `fixed` | A scene object or a shot |

- The rig is simulation state, as the cameras are today, because `moveDirection3D` turns a stick by the camera's yaw. The angles, the arm and the request stack are saved, and the pose is worked out from them each tick.
- **A blend is counted in ticks, so it is saved too.** While one runs, the rig holds the pose it began from and the number of ticks that have passed. A game that is saved in the middle of a blend goes on at the same tick of it after the load, and a rollback repeats it. Two things only are presentation and live in the `Renderer`: the camera shake of the feel table, and the smoothing between two ticks by `tickProgress` (section 2.4).
- `useCamera3D` keeps a small stack in saved state, and `useCamera2D` uses the same stack code from `core`. The highest priority wins, and the newest wins a tie. Section 12.1 builds `CameraDirector3D` on it.
- The camera collision arm and wall fade work the same in every mode that has a target.
- A-26 moves `cameras3D` to format 3, which adds `firstPerson`, `rail` and `fixed` blocks and an optional `projection`. A file with only `fieldOfView` reads as perspective. The upgrade changes no result. Format 2 is the one from A-14, which writes `speed` in degrees (section 4.2). As a rule, a unit that changes a kind takes the next free number, and this spec names the number only where two units change one kind.

**`@pmndrs/klipp` draws the camera, and the simulation keeps the numbers (A19).** The owner approved the package at exactly 0.20.1 on 2026-12-24. That takes back choice F1 of the camera design of 2026-12-20, which used no camera library. *Planned.* The facts about the package below were read in its published files on 2026-12-24.

- **The simulation half does not change.** The angles, the arm, the request stack, the ticks of a blend and the place on a rail are the framework's own sums in saved state, as the list above says. `CameraRig3D.pose` is their result. `moveDirection3D`, a rule, a pick inside the simulation and every test of a pose read that half. The library never writes it.
- **The drawing half is the library.** One adapter in `packages/3d/src/cameras/` is the only code that imports `@pmndrs/klipp`. In `onPrepare` it gives a rig that asks for it one virtual camera, hands it the saved values as its targets, and draws the pose that the library works out.
- **Why two halves.** The core entry of 0.20.1 imports no `three`. It calls the engine's own `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2` and `Math.exp`, it reads `performance.now()` for the time of an impulse, and a noise with no seed takes `Math.random()`. The audit of 2026-12-23 got two digests from `Math.sin` in two engines. So rule 3 of section 8.6 holds here: the library may draw, and it never feeds a hash. The adapter gives every noise a seed from the simulation. It takes every time from `gameTick` and `tickProgress` and never from a clock. A blend is drawn at the tick that the saved state counts.

| Part of the library | What the adapter uses it for |
| --- | --- |
| `OrbitFollowBody` | The drawn body of an `orbit` or a `shoulder` rig that asks for damped following |
| `SplineDollyBody` | The drawn body on a rail. The points come from the `path3D`, and the place on it from saved state. |
| `HardLookAtAim` | The aim of `fixed`, and of a rail with `aim3D` |
| `PanTiltAim` | The aim of `firstPerson`, from the saved angles |
| `FollowZoomExtension` | A target that keeps its size on the screen |
| `ConfinerExtension` | A camera that stays inside a named volume |
| Blends by priority | The drawn blend between two requests. The stack, the priorities and the ticks stay saved state. |
| Impulse and noise | The camera part of the feel table (section 2.14). Under `lessMotion` both draw nothing. |
| `addExtension` | The framework's collision arm and wall fade join as two extensions, so they act on every drawn pose |

- **A rig that names no part of the library draws the pose of the simulation, bit for bit.** Format 3 of `cameras3D` gets three optional fields for each rig: `body`, `aim` and `extensions`. Every file of today leaves them out, and so do the five presets. So the perspective frames of the corpus stay equal, and the six request patterns still give the reference pose at every tick.
- **Every part of the library is asked for by name.** Only a rig that names a `body`, an `aim` or an extension gets a virtual camera. A rig that names none gets none, so it also gets no blend, no impulse and no noise of the library. The blend between two requests is then the framework's own, counted in ticks as above, and the camera part of the feel table is the shake that the `Renderer` adds today. The library draws a blend only between two rigs that each have a virtual camera. Nothing of the library is ever on by default.
- **Two units.** A-26 makes the rig, the request stack and format 3 with the three fields. Until A-26b they draw nothing, and `automata check` says so in a note. A-26b adds the package and the adapter. One fixture rig names a body, an aim and an extension. Its picture is new, with an independent visual review and the owner's look at Gate A.
- **The drawn camera may trail the saved one.** A damped body arrives later than the saved yaw. A stick still turns by the saved yaw. At rest the two are equal, and a test holds that (risk K-62).
- **Tests.** A-26b deletes `CAM-2 no workspace package depends on klipp` from `packages/3d/tests/architecture.test.ts`. In its place a test finds the import only under `packages/3d/src/cameras/`, and the import test of risk K-52 fails when a system or a simulation file names the package. A play with a body of the library, a shake and a blend is replayed, saved in the middle and rolled back, and its state hash is equal each time in V8 and in JavaScriptCore.
- **2D.** `useCamera2D` shares the stack code of `core` and uses no part of the library. Neither `core` nor `2d` depends on it.

**Presets are starting values, not kinds of camera (A12).** A top-down game and an isometric game do not need a mode each. Each is the `orbit` mode with an orthographic `Projection` and a fixed angle. So the five names below fill fields that already exist, and an author changes any of them after.

| Preset | `mode` | `projection` | It also starts with |
| --- | --- | --- | --- |
| `isometric` | `orbit` | Orthographic | `pitch` 35.264, `yaw` 45, `turns` false |
| `topDown` | `orbit` | Orthographic | `pitch` 89, `yaw` 0, `turns` false |
| `overShoulder` | `shoulder` | Perspective | The defaults of `shoulder` today |
| `firstPerson` | `firstPerson` | Perspective | The arm of length zero at the eye socket |
| `fixedAngle` | `fixed` | Perspective | A shot from the place of a scene object |

- Format 3 of `cameras3D` also gets `turns` and `preset` for each rig. `preset` is a label, as in `look3D`: nothing is read through it. A tool that makes a rig copies the values of `cameraPresets3D` into the file, and the file holds plain fields from then on. So a later change to a preset cannot change a game that is already made.
- A test makes a rig from each preset and compares its pose for a target at the origin with the row above. Under `isometric` and `topDown` a box has the same size near and far.

**A rail is a `path3D` (A13).** The draft `#396` has a rail of points for the camera alone. A platform, a patrol, a cable and a chain of bones need the same line. So there is one kind, `path3D`, and no kind `rail3D`. The camera mode keeps the name `rail`, and `rail.id` in a request names a `path3D`. The curve between two points is the one function in `core` that `path2D` uses too (section 3.5). `pathPoint3D` depends on the file and on `at` alone, so a ride is the same in a replay. The old `camera.rail` call keeps its `rail` field, and the upgrade in A-27 writes the same id.

**The six camera calls of today, and what each becomes.** The schemas are in `extensions/camera-steps-3d/steps.ts`. Each of them becomes one request, which A-26 makes and tests. The upgrade of `sequence` files comes later, in A-27. It turns each call into a `camera3D` step (section 12.1) and loses no field. `n` is `ticksFromSeconds(seconds)`.

| Today | `shot` of the step | `ticks` of the step |
| --- | --- | --- |
| `camera.cut` with `position3D` and `target3D`, or with `object`, and `fieldOfView` | `{ shot, blendTicks: 0 }`. `fieldOfView` becomes `projection`. | 1 |
| `camera.move` with the same, `seconds` and `ease` | `{ shot, blendTicks: n, ease }` | n |
| `camera.orbit` with `around3D`, `degrees`, `seconds`, `ease` | `{ orbit: { centre3D, degrees, ticks: n }, ease }` | n |
| `camera.rail` with `rail`, `from`, `to`, `target3D`, `seconds`, `ease` | `{ rail: { id, from, to, ticks: n, aim3D }, ease }` | n |
| `camera.blend` with `camera` and `seconds` | `{ camera, blendTicks: n }`. Without `seconds` there is no `blendTicks`. | n, or the blend of the file |
| `camera.reset` with `seconds` | `{ release: true, blendTicks: n }`. Without `seconds` there is no `blendTicks`. | n, or the blend of the file |

*Measured:* only the schemas exist today. No code moves a camera by them yet. The rules for the movement are in the approved design of 2026-12-20 for cutscenes. The proof is in two parts:

- **A-26 tests the camera alone.** One test for each row makes the request of the second column with `useCamera3D` or `releaseCamera3D`. It compares the pose of `cameraRig3D` at every tick with a short reference in the test that follows those rules. It also stops each one in the middle, saves, loads and compares the rest. No `sequence` file is read.
- **A-27 tests the files.** It reads an old `sequence` file with all six calls, upgrades it, replays it, and finds the same poses. A run that ends with no release step gives the camera back with a cut, as that design says.

**Orthographic 3D.** A top-down game, a strategy map and every editor plan view need a camera with no perspective. Today the whole path assumes one: `projection3D` takes `fieldOfView`, and `projectWithDepth3D` returns `w` as the distance, which is always 1 in an orthographic view. `Projection` (section 5.4) replaces `fieldOfView` in `CameraPose3D`, `CameraRequest3D`, `CameraView3D` and `cameras3D`. A-26 then changes each place that divides by depth:

| Place | Change for orthographic |
| --- | --- |
| `projection3D` | A new `orthoLens3D(height, aspect, near, far)` beside the perspective lens, with depth from 0 to 1 as today |
| `projectWithDepth3D` | It takes the view matrix too, because the joined matrix alone cannot give the distance. The new signature is below. In orthographic `distance` is the depth in view space. In perspective it is still `w`. |
| `cameraRay3D` and picking | The ray starts on the near plane at the pointer, and all rays are parallel |
| Shadow cascades | The slices are boxes and not cut pyramids. One cascade is enough, and its fit uses the same function. |
| Splat figures | The size of a splat in pixels is `size * screenHeight / projection.height`, with no division by depth |
| Light clusters | Slices are equal in depth and not logarithmic. The tile boxes are straight. |
| GTAO, fog, water and temporal AA | View position from depth uses one shared TSL module, `shared/view-position`, with a feature `ORTHOGRAPHIC` |
| Level of detail and texture detail | From `projection.height` in place of distance |
| Camera collision arm and wall fade | Unchanged. They work with positions. |

```ts
/** Everything that turns a place into a pixel. Made once for each view and frame. `Matrix4` is today's type. */
export type CameraMatrices3D = {
  /** From the world to the space of the camera. */
  readonly toView: Matrix4
  /** From the world to the picture. This is the one matrix that is passed around today. */
  readonly toPicture: Matrix4
  readonly projection: Projection
}
export declare function cameraMatrices3D(camera: CameraView3D, shown: View): CameraMatrices3D
export declare function project3D(camera: CameraMatrices3D, shown: View, point: Vector3D): Projected3D
/** `distance` is in metres in front of the camera, in both projections. */
export declare function projectWithDepth3D(
  camera: CameraMatrices3D,
  shown: View,
  point: Vector3D,
): Projected3D & { distance: number }
```

Perspective results stay equal bit for bit, because its branch keeps today's arithmetic. Each row has a test with a box of known size: its picture must have the same number of pixels near and far.

### 6.3 `BoneSocket3D`

```ts
export type BoneSocket3D = {
  readonly id: string
  readonly joint: string
  position3D: Vector3D
  rotation3D: Quaternion3D
}
/** In the world. `Matrix4` is today's type: 16 numbers, column by column. */
export declare function socketPose3D(simulation: Simulation, figure: Entity, socket: string): Matrix4
export declare function attachTo3D(simulation: Simulation, item: Entity, figure: Entity, socket: string): void
export declare function detach3D(simulation: Simulation, item: Entity): void
```

Sockets are part of `figure3D`. The pose already lives in the simulation (`pose3D`), so a socket pose is deterministic and can start a hit test. `attachTo3D` is a Koota relation, so it is saved. A character's prop, a light in a hand and an effect origin all use the same call.

### 6.4 Rays, boxes and picking

```ts
export type Ray3D = { readonly origin3D: Vector3D; readonly direction3D: Vector3D }
export type RayCollision3D = { distance: number; position3D: Vector3D; normal3D: Vector3D } | null
export type BoundingBox3D = { readonly low3D: Vector3D; readonly high3D: Vector3D }

export type PickLayer = 'interface' | 'gizmo' | 'object' | 'ground'
export type PickResult = {
  readonly layer: PickLayer
  readonly id: string
  readonly entity: Entity | undefined
  readonly position2D?: Vector2D
  readonly position3D?: Vector3D
}
export type Picking = {
  /** Interface first, then gizmos, then what is drawn, then physics. */
  at(x: number, y: number, options?: { layers?: readonly PickLayer[] }): Promise<PickResult | undefined>
  hovered(): PickResult | undefined
}
export declare const picking: RendererKey<Picking>
```

`PickResult` and `Picking` live in `core`. The name does not hide TypeScript's own `Pick`. A 2D stage answers with entities and interface elements, and a 3D stage uses all four layers.

- `object` picks read one pixel of the `owner` target, so they match what the player sees, including splats and cut-out materials. The read is asynchronous on WebGPU.
- **A sprite is picked as it is drawn (A17, units A-25k and A-29).** A solid sprite writes its `owner`, so a clear texel of its picture lets the pick through to what stands behind. A blended or a `raw` sprite writes none. `Picking` finds it with a ray against its quad, on the layer `object`, and the nearer of the two answers is the result. A 2D stage answers in the same way.
- `ground` picks use `worldQuery3D().sight`, from the eye along the ray of the pointer, which is exact and immediate. `WorldQuery3D` has no `ray`: its four questions are `ground`, `sweep`, `sight` and `areasAt`.
- **A ray against a mesh is fast for a tool (A16, unit A-29).** The `owner` target says which thing is under the pointer. An editor also asks where on its mesh, and a ray against every triangle is slow: 300 rays took 1,335 ms on the test mesh of the audit. `three-mesh-bvh` 0.10.1 builds a tree for a mesh once, in 27 to 41 ms, and the same rays then took 16 ms with equal distances. `Picking` and the rays of an editor use it, on the meshes that the renderer already holds. `rayMesh3D` keeps its plain form for code that has no renderer.
- **A tree never changes what is drawn.** Every tree is built with `indirect: true`. Without that option `MeshBVH` sorts the index of the geometry that it is given, and 3,046 of the 3,072 entries of the audit's mesh moved. The renderer draws from the same index. A test hashes the index and the vertex data of a mesh before and after its tree is built and finds them equal.
- **No ray that the simulation reads goes that way.** A shot, a line of sight and a ground pick go through Rapier and `worldQuery3D`, inside `onTick`, as before. The tree is never part of a hash. It also stays out of the light baker: `occlusion.ts` of `build-3d` has its own tree in 64-bit numbers with fixed tie-breaking, and another tree could move baked light (A15).
- The shell's elements win over the canvas. The browser's own hit test decides this, with the same rule the touch controls use.
- **A pick is a view of one frame, so it cannot decide a simulation result by itself.** A click that affects the game becomes a recorded command with the entity's saved number. A gameplay ray, such as a shot, uses physics inside `onTick`.

### 6.5 `Gizmos3D`

`drawGizmo*3D(renderer, ...)` and `drawGizmo*2D(renderer, ...)` add one line, box, sphere or label for this frame. The list is cleared after the overlay node runs. The calls take `Renderer`, so a simulation system cannot make them. In a build without the editor module they do nothing and the bundler removes them.

### 6.6 `Remote`: the development bridge

`Remote` is a small set of named requests as JSON-RPC 2.0 messages. It lets a tool look at a running game. How the messages travel is a port, so the same handlers work in a browser tab, in a frame and on a tablet.

```ts
/** Carries messages both ways. It knows nothing about what they say. */
export type RemotePort = {
  /** `bytes` go beside the text and never inside it. A page hands them over without a copy. */
  send(message: string, bytes?: readonly ArrayBuffer[]): void
  onMessage(listener: (message: string, bytes: readonly ArrayBuffer[]) => void): () => void
  onClose(listener: () => void): () => void
  close(): void
}
/** Two pages that share a browser: a frame inside an editor, or a window it opened. */
export declare function messagePort(target: Window, options: { origin: string; token: string }): RemotePort
export type RemoteClient = {
  call(method: string, params?: Json): Promise<Json>
  /** For a method that answers with a picture or a file. */
  callForBytes(method: string, params?: Json): Promise<{ readonly value: Json; readonly bytes: readonly ArrayBuffer[] }>
  on(topic: string, listener: (value: Json) => void): () => void
  close(): void
}
export declare function connectRemote(port: RemotePort): RemoteClient
/** Runs inside the game. Part of `developModule()`. */
export declare function serveRemote(renderer: Renderer, port: RemotePort): () => void
```

| Transport | Used by | Made in |
| --- | --- | --- |
| Vite development socket, which `liveContent()` already uses. Bytes follow the text as binary frames. | The CLI, MCP and a page on the same machine | `tools` |
| `postMessage`, with a fixed origin and a token. Bytes are transferred. | A game inside a frame, also in an app on a tablet that has no local server | `core` |
| In memory | Tests | `core` |

The text of one message is at most 4 MB. A picture or a file goes as bytes and does not count.

| Method group | Methods | Rule |
| --- | --- | --- |
| Plan | `plan.order`, `plan.kinds`, `plan.schema`, `plan.actions` | Read only |
| Simulation | `simulation.state`, `simulation.query`, `simulation.entity`, `simulation.rules`, `simulation.hash`, `inspect.changes` | Read only. `simulation.rules` gives a `RuleTrace` with one entry for each condition (section 12.5). |
| Time | `time.pause`, `time.step`, `time.resume`, `time.seek`, `time.snapshot`, `time.restore`, `time.preset`, `time.stop`, `time.play` | Section 12.5. `time.stop` makes a new simulation from the content as it is now (section 4.9). `time.play` gives everything recorded so far as an ordinary play file. |
| Input | `input.command`, `input.hold`, `develop.startSequence`, `develop.trigger`, `develop.place` | Becomes recorded input |
| Content | `content.read`, `content.submit`, `content.undo`, `content.graph` | Transactions only |
| Preview | `content.preview`, `content.cancelPreview`, `content.swapPaused` | Swaps a content set in memory. Nothing is stored. Closing the connection cancels it. While the game is paused, `content.preview` does what `content.swapPaused` does: it draws the new set, and the tick and the hash stay (section 4.9). |
| View | `view.camera`, `view.release`, `view.panes`, `view.overlay`, `view.shapes`, `view.uncovered`, `view.cutAt` | Changes what is drawn for the tool. The game's camera and the simulation do not change. |
| Render | `render.trace`, `render.capture`, `render.look`, `render.pick` | They change the session, not the file and not the simulation |
| Directors | `director.state`, `sequence.state`, `sequence.breakpoints`, `sequence.step`, `sequence.continue` | They pause and step ticks, as `time` does. They change no value. Section 12.1. |
| Trying things out | `feel.preview`, `sound.preview`, `sound.heard`, `sound.moveEar`, `animation.preview`, `access.preview` | For this session only. Nothing is stored and nothing enters the simulation. |
| Screens | `screens.check` | Read only |
| Log | `log.subscribe` | Read only |

**Two units make the methods.** A-30b makes the bridge, its three transports and every group above but two. A-30c makes those two, *Trying things out* and *Screens*. A call to a method that is not there yet is answered with the protocol's error "Method not found".

**One topic beside the methods: `develop.monitors` (A13).** An extension often wants to show a number while a game runs: how many agents think, how long its solver took, what its queue holds. Printing it is slow to read. So a system gives the value to `monitor`, and a tool that listens with `on('develop.monitors', ...)` draws it as a graph or a table in its profiler. It is a topic and not a method, so the table above keeps its 55 methods.

```ts
/** One value of a channel for this tick: a number for a graph, or names and values for a table. */
export type MonitorValue = number | Readonly<Record<string, number | string>>
/**
 * In `core`. Shows a value in a tool while a game is developed. It changes no state and no hash, and nothing reads it back.
 * With no `developModule()` or with nobody listening it does nothing. In a build it is an empty function.
 */
export declare function monitor(simulation: Simulation, channel: string, value: MonitorValue): void
```

- The game sends one message for each tick in which a value was given: the tick, and the values by channel. Nobody listening costs one comparison for each call.
- **A channel is declared before it is used.** An extension lists its channels in `monitors` of `extension.json` (section 7.3), and a game lists its own in `developModule({ monitors })`. So a tool shows the list, with labels and units, without running anything. A call with a name that nobody declared throws while developing and lists the closest names.
- A-30b makes `monitor`, the topic and the option. A-32b reads the channels of an extension from its file.

**Two answers tell a tool what a game declared and what its device turned down (A12, A13).** Both belong to methods of the table above, so it keeps its 55 methods. A tool reads them once the game has started, before any value is given.

```ts
/** What `plan.order` answers. In `core`. */
export type PlanOrder = {
  /** `EnginePlan.order`. */
  readonly order: Readonly<Record<ScheduleName, readonly string[]>>
  /** Every declared channel of `monitor`: the game's own, and then those of each extension that is on. */
  readonly monitors: readonly MonitorChannel[]
}
/** What `render.look` answers in a 3D game. In `3d`. A call with no change only reads. */
export type RenderLook3D = {
  /** `Render3D.look`. */
  readonly look: Readonly<LookSettings3D>
  /** `Render3D.lowered`: what the device turned down for the level that runs now, each with its reason. */
  readonly lowered: readonly LoweredPass3D[]
  /** `GlobalUniforms.names`: every name that the game declared in `globalUniforms`. Empty when it declared none. */
  readonly globalUniforms: readonly string[]
}
```

- `plan.order` takes nothing. A-30b fills `monitors` with the channels of `developModule({ monitors })`. A-32b adds those of each extension that is on, from its `extension.json`.
- `render.look` takes what `Render3D.setLook` takes, or nothing, and answers after the change. A-30b makes it. In a 2D game it answers `{ look, lowered }`: the name from `LookPort.current`, and the list of `LookPort.lowered`, which is empty when the stage turns nothing down.

**The methods for a tool's own view,** in words. They stand on top of the calls named here.

| Method | Takes | Does or answers |
| --- | --- | --- |
| `view.panes` | `ViewPane[]`, or null | `editorPanes` (section 5.8). At most three panes from one simulation and one renderer. |
| `view.overlay` | `OverlayScene`, or null | `editorOverlay` |
| `view.shapes` | A pane, and optionally the paths of things | `PlacedThing` for each thing in view: its path, its words, its box in the world. A tool snaps and measures with these. |
| `view.uncovered` | A rectangle, or null | Calls `Stage.setUncoveredArea`, so the game keeps its subject out from under a tool's panels |
| `view.cutAt` | A pane, and a height or null | Changes only the height of a plan pane. A slider can call it for each frame. |
| `render.pick` | A pane, a place in it, and the layers | `PickResult`. Without a pane it is the main picture. It reads that pane's own `owner` picture. |
| `render.capture` | A pane, a size, `png` or raw pixels, with or without the marks | The picture as bytes, through `callForBytes`. Never as text. |
| `sound.preview` | `SoundPreviewRequest`, or `null` to stop | Plays one `sound` (once, `count` picks from a pool with a preview seed, stems at `quality` (one number for all quality-bound stems, or a map of named qualities), or `next` on a queue), or plays a `music` or `interactive` transition (`from` → `to` with beat/bar timing and stinger), on the audio player without touching the simulation. Answers `SoundPreviewResult`. |
| `sound.heard` | Nothing | `HeardSound[]`: what plays now, how loud, and why |
| `sound.moveEar` | A place, or null | Hears the scene from there. `null` gives the ear back to the game. |
| `animation.preview` | An entity or a figure, values for the parameters, and optionally a clip and a frame | Draws that pose for that figure. The simulation's pose does not change. |
| `access.preview` | The player settings for motion, flashes, shake, rumble, text size, contrast and colour help | Applies them to the picture and the shell without saving them |
| `feel.preview` | An event and a strength | Plays that row of the feel table with no event in the simulation (section 2.14) |
| `screens.check` | The names of screens, sizes and languages. All when left out. | `ScreenProblem[]`, measured in the real page |

```ts
export type PlacedThing = {
  readonly thing: string
  readonly label: string
  /** Pixels in 2D, metres in 3D. */
  readonly low: Place
  readonly high: Place
  readonly plane?: string
}
export type HeardSound = {
  readonly id: string
  readonly sound: string
  readonly bus: string
  /** What reaches the ear, from 0 to 1. It is the product of `why`. */
  readonly loudness: number
  readonly at?: Place
  readonly why: readonly { readonly what: 'file' | 'row' | 'distance' | 'bus' | 'quieter' | 'player'; readonly factor: number }[]
}
/** What `sound.preview` takes (section 6.6). In `core`. */
export type SoundPreviewRequest =
  | { readonly kind: 'sound'; readonly id: string; readonly count?: number; readonly seed?: number; readonly quality?: number | Readonly<Record<string, number>>; readonly next?: boolean }
  | { readonly kind: 'transition'; readonly id: string; readonly from: string; readonly to: string; readonly music?: boolean }
/** What `sound.preview` answers. In `core`. */
export type SoundPreviewResult = {
  /** For a `randomizer` or `count` preview, the sound ids picked in order. Empty otherwise. */
  readonly picked: readonly string[]
}
export type ScreenProblem = {
  readonly screen: string
  readonly element: string
  readonly size: string
  readonly language: string
  readonly check: 'contrast' | 'target' | 'overlap' | 'cut' | 'wrap' | 'safeArea' | 'name' | 'focus' | 'movement'
  readonly found: string
  readonly needed: string
}
```

- **Walls do not dampen sound today.** A search finds no such code in `core` or `worlds`. `sound.heard` therefore has no entry for it. The feature belongs to M4B.7, and it then adds the word `wall` to `why`.
- **`screens.check` measures the page.** It opens each screen of the shell in the page, in each size and language that is asked for, and reads the real boxes and colours: contrast of text on what is behind it, size of touch targets, text that is cut off or wraps where it may not, elements that overlap or lie outside the safe area, missing names, focus order, and movement when the player asked for less. It then puts the page back.
- **Three development commands.** A tool must be able to start a sequence, trigger an event and put the player somewhere. Writing into the simulation would be invisible to a replay. So `developModule()` registers three ordinary commands in A-30b, and `Remote` sends them as recorded input.

```ts
/**
 * `develop.place` calls `placeSubject` of `core` (section 2.6), so most games give no option. A game gives its own when a
 * new place is not enough, for example when it must also end a climb or empty a vehicle.
 */
export declare function developModule(options?: {
  placeSubject?(simulation: Simulation, subject: Subject, place: Place): void
  /** The game's own channels for `monitor`. */
  monitors?: readonly MonitorChannel[]
}): Module
```

| Command | `params` | Does |
| --- | --- | --- |
| `develop.startSequence` | `id` | `SequenceRunner.start` |
| `develop.trigger` | `event`, and at most seven flat values for its data | `simulation.trigger`. A name that no module declared is an error. |
| `develop.place` | `x`, `y`, `z` in 3D, and `subject` | `placeSubject`. `subject` is a name as in section 2.6, and `player` when it is left out. It works in both starters with no added line. If the name finds nobody, the command fails, and the message shows the `player` line of `defineGame`. |

A play or a test state that holds one of these can only be replayed with `developModule()`. `automata play --state` and `automata replay` add it by themselves when they find one, and say so. A production build refuses such a play with a plain sentence. An online room refuses the three commands.
- There is no method that writes a value into `Simulation`. A tool that wants to change the game submits a transaction or a recorded command. That keeps every remote session replayable.
- **A drag in a viewport** is: `view.camera` while the person looks around, `content.preview` for each move of a handle, then one `content.submit` on release or `content.cancelPreview` on Escape. Each preview is one content swap between two ticks (rule S23).
- **Safety.** The Vite plugin has `apply: 'serve'`, so a build cannot contain it. A test searches the production bundle for the method names. The token is the one that each start of the development server makes (section 6.7, unit A-24f), and the bridge makes no second one. On the own machine, which is `localhost` and `127.0.0.1`, the server gives it to the page it serves. Beyond the own machine, with `--lan` or `--tunnel`, it is in no page, and the session cookie of section 6.7 stands for it. A call without the token or its session, or with another origin, is refused, on every transport. `messagePort` never accepts `*` as an origin. When the server listens beyond the own machine, content writes are off unless `--allow-writes` is given. Every handler of the bridge asks the one guard of section 6.7 before it works, with `read` or with `write`.
- `window.__automata` stays as the small surface the browser tests use. It becomes a thin client of the same handlers in A-30b.

### 6.7 Live device preview: `automata dev`

This is the first part of owner decision A24, and unit A-24f makes it. A game is judged on the device that it is made for. `automata dev` starts the development server of a project and prints its address in the terminal as a QR code, so a phone or another computer opens the running game with one scan. *Planned.*

```text
automata dev [--lan] [--tunnel] [--port <number>] [--host <ip>] [--allow-writes] [--no-qr]
```

| Flag | What it does |
| --- | --- |
| None | The server listens on `127.0.0.1` alone, as the development server does today |
| `--lan` | The server listens on the local network, and the code holds an address of this machine there |
| `--tunnel` | An outside program gives the server a public HTTPS address for as long as the command runs |
| `--port <number>` | The port. Left out, it is the port of Vite, or the next free one. |
| `--host <ip>` | The address that `--lan` prints, in place of the one that the command would choose |
| `--allow-writes` | Content writes from another device are allowed |
| `--no-qr` | The address is printed as text alone |

- **A command of the CLI alone.** It runs until a person stops it, and it reads keys. An MCP tool answers once. So, like `automata mcp` itself, it has no MCP tool, and the tests of the MCP tools stay deterministic. It is dispatched beside `mcp` in `main()`, which `packages/tools/src/bin.ts` calls (*measured*, `packages/tools/src/commands/registry.ts:31`), and the help of the CLI gains one line for it. It stays out of `builtins` and out of `loadCommands()`, because a `Command` there must name its MCP `tool` (*measured*, `packages/tools/src/commands/builtins.ts:20`), and `automata mcp` makes a tool of every command of that list.
- **Vite comes from the project.** The command finds `vite` from the folder of the game, in the project's own `node_modules`, and imports it while it runs. Both starters name it already. `packages/tools` gains no dependency on `vite`, and `tests/package-boundaries.test.ts` holds that. A project that has no `vite` gets one sentence with the line to install it, and nothing starts.
- **`--lan`.** Vite listens on `0.0.0.0`. The command picks one IPv4 address of the machine for the code. It leaves out a loopback address (`127.*`), a link-local one (`169.254.*`), and the adapter of a container, of a Linux subsystem or of a virtual machine, which it knows by the name of the interface. `--host <ip>` names the address where the choice is wrong. The command prints the code and the address, and one line of notice: a page that is loaded over plain HTTP from another machine is no secure context, so a mobile browser gives it no WebGPU and no gamepad, and the game draws on WebGL2. The line recommends `--tunnel` for HTTPS.
- **`--tunnel`.** The command starts `cloudflared tunnel --url http://127.0.0.1:<port>` as an outside program. It is never bundled and is no npm dependency. The command looks for it on `PATH`, and when it is missing it says how to install it and starts no tunnel. It reads the address `https://<name>.trycloudflare.com` from the output of the program. **The tunnel comes first and Vite second.** Vite 8.4.0 copies `server.allowedHosts` and freezes the copy when it makes the server, for its pages and for its sockets alike (*measured* in `vite` 8.4.0, `hostValidationMiddleware` and the check of a socket upgrade). A host that is added to the settings later is never let in. So the command picks the port, starts `cloudflared` towards that port, reads the host, and only then makes the Vite server, on that exact port, with the host in `server.allowedHosts`. **It leaves `server.hmr.host`, `server.hmr.port` and `server.hmr.protocol` unset.** The client of Vite then opens the hot-reload socket at the origin of the page that it runs in, with `wss` for a page over HTTPS and `ws` for any other (*measured* in `vite` 8.4.0, `dist/client/client.mjs`). The live socket is that same socket. So a page at `http://127.0.0.1:<port>` and a page at the address of `--lan` use `ws://`, a page at the tunnel uses `wss://`, and one server serves all three at one time. A fixed `wss://` on the host of the tunnel would take the hot reload from the page of the own machine and from every page of `--lan`. Then it prints the code and the address. A phone or a computer far away then has real HTTPS, and with it WebGPU, a gamepad, the wake lock and sound, with no certificate to set up. Such a tunnel needs no account. The address is new at each start and ends with the command. This is the game of one author on the way to that author's own devices. It is not the preview of a pull request, which stays behind its access check.
- **Safety, as in section 6.6.** Each start makes a random token of 32 bytes from the random source of the platform, and compares it in constant time.
  - *On the own machine.* With neither `--lan` nor `--tunnel` the server listens on `127.0.0.1` alone. Only a program of this machine reaches it, so the server gives the token to the page it serves, as the development server does today.
  - *Beyond the own machine.* With `--lan` or `--tunnel` the server never writes the token into a page, a script or any answer to a request that came without it. The token travels in the address of the code and of the terminal alone. The first request that carries it gets a session cookie that is `HttpOnly` and `SameSite=Strict`, and is sent on to the same address with no token in it, so the token stays out of the history of the browser. Every later request is checked for that cookie. **The cookie is `Secure` by the scheme of the request and not by the flag.** A request that came over HTTPS, which is one on a TLS socket or one with the header `x-forwarded-proto: https` that the tunnel sets, gets the cookie with `Secure`. A request over plain HTTP, from the local network or from `127.0.0.1`, gets it without, because a browser does not keep a `Secure` cookie from a plain HTTP address of the network. So with `--lan` and `--tunnel` together, and for the page at `127.0.0.1` beside either, each page keeps its session and its hot reload. A caller that sends the header falsely gets only a cookie that its own browser will not send back.
  - *What is refused.* Beyond the own machine a request with no valid token and no valid session gets a refusal of one sentence and nothing else. That holds for the page, for each source file, for `/__automata/locate` (section 4.6), for the upgrade of the hot-reload socket and of the live socket, for each call of the bridge and for each report.
  - *The rule follows the flag and not the caller.* The tunnel program calls from `127.0.0.1`, so the address of a caller proves nothing. With `--lan` or `--tunnel` the browser of the own machine also opens the address with the token, and the key `o` does that.
  - *One guard.* Every handler of the live plugin asks one check before it works and says what it does, `read` or `write`. The check knows the flags, the token and the session. Beyond the own machine a `write` is refused unless `--allow-writes` is given, and the command says so in one line. A-24f builds this guard and tests it against `/__automata/locate` and against a write handler that its own tests put in, so it needs no bridge. A-30b puts every method of `Remote` behind the same guard, with `content.submit` as a `write`, and makes no second token.
- **What the terminal shows.** Each connected page sends a few facts over the WebSocket that the development server of Vite has already: an error that nothing caught, each `console.error`, the backend that draws (`WebGPU` or `WebGL2`), the size of its viewport with a label of the device, and from time to time its frames a second and its median frame time. The terminal prints them with the label in front. The code is in `packages/shell/src/live/plugin.ts` and `client.ts`, and the plugin has `apply: 'serve'`, so no byte of it is in a build. It reads and never writes: no state, no tick and no hash of the simulation changes. **This is not the telemetry that A8.4 keeps out.** The facts go from the author's own devices to the author's own terminal and to no other place, and nothing is stored.
- **A report is text from another device, and the terminal treats it so.** A report is taken only with the valid token or session, on the own machine too. Before a line is printed, every control character is taken out of it: C0 (U+0000 to U+001F), delete (U+007F) and C1 (U+0080 to U+009F). That removes each ANSI escape sequence, and it leaves one report on one line. The label of the device is cleaned in the same way. A report is at most 4,096 bytes of UTF-8, and a longer one is cut there with a mark. One client gets at most 10 reports a second through. What comes beyond that is dropped and counted, and the terminal says the count in one line, at most once a second.
- **Four keys.** When a terminal is attached, `q` prints the code again, `t` starts or stops the tunnel, `r` reloads every connected page, and `o` opens the local address in the browser of this machine. `t` first waits until the new host is known. Then it closes the Vite server and makes it again on the same port with that host, because the list of hosts is fixed once a server exists. Stopping a tunnel does the same with no host. **One rule holds for the token: each press of `t` makes a new token and ends every earlier session that is not on the loopback,** whether the press starts a tunnel or stops one. The old token stood in a page of the own machine, or in an address that ends now, so the new server refuses it, and it refuses the cookie of each such session. The terminal prints the new code and the new address, and another device scans the code or opens the address again. It does not connect again by itself. A page at `127.0.0.1` does. A page is on the loopback when its requests come from a loopback address, name the host `127.0.0.1` and carry no `x-forwarded-for`. A request through the tunnel names the host of the tunnel and carries that header, and one from the local network comes from another address, so neither is ever on the loopback. Before the command closes the old server, it sends the new address with the new token over the live socket to each page on the loopback and to no other, and that page opens it. With no terminal, as in CI, the command reads no key.
- **`uqr` draws the code** in the blocks of the terminal. It is pinned at exactly 0.1.3, is MIT and has no dependency (section 8.6). Only `packages/tools` imports it, for this command.
- **The tests need no network.** The list of interfaces, the start of a process, the clock and the terminal are given to the command from outside, as `AGENTS.md` asks for clocks and seeds. A test hands in its own.

---

## 7. Extension and studio seams

### 7.1 The seams

| A studio wants to add | Public seam | Core change needed |
| --- | --- | --- |
| Systems, state, events | `Module.build(engine)` | None |
| A content kind | `engine.kinds(kind({...}))` or a JSON Schema file in `content/kinds/` | None |
| An action for rules, or a step for sequences | `action({...})` with a schema for its settings | None |
| A material effect | A `shader` file, and `Material3D.shader` that names it | None |
| A render pass | `RenderNode3D` in `module3D({ nodes })`. A 2D game adds a full-screen step as a `ScreenFilter`. | None |
| The look of a sprite | A `shader` file with `use: 'material'`, which `shader` of a sprite names, or a `material3D` file | None |
| A change to what one frame draws | `beforeDraw3D` | None |
| A screen effect | `ScreenFilter` in the `filters` of either module | None |
| A portal, an outline through a wall, a mask | `stencil` on a material or on a node (section 5.4) | None |
| A value that every shader reads, and one that each drawn thing sets | `globalUniforms` in `module3D`, and a shader field with `per: 'instance'` | None |
| How a hit feels | Rows in `config/feel.json`, and events declared with `event<Impact>` | None |
| A whole look | `LookDefinition3D` in `module3D({ looks })` | None |
| An asset format | `assets.add(loader)` in `Module.load` | None |
| A volume that acts on what is inside it: wind, a force, a trigger, breaking things | `effector3D` or `effector2D` component, or a custom effect | None |
| A door that stops blocking | `setShapeEnabled3D(simulation, body, shape, enabled)`, which exists today without its first argument | None |
| Another base figure | A `baseFigureTemplate3D` file and a `.glb` (section 12.8) | None |
| Screens, HUD items, tabs | The existing `ShellExtension` | None |
| Commands, checks, bakes | `ToolModule.commands` and `checks` | None |
| A button in an inspector | `actions` in `field`, or `inspectorActions` in `extension.json` | None |
| A graph or a table in a tool's profiler | `monitors` in `extension.json`, and `monitor()` | None |
| An export platform | `ToolModule.targets` | None |
| A storage service | `SyncPort` | None |
| A host platform | `HostPort` | None |
| All of these in one folder, on or off | `extension.json` (section 7.3) | None |

### 7.2 Effectors and colliders

**An effector is a volume that acts on what is inside it.** This is owner decision A10.3. Wind, a pull, drag and a trigger are built in. An extension adds its own effect, such as breaking what it touches, without a change here.

```ts
type EffectorBase = {
  readonly id: string
  /** 'wind', 'attract', 'repel', 'drag', 'trigger', or a name that an extension registered. */
  effect: string
  /** Newtons for bodies. Springs and particles scale it by their own mass. A trigger ignores it. */
  strength: number
  affects: readonly ('bodies' | 'springs' | 'particles')[]
  enabled: boolean
  /** Settings of an extension's own effect, checked by its schema. */
  params?: Json
}
export type EffectorShape3D = { box: Vector3D } | { sphere: number }
export type Effector3D = EffectorBase & { shape: EffectorShape3D; direction3D?: Vector3D }
export type EffectorShape2D = { box: Vector2D } | { circle: number }
export type Effector2D = EffectorBase & { shape: EffectorShape2D; direction2D?: Vector2D }

/** Built-in events for every effector, so rules and observers can use any volume as a trigger. */
export type EffectorVisit = {
  effector: string
  /** Who went in or out: an entity, or a name such as `yard.player`. */
  subject: Subject
  /** Set when it is the thing of a player. */
  player?: number
}
export declare const effectorEntered: EventKey<EffectorVisit>
export declare const effectorLeft: EventKey<EffectorVisit>

export type EffectorEffect<Volume, Vector> = {
  readonly name: string
  readonly params?: z.ZodType
  /** Pure. The force on one point. */
  force?(point: Vector, effector: Volume, tick: number): Vector
  /** Runs once for each thing inside, in the order of their keys, during `onTick`. */
  act?(simulation: Simulation, subject: FoundSubject, effector: Volume): void
}
/** Called in `Module.build`. */
export declare function addEffectorEffect3D(engine: Engine, effect: EffectorEffect<Effector3D, Vector3D>): Engine
export declare function addEffectorEffect2D(engine: Engine, effect: EffectorEffect<Effector2D, Vector2D>): Engine
export declare function setEffector3D(simulation: Simulation, id: string, change: Partial<Effector3D>): void
export declare function setEffector2D(simulation: Simulation, id: string, change: Partial<Effector2D>): void
export declare function setShapeEnabled3D(simulation: Simulation, body: string, shape: number, enabled: boolean): void
```

**Who can go into a volume.** Every entity with a place, and the thing of every player, also when it is an object in a shared thing and no entity (section 2.6). A thing that is both counts once, by its key. The keys of those inside are saved, so a load or a rollback fires nothing twice.

`setShapeEnabled3D` and the portal door that uses it exist today. The unit adds a `shape: 'all'` form in content, so an author can switch a collider without counting shapes. Both changes are saved state. `bodies` and `springs` are read in `onTick` in id order. `particles` are presentation. `force` is pure, and its test harness checks that by calling it twice. `act` may change the simulation, so it follows the rules for systems in 2.11.

### 7.3 Extensions, actions and tools

**One folder, one file that describes it.** An extension is a folder with an `extension.json`. The file says what the extension offers, what it needs and where it may be shipped. Code does the work. The file lets a tool show the extension without running it.

```ts
export type ExtensionManifest = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'extension'
  label: string
  version: string
  /** Versions of the Framework it works with. */
  framework: string
  /** Other extensions by id. They are built first. */
  needs?: readonly string[]
  /** Paths inside the folder. Each is optional. */
  files: {
    /** Exports a `Module`. Part of the game. */
    module?: string
    /** Exports a `Module` for editing. Added only while developing. */
    editor?: string
    /** Exports a `ToolModule`. Runs on the author's machine. */
    tools?: string
    /** JSON Schema files, for kinds that need no code. */
    kinds?: readonly string[]
    skills?: readonly string[]
  }
  /** Names it registers. `automata check` compares this list with what the code really does. */
  offers: {
    kinds?: readonly string[]
    components?: readonly string[]
    actions?: readonly string[]
    effects?: readonly string[]
    nodes?: readonly string[]
    shaders?: readonly string[]
    commands?: readonly string[]
    /** Stores that it keeps in the save, each named `<id>:<name>`. A24, unit A-32a. */
    state?: readonly string[]
  }
  /** For each export target. The extension is part of every target that is not named here. */
  targets?: Readonly<Record<string, 'strip' | 'refuse'>>
  /** Buttons that it adds to the inspector of a kind or a component, also of one that is not its own. */
  inspectorActions?: readonly InspectorAction[]
  /** What it shows in a tool's profiler while a game is developed. Section 6.6. */
  monitors?: readonly MonitorChannel[]
  /** Presentation flags that it registers, each whole and with the id `<id>:<name>`, so a tool lists them with nothing run. A24, unit A-32a. */
  flags?: readonly PresentationFlag[]
}
/** A `FieldAction` (section 4.2) for a whole kind or component, by its name in `on`. */
export type InspectorAction = FieldAction & { on: string }
export type MonitorChannel = {
  id: string
  label: string
  /** `graph` is one number for each tick. `table` is rows of names and values. */
  type: 'graph' | 'table'
  unit?: FieldUnit
}

/** Something a rule, a sequence or an editor can ask the game to do. */
export type GameAction<Params = unknown> = {
  readonly name: string
  readonly label: string
  readonly help?: string
  /** Annotated with `field`, so an inspector shows its settings. */
  readonly params: z.ZodType<Params>
  /** In a rule it runs once. In a sequence it runs each tick until it answers `done`. */
  run(simulation: Simulation, params: Params, call: ActionCall): 'running' | 'done'
  /** Puts the end result in place when a sequence is skipped. */
  finish?(simulation: Simulation, params: Params, call: ActionCall): void
}
export type ActionCall = {
  readonly player?: number
  /** Whom the event was about. */
  readonly subject?: Subject
  /** Kept in the save with the running step. */
  readonly own: Record<string, number | boolean | string>
}
export declare function action<Params>(definition: GameAction<Params>): GameAction<Params>
```

```ts example
import { z } from 'zod'
import { action, field } from '@automataframework/core'
import { setEffector3D } from '@automataframework/physics'

/** A sequence can now say `{ "type": "call", "name": "storm.wind", "params": { "strength": 40 } }`. */
export const stormWind = action({
  name: 'storm.wind',
  label: 'Set the wind',
  params: z.strictObject({
    strength: field(z.number().min(0).max(200), { label: 'Strength', unit: 'newton', control: 'slider' }),
  }),
  run(simulation, { strength }) {
    setEffector3D(simulation, 'storm', { strength })
    return 'done'
  },
})
```

- **Found by itself, or named.** Every folder in `./extensions/*` with an `extension.json` is on. A package from the registry, public or private, is one when its `package.json` has `"automata": { "extension": "extension.json" }`. It is on only when `extensions` in `automata.json` names it, because installing a package must not change a game by surprise. A name in that list with `!` in front turns a local one off.
- **How the code joins the game.** `automata` writes `extensions/index.ts` with plain imports in the order of `needs`, and the game says `modules: [module3D({...}), ...extensions]`. A generated file works in Vite, Bun and Node with no build plugin, for the reason given in S10. A drift check keeps it fresh. The text comes from one pure function with no Node import, so a tablet writes the same file:

```ts
/** In `@automataframework/tools/sync`. `on` holds the manifests of the extensions that are on, by folder or package name. */
export declare function extensionIndex(on: ReadonlyMap<string, ExtensionManifest>): Result<string>
```

- **Every action and kind has a schema, so Studio needs no code for it.** `plan.kinds` and `plan.actions` on `Remote` return JSON Schema with `x-automata`. The inspector draws the fields. The Scene Director lists the extension's actions beside the built-in ones. An extension that registers an action without a label or a unit fails `automata check`.
- **A rule and a sequence use one list.** `custom` in a rule and `call` in a sequence both name a `GameAction`. An action that answers `running` inside a rule is an error with its name.
- **A button is not a game action (A13).** `offers.actions` names `GameAction`s, which a rule or a sequence runs inside the game. `inspectorActions` are buttons for a person or an agent who edits. Each is a `FieldAction`: it sets values through ops, or it runs a command of the open command list. A field of an extension's own kind declares its buttons in `field`. `inspectorActions` is for a button on something else, such as "Bake the light" on every `environment3D`. `automata check` reports a button whose `on` names no kind or component and one whose `tool` names no command. Unit A-32b.
- **A monitor channel is declared here,** so a tool lists it before the game runs. A running game gives the same channels in `monitors` of `plan.order` (section 6.6). `automata check` compares the list with the `monitor` calls it finds in the code, as it does for `offers`. Unit A-32b.
- **Leaving an extension out of a build.** `strip` removes its code and its files for one target. That is allowed only when nothing else refers to it. Otherwise the export stops and lists each place, from the reference graph. `refuse` stops the export as long as the extension is on. An author can be stricter than the extension, with `extensionTargets` in `automata.json` (section 4.3), and never looser. The stricter one counts: `refuse` before `strip`, and `strip` before nothing.
- **Trust.** Reading `extension.json` runs nothing. The code of an extension runs with the same trust as the game's own code, because the project's owner put it there.

**Saved state and presentation flags of an extension (A24).** These are two of the three small hooks that phase 5 adds, so that a character, cloth, environment or render extension from outside finds its place in M4 with no breaking change of `ExtensionManifest`. The third is the build step of a `ToolModule`, below. Each is absent by default, so a game that uses none keeps every hash and every saved byte. *Planned,* unit A-32a.

```ts
/** In `core`. A switch of the picture that a game or an extension adds beside `lessMotion` and `lessFlashing`. */
export type PresentationFlag = {
  /** `<extension id>:<name>`, or a plain name with no colon for a flag of the game itself. */
  readonly id: string
  /** A key of `messages`. */
  readonly label: string
  readonly help?: string
  /** What a player gets who never chose. */
  readonly default: boolean
}
/** Checks the definition and gives it back. A `Module` lists the result in its field `presentationFlags` (section 2.3). */
export declare function presentationFlag(definition: PresentationFlag): PresentationFlag
/**
 * A system of `onPrepare` passes its `SimulationView`, and a system of `onDraw` passes its `Renderer`.
 * Inside `onTick` it throws and names the flag. `ScreenFilter.safe` has neither and reads `access.flags`.
 */
export declare function presentationFlagOn(from: SimulationView | Renderer, id: string): boolean
```

`Module` gains the optional field `presentationFlags?: readonly PresentationFlag[]`, which section 2.3 shows. `ExtensionManifest` gains `flags?: readonly PresentationFlag[]`, above. `FilterAccess` of section 5.7 gains `flags?: Readonly<Record<string, boolean>>`. The audit of this part compiled these declarations with `tsc` against the types of `packages/core/src`: a prepare system and a draw system each call `presentationFlagOn` with what they are given, a call with the `Simulation` of a tick system is refused, and a `safe` that reads `access.flags` takes an `access` of today with no `flags`.

- **Saved state is a store of the simulation.** The `module` of an extension makes its stores with `sharedAtom`, `sharedMap` and `sharedDeepMap` of rule S32, each under the name `<id>:<name>`. Such a store holds plain JSON. So it is in a save, in a rollback and in the state hash by the rules that hold for the game's own stores, and it is deterministic for the same reason. `offers.state` names the stores, and `automata check` compares the list with what the code registers, as it does for the rest of `offers`. A load of a save that holds a store of an extension which the build does not have is refused with a sentence that names the extension. Nothing is dropped unseen.
- **The separator is a colon, and such a name holds no dot.** Two readers cut a name at its dots. `findSubject` takes what stands before the first dot as the name of the shared thing and the rest as fields (*measured*, `packages/core/src/subjects/find.ts:51`). The HUD of the shell cuts a path such as `game.score` at its dots and takes the second part as the store (*measured*, `packages/shell/src/hud/read-path.ts:66`). With `<id>.<name>` both would look for a store called `<id>` and find none. With the colon, `cloth:wind.player` is the store `cloth:wind` and its field `player`, and the HUD path `game.cloth:wind.strength` is the same store and its field `strength`. Neither reader changes. *Measured* in `packages/core/src` at the head of this part: no rule for a key, a schema or a path gives a colon in the name of a shared thing a meaning. Only the key of a found entity starts with `entity:`, so no extension may have the id `entity`. `automata check` names a store or a flag of an extension whose name has a dot, has no colon, or does not start with the id of its extension and one colon. A-32a tests both readers with the store of the outside package: `findSubject` finds `<id>:<name>.player` and `placeSubject` moves it, and a HUD item that shows `game.<id>:<name>.<field>` shows the value and paints again on a notice of that store.
- **Saved state is kept apart from effects.** What only shows, such as cloth, an overlay or particles, is no saved state. It may read a store through the view and can never write one, because a `set` on a store from a `SimulationView` does not compile (rule S32).
- **A presentation flag is the player's own setting.** It widens the `safe` pattern of section 5.7. A game or an extension registers a flag for a switch of the picture alone, such as a mode for streaming or a filtered picture, which swaps a layer, an overlay or particles for others. Its value lives with the access settings of the player, in no save and in no recorded play. `ScreenFilter.safe` gets every flag in the field `flags` of its `access` argument, which is the type `FilterAccess` of section 5.7. A system of `onPrepare` or of `onDraw` asks `presentationFlagOn` with the `SimulationView` or the `Renderer` that it is given. The shell lists each flag in the settings of the player with its `label`, which is a key of `messages`.
- **A flag is declared in the file, whole.** `flags` of `extension.json` holds the `id`, the `label`, the `help` and the `default` of each flag, as `monitors` holds each channel. So a tool lists every flag with its label from the file alone, with nothing run. `automata check` compares each entry, field by field, with what the `module` of the extension lists in `presentationFlags`. It names a flag that stands in one and not in the other, and one whose fields differ. The file and the running game then show one list.
- **A flag can never reach a hash.** `presentationFlagOn` throws inside `onTick`, in development and in tests. A system of `onTick` is given neither of the two: it has no `Renderer`, and its `Simulation` is no `SimulationView`, because `shared` of a view gives a store without its writes. So a plain call in a tick system does not compile. The throw is for what the types cannot see: a view or a renderer that another system kept, and a cast. The lint rule for systems, which A-13b gave `listen` and `subscribe`, gains this call. So one recorded play has one state hash under every mix of flags.

**Tools.** `packages/tools/src/features/command-packs/packs.ts` holds a fixed list of packs from `build-3d` and `characters-3d`. It becomes an open list.

```ts
export type ToolCommand<Input extends z.ZodObject = z.ZodObject> = {
  readonly name: string
  /** The MCP tool name: a verb, a line and a noun, with no prefix, such as `export_game`. */
  readonly tool: string
  readonly summary: string
  readonly input: Input
  run(input: z.output<Input>, context: ToolContext): Promise<ToolResult>
}
export type ToolContext = {
  readonly folder: string
  readonly environment: Readonly<Record<string, string | undefined>>
  say(line: string): void
  readonly signal: AbortSignal
}
export type ToolResult = { ok: boolean; data?: Json; files?: readonly string[] }
/** A step that compiles or converts files of the project, with the folders that it watches. A24, unit A-31. */
export type BuildStep = {
  readonly name: string
  /** Folders inside the project. `automata dev` runs the step again when a file in one of them changes. */
  readonly watch: readonly string[]
  /** The files and folders inside the project that the step writes. It writes nothing else. The watcher starts no step for a write into its own `outputs`. */
  readonly outputs: readonly string[]
  /** `changed` is empty for a full run. Equal sources give equal bytes. */
  run(changed: readonly string[], context: ToolContext): Promise<ToolResult>
}
export type ToolModule = {
  readonly name: string
  readonly commands?: readonly ToolCommand[]
  readonly kinds?: readonly ContentKind[]
  readonly checks?: readonly ((project: ProjectView) => readonly ContentProblem[])[]
  readonly targets?: readonly ExportTarget[]
  /** Folders with skills to add to the agent index of this project. */
  readonly skills?: readonly string[]
  /** Steps that make files from other files, for `automata dev`, `check` and `export`. */
  readonly builds?: readonly BuildStep[]
}
export declare function defineTools(options: { modules: readonly ToolModule[] }): { modules: readonly ToolModule[] }
```

- A project lists its tool modules in `automata.config.ts`. From A-32a on, which makes `extension.json`, the `tools` file of every extension that is on is added. The CLI never loads code named in a content file other than `extension.json`.
- The same command object serves the CLI and MCP, as it does today. `automata mcp` reads the list when it starts. When an extension is added or removed it sends the protocol's "tool list changed" notice, so an agent sees the new command without a restart.
- Two modules that use one command name are an error that names both.
- **An MCP tool is named `<verb>_<noun>`, with no prefix,** as the tools of today are: `check_game`, `list_content`, `validate_template` and `bake_figures`. This spec adds `create_content`, `delete_content`, `scaffold_code`, `export_game` and `search_docs`. A test of the command list rejects a tool name that starts with `automata_`.
- `create-automata` writes a config with the build and character packs, so the installed commands do not change.
- **Build and watch steps (A24).** A `ToolModule` may list `builds`. `automata dev` (section 6.7) runs each step in full when it starts and again when a file in one of its `watch` folders changes, and the page then loads what the step wrote. `automata check` and `automata export` run each step in full before they read the project. A step that fails stops the command and names itself, and two steps of one name are an error that names both modules. A step writes inside the folder of the project alone and reads no clock, so two machines write equal bytes. A project with no step runs the three commands as before.
  - *The order is fixed, and two units make it.* The tool modules of `automata.config.ts` run in the order in which the file lists them, and inside one module the steps run in the order of `builds`. A-31 makes that much. It reads no `extension.json` and needs no `ExtensionManifest`. The tool modules of extensions come in with A-32a, which makes `ExtensionManifest`. From then on they run first, in the topological order of `needs` in their `ExtensionManifest`. So an extension runs after every one that it needs, and two that have no order between them run by id, in alphabetical order. The tool modules of `automata.config.ts` follow them, in the order of the file as before. A project with no extension that has a build step runs its steps in the order of A-31.
  - *A step names what it writes.* `outputs` lists its files and folders. The `files` of its result lie inside them, or the step fails and names the file.
  - *No step starts itself.* The watcher leaves out a write that matches the `outputs` of the step that made it. So a step that writes into a folder that it watches runs once and not for ever. Such a write still starts another step that watches the place. Steps that feed each other in a ring are an error at the start, which names them.
  - *Planned, in three units.* A-31 makes the type, the order of the modules of `automata.config.ts` and of the steps inside a module, the rule of `outputs`, the rule of the watcher, the error for a ring at the start, and the runs under `automata dev` and before `automata check`. `automata export` does not exist before A-31b, so A-31b makes the run before an export. A-32a makes the order of the steps of extensions, by `needs` and then by id, and puts them before the modules of `automata.config.ts` in all three runs.

**Making and deleting content, for every kind (A20).** A tool can change a file with `automata edit` (A-15), rename one with `automata rename` (A-16) and press a button with `automata press` (A-32b). Making a file and deleting one had no general command. A-31 adds both. They read the schema of the kind and nothing else, so a kind of an extension gets them with no code of its own. *Planned.*

| CLI | MCP tool | What it does |
| --- | --- | --- |
| `automata create <kind> <id>`, with optional `--values <json>` | `create_content` | Finds the registered `ContentKind`. Builds the value from the defaults of its schema and from `values`, and checks it against the Zod schema. Gives the file its `uid` by the rule of A-14a. Writes canonical JSON at the `path` of the kind and adds the line in `public/automata.json`. |
| `automata delete <kind> <id>` | `delete_content` | Reads the reference graph of section 4.11. If any file names this one, it deletes nothing and lists each edge. Otherwise it removes the file and its line in `public/automata.json`. |
| `automata new system\|shader\|module <name>` | `scaffold_code` | Writes one TypeScript file with the first lines of a system, a TSL shader function or a `Module`, and wires it into the game |

```ts
/** One transaction, ready to apply: `createFile` and the `insert` of the manifest line. Pure, with no Node import. */
export declare function createContentOps(
  project: ProjectView,
  kind: ContentKind,
  id: string,
  values?: Json,
): { ops: readonly AtomicOp[] } | { problems: readonly ContentProblem[] }

/** One transaction: `deleteFile` and the removal of the manifest line. `problems` lists every edge that still names the file. */
export declare function deleteContentOps(
  project: ProjectView,
  kind: ContentKind,
  id: string,
): { ops: readonly AtomicOp[] } | { problems: readonly ContentProblem[] }
```

- **One code path.** The two functions live with `AtomicOp` in `core`. The CLI, the MCP tool and Automata Studio call the same two and apply the result as one transaction (section 4.4). The answer holds the applied ops and their inverse, so an undo is one more transaction. A `deleteFile` op carries the value of the file, so undoing a delete gives back equal bytes.
- **What `create` refuses.** An id that is taken, an id that breaks the rule for names, and a schema with a required field that has no default and no entry in `values`. Each message names the field and shows the call that would pass.
- **What neither command touches.** `manifest` is the file that both write a line into, so neither makes nor deletes it. A file of `messages` belongs to a language of the manifest and comes and goes with that language. Both commands refuse the two kinds and name the way to change them. A row of section 4.3 that is no kind of its own has no file to make: the anatomy inside `sectors3D`, and the components `light3D`, `area3D` and the gameplay tags inside a scene. A kind with one fixed path, such as `pipelines`, `feel` and `audioBusLayout`, is made only where its file is absent.
- **What `delete` refuses.** A file that another file names. The fix is an `edit` of each edge, or a `rename` where the id only moved. There is no switch that deletes anyway.
- **`scaffold_code` is a paved road, not a gate.** It writes `src/systems/<name>.ts`, `src/shaders/<name>.ts` or `src/modules/<name>.ts` from the text of the starters, which a test compiles. It adds the import and the entry to `defineGame` when `src/main.ts` has the shape of a starter. When it does not, it writes the file alone and prints the two lines to add. It never writes over a file. Nothing checks later that a file came from it, and every `.ts` file is edited directly as before.

Section 9.4 makes these commands, with `edit`, `rename` and `press`, the default way an agent works.

### 7.4 The proof

**An outside package can add everything.** `tests/fixtures/external-extension/` is a separate package that installs the packed tarballs, not workspace links. It has an `extension.json` and adds one of each: module, event with a feel row, content kind, action, shader, render node, filter, effector, loader, tool command, export target, sync port, inspector button and monitor channel, and since A24 a build step, a saved store and a presentation flag. It starts small in A-08a, with one module and one shared thing, and grows with each unit that adds a seam. The event comes with A-12. So a seam is tested when it is made. These tests hold the claim:

1. It compiles with `tsc` against the published `.d.ts` files, and an import of a path outside `exports` fails.
2. It renders one frame with its node and filter, and the trace names both.
3. Its content kind is annotated, editable by ops, checked and in the reference graph.
4. A game using it replays to an equal hash.
5. Its action appears in `plan.actions` with its schema, runs from a rule and runs from a sequence.
6. Its command appears in `automata --help` and in the MCP tool list. After the folder is removed, both are gone.
7. An export with `strip` holds none of its code. An export with `strip` while a scene uses it fails and names the scene.
8. Its inspector button and its monitor channel are listed from the file alone, with nothing run. A press of the button gives one op through `fieldActionOps`, and the channel sends its value over `Remote` in memory.
9. Its build step runs in full before `automata check` and before `automata export`, and under `automata dev` it runs again when a watched file changes and not when it writes its own `outputs`. Two full runs write equal bytes. A-31 holds the halves for `dev` and `check`, A-31b holds the half for `export`, A-32a holds the order of the steps of extensions, and A-33 runs the test whole.
10. Its saved store is in a save and comes back after a load and after a rollback of eight ticks. The same game with the extension off has the saved bytes that it had before, and a load of the save with the store is refused there with the name of the extension.
11. Its presentation flag is listed with its id, its label and its default from the file alone, with nothing run, and from the running game, and the two lists are equal. Turning it swaps one layer, and one recorded play has one state hash with the flag on and off. A call with the `Simulation` of a tick system does not compile, and a read inside `onTick` through a renderer that another system kept throws and names the flag.

**Every example opens in Automata Studio.** Studio is another repository, so the promise is tested here through the contracts it uses. `tests/every-example-opens.test.ts` finds every folder with an `automata.json`: 13 examples in `examples-3d`, `sample-3d`, both starters and the shell's test game. A new example is found by itself. For each one it runs these steps with no window:

1. Open the project through the Local-First `SyncPort`. Every file is of a known kind, is annotated and is canonical.
2. Start the game and connect `Remote` in memory. Read the plan, the kinds, the actions and the reference graph. Nothing is missing.
3. Move one thing in its scene with one `AtomicOp`. The running game shows the new place after the next tick.
4. Undo it, do it again, close the project and open it again. The bytes and the content hash are equal to those before closing.
5. Replay the recorded play without the edit. The hash is the recorded one. Record a play with the edit and replay it twice. The hashes are equal.

**What A-33a changes for this, and what it does not.** Step 3 needs one thing whose place is in a file. A-33a gives each example that has none a small scene file with the things that the test moves. It changes nothing else, and the pictures and hashes stay equal. Making the examples read well is the work of M5.

`packages/sample-3d` is not touched. Decision A10.1 allows it a mechanical API update and nothing more. It passes the test as it is, because its start and its areas already stand in `content/harbour-set.json`. Places in its code stay there until `R5-7`.

### 7.5 Stability

Each public export has one TSDoc tag. `@public` follows the change log and the version. `@experimental` may change in any preview release. An export with no tag fails the API test. During the preview line a `@public` break is allowed and must have a change-log entry with the edit to make.

---

## 8. Package and module consolidation map

### 8.1 Packages

The workspace has 18 package folders today and 16 after this spec.

| Package | Source lines | Feature folders | After | Change |
| --- | ---: | ---: | --- | --- |
| `core` | 6,334 | 30 | Kept | Gains engine, feel, content operations, assets, sync and host, and the `/render` entry, which holds the one `three` renderer (A14) |
| `2d` | 978 | 8 | Kept | `module2D`, scenes, clips, cameras, tilemaps, sprites on the shared quad. Loses `pixi.js` in A-22, and its card batch to `core/render` in A-25j. |
| `3d` | 8,792 | 83 | Kept | Gains `/vintage` and `/modern`, the render graph, and the `sectors3D` schema in `/scene`. Loses its own GPU layer in A-24d. |
| `vintage-3d` | 2,839 | 20 | **Deleted** | Moves to `3d/src/vintage` |
| `modern-3d` | 3,860 | 30 | **Deleted** | Moves to `3d/src/modern` |
| `physics` | 1,220 | 15 | Kept | A module, effectors, collider switch. The entry `/2d` on the 2D build of Rapier, one set of body types, and the floating capsule in 2D (A23, section 3.8). |
| `worlds` | 1,267 | 15 | Kept | Structural schema, `loadEnvironment3D` |
| `characters-3d` | 6,083 | 46 | Kept | Source modules, new content kinds, base figure templates, garment layers |
| `build-3d` | 7,671 | 51 | Kept | Source modules, a tool module. Its `sectors3D` schema moves to `3d/scene`. |
| `base-3d` | 11 | 0 | Kept | Gains one template file for each of its two figures |
| `shell` | 21,509 | 162 | Kept | No `2d` dependency, `HostPort` |
| `extensions` | 7,101 | 55 | Kept | One engine module each, directors |
| `rooms` | 605 | 0 | Kept | Gains `/sync` and a protocol number |
| `tools` | 3,055 | 6 | Kept | Tool modules, extensions, export |
| `art` | 493 | 4 | Kept | Becomes MIT with its own colour reduction, section 9.6 |
| `create-automata` | 124 | 0 | Kept | Templates use the new API |
| `examples-3d` (private) | 1,532 | 0 | Kept | Glue removed |
| `sample-3d` (private) | 285 | 5 | Kept | Mechanical API update only (A10.1) |

**Final names (A21).** A-33b renames in one mechanical unit, right before the front door (A-34) and the skills (A-35), so both publish the names that stay. Until that unit this spec, the code and every other unit use today's names. That keeps the rename out of phases 2 to 4, where it would clash with each unit in flight.

| Today | After A-33b |
| --- | --- |
| `@automataframework/base-3d` | `@automataframework/base-figures` |
| `@automataframework/characters-3d` | `@automataframework/characters` |
| `@automataframework/build-3d` | `@automataframework/world-builder` |

`@automataframework/2d` and `@automataframework/3d` stay two packages under their names. The private `examples-3d` and `sample-3d` keep theirs, because each holds 3D content alone. The count of packages does not change. A package that npm does not have yet goes out under its new name in M5.0. One that npm already has under the old name is deprecated there by the owner, like the two deleted packages.

**The rule for a suffix.** `tests/dimension-names.test.ts` holds it from A-33b on.

1. A name for one idea that 2D and 3D share has no suffix: `Sprite`, `Material`, `Light`, `Shader`, `GradeSettings`, and `Camera` where one type serves both.
2. `2D` stays on what is 2D alone and on the 2D half of a pair: `Tilemap2D`, `Plane2D`, `Vector2D`, `position2D`.
3. `3D` stays only on the 3D half of a real pair, where the 2D form exists or a unit of this spec makes it: `position3D` beside `position2D`, `module3D` beside `module2D`, `scene3D` beside `scene2D`, `useCamera3D` beside `useCamera2D`, and since A23 `body3D` beside `body2D` and `movement3D` beside `movement2D`.

A script of the unit writes the list. For each export that ends in `3D` it looks for the same name with `2D` in the public API list. Without one the suffix goes. Where the bare name would meet another export or a TypeScript global such as `Pick`, the name stays and the list says why. The reviewer reads the whole list before the unit merges.

**A name that is data keeps its bytes.** The unit renames packages, folders and TypeScript exports. A name that is written into a content file, a save, a state hash or a bake digest stays as it is through Gate A (A15). So the kind `material3D` keeps that word in its files while its type is `Material`. The unit lists each such name, and the list goes to the owner at Gate A. **The search of the unit reads that list.** An old package name may stand in a line that the list names, by file and line and with the reason, and in no other. The list starts with two lines of today: line 42 of `packages/base-3d/templates/automata-boy.json` and of `automata-girl.json`, where the field `licence` of the content file names `@automataframework/base-3d`. Whether that text is written again is a change of content, and the owner decides it after Gate A.

Counts are `.ts` and `.svelte` lines under `src`. `shell` has 1,770 lines of CSS on top. The two deleted packages are deprecated on the registry by the owner. This spec does not run that step.

### 8.2 Package graph

Current edges (measured) and changes:

```text
core      <- 2d, 3d, extensions, shell, physics, worlds, build-3d, characters-3d, tools
3d        <- physics (scene types), worlds, build-3d, characters-3d
extensions<- worlds
physics   <- worlds (peer)
2d        <- physics (the /2d entry, types only)             added in A-25d, A23
base-3d, build-3d <- characters-3d

removed   shell -> 2d, vintage-3d -> 3d, modern-3d -> 3d
added     rooms/sync -> core
          2d, 3d -> core/render
          tools -> art, build-3d -> art
kept out  3d -> build-3d, 3d -> worlds, 2d -> 3d, 3d -> 2d
          2d -> physics, 3d -> physics, physics/2d -> 3d       A23

outside   three <- core (the /render entry only), 2d, 3d     added in A-21, A14
          pixi.js <- 2d                                       removed in A-22
          three-mesh-bvh <- 3d, navcat <- build-3d, fflate <- tools
          uqr <- tools (the command `automata dev` only)       added in A-24f, A24
          nanostores <- core, shell                           back in core in A-13b, A18
          @nanostores/deepmap <- core                         added in A-13b, A18
          @pmndrs/klipp <- 3d (src/cameras only)              added in A-26b, A19
          @dimforge/rapier3d-deterministic-compat <- physics (the root entry only)
          @dimforge/rapier2d-deterministic-compat <- physics (the /2d entry only)   added in A-25d, A23
kept out  three <- the root of core, 3d/scene, 3d/bake, build-3d, and every file that Node loads for a game
```

**The one edge from `physics` to `2d` is types only (A23).** The `/2d` entry names `Scene2D` and `Tilemap2D` with `import type`, as the root entry takes its scene types from `3d`. It imports no value of `2d`, so the built entry holds no module of `2d` and none of the `three` that `2d` draws on. It looks a content file up by the name of its kind. `tests/package-boundaries.test.ts` fails on any other import from `2d` under `packages/physics`. `physics` names `2d` in its `package.json` for those types. The other direction stays out: `2d` never imports `physics`.

Section 8.6 has the list of outside packages, with the unit and the version of each.

**`2d` and `3d` never import each other (A17).** A sprite is drawn in both, so what it needs is below both: `QuadOptions`, `Shading`, `Billboard` and the kind `clip2D` in `core`, and the batch of quads with its unlit shader in `core/render`. A lit 2D game names both modules in its own `defineGame`, and that is the only place where the two meet. `tests/package-boundaries.test.ts` holds both edges out.

**`art` sits at the bottom.** It imports no package of this repository. `tools` uses its check in `automata check`, and `build-3d` uses it in `asset prepare` (section 9.6, A-01c). Both read the entry `@automataframework/art/pixels`, which has no Node import, so the same check runs in a page.

**Two moves keep the graph free of cycles.** `module3D` registers the kind `sectors3D`, and its schema is in `build-3d` today. Registering it from there would make `3d` import `build-3d`, which imports `3d`. So `plan-schema/schema.ts` and `loops.ts`, 203 lines with no other import, move down into `3d/scene`. `build-3d` imports them from there. `tests/package-boundaries.test.ts:101-115` checks the old place and moves with it. The second is `loadEnvironment3D`. It needs colliders and navigation, so it lives in `worlds`, which already sits above `3d` and `physics`.

`physics -> 3d` is four `import type` lines from the Node-safe `/scene` entry (`Model3D`, `ResolvedScene3D`, `Scene3D`, `Quaternion3D`). They vanish at build time, so the edge stays. After A-05a the last one comes from `core`.

**The `/2d` entry of `physics` reaches none of that (A23).** No file that it reaches imports `3d`, `three` or the 3D build of Rapier, and no file that the root entry reaches imports the 2D build (section 3.8, rule S33). The package still names `@automataframework/3d` and both builds in its `package.json`. So a 2D game that installs `physics` has all three on disk and none of them in its bundle, and a 2D game that does not install it has nothing. `2d` and `3d` import no file of `physics`, as today.

### 8.3 Module policy

**S12. Rules.**

1. A *source module* is a folder at `src/<name>/`. The word `features` goes away. In this section *module* means that. It is not the engine's `Module`.
2. A module holds one domain. About 400 to 500 lines is the soft limit. Over 500 is a warning in the report and over 700 fails. There is no lower limit, so an odd merge is never made to reach a number.
3. Generated files and CSS are counted apart.
4. The file import graph of a package has no cycle. Type imports count. Six exist today and are listed below. Each is broken in its own commit before any file moves.
5. Each package has `modules.json`, an ordered list from low to high. A module may import only modules before it. The list replaces the feature list in each package's architecture test.
6. A module is a domain that a person would name, such as `cameras` or `saves`. If a reader needs more than one module open to follow one feature, the cut is in the wrong place.
7. Another package may import only what `exports` names. `tests/package-boundaries.test.ts` keeps checking this, with the new entry points added.

The owner line of 2026-12-09, "if it goes over budget split it, do not ask me", still holds. What changes is the unit it applies to: a module with one shared limit, in place of about 155 shell parts and many extension parts with a number each.

**The six file cycles (measured).** `verify-move` compares moved files with their old text, so it cannot allow an edit in the same commit. Each cycle is therefore cut first, in a commit that moves nothing.

| Package | Cycle | Cut | Before |
| --- | --- | --- | --- |
| `core` | `game` types with systems, players and parts | Their shared types go to `game/types.ts` | A-03 |
| `build-3d` | `surfaces/write.ts` and `surfaces/spans.ts` | The span type goes to `surfaces/types.ts` | A-04 |
| `modern-3d` | `material-settings/tiles.ts` and `settings.ts` | The tile names go to `material-settings/names.ts` | A-04 |
| `shell` | `host/extensions.ts` and `host/host.ts` | The extension types go to `host/types.ts` | A-05 |
| `tools` | `check/models.ts` and `check/bake.ts` | The shared reader goes to `check/read-model.ts` | A-05 |
| `tools` | The command registry and each command | The command types go to `commands/types.ts` | A-05 |

**Finding that shapes the map.** Grouping folders by topic alone makes import cycles in 10 of 12 packages. The map below was made by a script that merges folders by topic and refuses any merge that closes a cycle. It keeps one acyclic order per package once the six cuts above are made.

### 8.4 Before and after

Line counts are measured at the baseline for the listed folders. RF-11 changes the `characters-3d` cloth rows, so A-02 measures again.

**`core`: 30 folders to 14 modules, then new ones**

| Module | From | Lines |
| --- | --- | ---: |
| `numbers` | maths, angles, timers, state-machine, world-query | 331 |
| `world` | context, world | 352 |
| `runtime` | game | 840, split in A-05c |
| `kinds` | content (checks), manifest, extensions | 584 |
| `content` | content (loading), upgrade | 363 |
| `input` | input: controls, directions, feed, loop, seats | 378 |
| `input-devices` | input: read, mouse-input | 436 |
| `requests` | audio queue and position, audio-3d, haptics, hints, popups, cues, motion, reach | 583 |
| `audio` | audio output and voices | 291 |
| `saves` | saves | 581 |
| `replay` | plays, commands | 294 |
| `rollback` | rollback | 339 |
| `rules` | rules, rule-parameters, episodes | 488 |
| `view` | stage contract | 209 |
| New | `engine` (with events), `schedule`, `scenes`, `tweens`, `feel`, `operations`, `references`, `assets`, `sync`, `host`, `remote` | Planned, each under 500. The camera request stack goes into `view`. |
| New, `/render` entry only | `owner`, `programs`, `screen-steps`, `filters`, `quads` | Planned, each under 500. Made in A-21 to A-25, and `quads` in A-25j from the card batch of `2d`. `owner` holds the `three` renderer, and `screen-steps` runs full-screen steps for filters. None takes a line from the GPU layer of the looks, which is deleted (A14). The graph is a module of `3d` (rule S18). |

**`extensions`: 55 to 18**

| Module | Lines | Module | Lines | Module | Lines |
| --- | ---: | --- | ---: | --- | ---: |
| levels (with life) | 428 | trade | 340 | ui-gear | 367 |
| paths | 395 | maps | 276 | ui-shop (with crafting) | 339 |
| brains | 300 | talk (with story-check) | 363 | ui-skills (with stats) | 509 |
| journal (goals, tips) | 415 | sequences (with camera steps) | 526 | ui-map | 537 |
| items (with stats) | 398 | ui-items | 212 | ui-journal | 384 |
| progression (skills, difficulty) | 247 | ui-wheel | 497 | ui-tips | 321 |

**`physics`: 15 to 3.** world 377, bodies 382, movement 412. A-25d and A-25l add the 2D entry beside them, with a module for each of the same three and one for what both entries share (section 3.8). **`worlds`: 15 to 3.** environment 427, play 480, agents 332. **`2d`: 8 to 3.** draw 294, renderer 246, stage 426 before `run` is deleted. The 2D units add `scenes`, `cameras`, `tiles` and `light`, which makes seven. Since A23 the mover is no module of `2d`. **`art`: 4 to 1.** make 365.

**`characters-3d`: 46 to 15**

| Module | From | Lines |
| --- | --- | ---: |
| `recipe` | appearance schema, upgrades and checks | 449 |
| `body` | body morphs and shape | 291 |
| `texture-atlas` | skin-paint, atlas | 297 |
| `cloth` | cloth-bind, cloth-draw, cloth-tube, secondary, and what RF-11 leaves of cloth and xpbd | 495 |
| `garment-cut` | garment-panels, garment-fit, garment-seams | 337 |
| `garment-form` | garment-envelope | 166 |
| `garment-drape` | garment-fitting, garment-drape, garment-bind | 363 |
| `garment-detail` | garment-patch, garment-trim, garment-pattern | 533 |
| `garment-sew` | garment-collar, garment-tailor, garment-cast | 492 |
| `footwear` | boot-last, footwear | 418 |
| `outfit` | garment-finish, outfit, body-cover | 449 |
| `hair` | hair-build, hair-texture, scalp | 463 |
| `authoring` | author, commands | 498 |
| `gait` | gait, body-motion, motion-intent, live-pair | 459 |
| `motion` | speech, troupe, hands, actions, face-motion, motion-layer | 339 |

The 14 `garment-*` folders become five garment modules plus one folder inside `outfit`.

**`build-3d`: 51 to 19**

| Module | Lines | Module | Lines | Module | Lines |
| --- | ---: | --- | ---: | --- | ---: |
| codecs | 427 | plan-compile (check, decals) | 536 | asset-shape | 497 |
| pictures | 250 | surfaces (colliders, scatter) | 559 | asset-collision | 202 |
| picture-materials | 256 | light | 505 | asset-place (brief) | 309 |
| picture-classes | 420 | light-bake (probes, nav) | 451 | environment | 250 |
| sounds | 306 | kits | 480 | inspection | 557 |
| plan | 316 | anatomy | 536 | commands | 298 |
| asset-intake | 460 | | | | |

**`3d`: 83 to 22, then rebuilt with the two looks**

| Module | Lines | Module | Lines | Module | Lines |
| --- | ---: | --- | ---: | --- | ---: |
| geometry | 103 | camera-modes | 354 | gpu | 315 |
| glb | 300 | effects | 480 | gpu-webgl2 | 333 |
| models | 516 | bake | 383 | gpu-webgpu | 420 |
| scene | 426 | bake-write | 480 | draw | 496 |
| rig | 485 | built-scene | 250 | surfaces | 521 |
| figure-content | 315 | light | 268 | figure-draw | 364 |
| pose | 327 | look | 508 | stage | 527, replaced in A-10 |
| cameras | 522 | | | | |

| Look | Modules (lines) |
| --- | --- |
| `3d/src/vintage`: 20 to 7 | settings 357, light 376, materials 449, scene 464, figures 420, screen 363, look 395 |
| `3d/src/modern`: 30 to 13 | tiers 235, water-low 84, sky 234, pbr 506, occlusion 204, post 426, materials 195, frame 313, lights 532, figures 312, surface 243, baked-light 392, look 165 |

After A-21 to A-25 the copied GPU helpers are gone, every shader is a TSL module, and `3d` has the new modules `sectors`, `materials`, `render-graph`, `overlay` and `picking`. The modules `gpu`, `gpu-webgl2` and `gpu-webgpu` of the table above are deleted in A-24d, 977 lines at `0b58ac94`. The final line count is not predicted here.

**`tools`: 6 to 7.** check-words 435, check-models 484, check-look 303, check-content 510, commands 451, play-commands 525, export 232.

**`shell`: 162 to 63.** The shell keeps more modules, because most of its folders are separate screens. Topic groups and their module counts:

| Topic | Modules | Lines | Topic | Modules | Lines |
| --- | ---: | ---: | --- | ---: | ---: |
| words | 1 | 539 | hud | 3 | 859 |
| formats | 1 | 504 | overlays | 2 | 707 |
| theme | 2 | 562 | dialogue | 2 | 432 |
| settings, access | 4 | 849 | sound | 2 | 368 |
| page | 2 | 918 | screens | 5 | 1,555 |
| startup | 4 | 1,496 | dialogs | 2 | 531 |
| frames, film | 3 | 1,059 | saves | 1 | 462 |
| play, rounds | 3 | 942 | navigation | 3 | 960 |
| replay | 2 | 331 | host | 2 | 903 |
| input | 3 | 1,274 | develop | 3 | 1,088 |
| touch | 3 | 1,264 | hints | 3 | 1,116 |
| controls | 3 | 1,148 | players, online | 4 | 1,588 |

The largest single modules are `start` (646), `screens` (585) and `theme` (542). CSS is 1,770 lines on top, 1,260 of them in `screens`.

**Two totals.** The move turns **530 feature folders into 193** (188 in the packages above plus five in `sample-3d`, which is not touched). The later units add 25 new modules (15 in `core`, five in `2d`, five in `3d`), so the refactor ends at **about 218**. The first number is what A-02 to A-05 prove. The second is planned.

### 8.5 The move tool and the checks

- `scripts/move-modules.ts` reads a map file, moves folders with `git mv`, rewrites import paths and writes `modules.json`. A move commit contains nothing else.
- **Move proof.** `scripts/verify-move.ts` compares each moved file with its old version after removing import and export specifiers. Any other difference fails.
- `scripts/check-line-budgets.ts` loses its per-part tables and reads `modules.json`. It prints the same report, warns over 500 and fails over 700. A module over 700 needs a line in the file with a reason and the unit that removes it. `runtime` is the only one at the start.
- `tests/module-graph.test.ts` checks file cycles, module order and package edges for the whole workspace. It replaces the architecture test that 15 packages each carry.
- `packages/shell/tests/parts.ts` is deleted in A-05.
- **Tailwind reads folders by path.** `packages/shell/src/features/screens/styles/shell.css` names the folders that use utility classes in 39 `@source` lines (measured, lines 27 to 66). A wrong path gives no error. It only drops the classes, and a screen loses its layout. So `move-modules.ts` rewrites these lines from the same map, and a test fails when an `@source` path matches no file. The test also compares the list of generated class names before and after the move.

Files that name packages or folders and must change in the same unit as the move:

| Kind | Files |
| --- | --- |
| Settings | `tsconfig.json` paths, `playwright.config.ts`, `knip.json`, `.github/workflows/*`, `shell.css` |
| Scripts | `scripts/select-browser-tests.ts`, `scripts/sync-starter-skills.ts`, `scripts/preview.ts` (lines 31 to 80), `scripts/playwright-setup-3d.ts:33`, `scripts/quay-crate.ts:1` |
| Workspace tests | `tests/dimension-names.test.ts`, `tests/package-boundaries.test.ts`, `tests/no-content.test.ts` (lines 7, 55 and 126), `tests/looks/*`, `tests/scripts/select-browser-tests.test.ts` (it names `vintage-3d` and `modern-3d`), `tests/scripts/preview-route.test.ts` |
| Package tests | `packages/tools/tests/lib/install-3d.ts:10`, `packages/shell/tests/lib/test-game.ts:84`, `packages/create-automata/tests/cli.test.ts:123` |
| Documents | `docs/superpowers/features.md` |

### 8.6 Outside packages (A16)

The audit of 2026-12-23 installed and measured each candidate in a throwaway folder (`docs/superpowers/audits/dependency-replacement-audit/README.md`, base `7a391194`). This section is its result as a plan. Nothing here is installed by this spec's text. **Every package below still needs the owner's approval in the unit that adds it.** That is a `[!]` of section 10.6, and `AGENTS.md` asks for it. Five have it already, by a decision that names the exact version: `nanostores` (A18), `@nanostores/deepmap` (A18, in the answer to the plan audit of 2026-12-24), `@pmndrs/klipp` (A19), `@dimforge/rapier2d-deterministic-compat` (A23) and `uqr` (A24). Their units ask again only where the version, or what the package brings with it, is not what the owner named.

**Five rules for every outside package.**

1. *An exact version.* No range. The unit installs the version named here, reads its licence file again and says so. An upgrade is a pull request of its own. This holds for what a package brings with it too. A dependency of a dependency is named in the table, pinned at one exact version in the workspace, approved with its parent and listed in the notices.
2. *A line in `THIRD_PARTY_NOTICES.md`,* added by the same unit (section 9.5).
3. *Numbers stay the framework's own (A15).* A package may draw, pick, pack or bake. It never feeds a state hash. The audit ran `Math.sin` over 200,000 inputs in V8 and in JavaScriptCore on one computer and got two digests, so any package that uses the engine's own trigonometry is kept out of the simulation.
4. *No bake digest moves before Gate A.* A new encoder, simplifier or baker waits for M4A or M4B, and its new digests are approved by the owner once (section 10.5).
5. *The architecture tests name it.* A package may be imported only where this section says. The test of `build-3d` allows `3d`, `art`, `core` and `zod` today, and the unit that adds a package there changes that list.

**Adopted.** Sizes are minified and gzipped. *Runtime* is what a shipped game downloads. *Build only* never reaches a game.

| Package | Version | Licence | Unit | Where and for what | Size | If the owner says no |
| --- | --- | --- | --- | --- | ---: | --- |
| `three`, with `@types/three` for development | 0.188.0 | MIT | A-21 `[!]` | `core` (the `/render` entry only), `2d` and `3d`. The one renderer (A14). One test fails when two packages name two versions. | 232,749 runtime | There is no other plan. A14 is the decision, and the question at A-21 is the exact version and the lockfile. |
| `nanostores` | 1.5.5 | MIT | A-13b. Approved (A18). | `core`, for the stores of a simulation (section 2.2, rule S32). `shell` holds the same exact version today, so the lockfile gains no package. A-06 took it out of `core`, and A18 puts it back. A game never imports it for its state. | Not measured by the audit. Every game loads it through `shell` today. A-13b measures both starters before and after. | Rule S14 stays, and A-13b is not done |
| `@nanostores/deepmap` | 1.0.0 | MIT | A-13b. Approved (A18): the owner said yes to this exact version on 2026-12-24, in the answer to the plan audit. | `core`, for `sharedDeepMap` alone. It is the package of the Nano Stores project for a nested store. `nanostores` 1.5.5 marks its own `deepMap` as deprecated and names this package, so the framework never calls the deprecated one. Its one peer is `nanostores` `^1.4.0`, which the pin of 1.5.5 meets. It has no dependency of its own, and the registry does not mark it as deprecated. It does not export the constraint of its store by name, so `core` writes the same type as `NestedData` (rule S32). `shell` does not import it, and a game never imports it for its state. | Not measured by the audit. A-13b measures both starters before and after. | `sharedDeepMap` is not made. A nested thing is then a `sharedMap` whose top keys are written whole. |
| `@pmndrs/klipp`, and `math`, which it depends on | 0.20.1, and `math` 0.0.0-canary-20261203-14f51529 | MIT, both | A-26b. Approved (A19). `[!]` for the version of `math`. | `3d`, under `src/cameras/` alone, for the drawn pose of a camera (section 6.2). Never in the simulation. It is below 1.0 and a canary of it comes out most days, so the pin matters. Its five peers, `three` among them, are optional, and the adapter imports the core entry, which names none. **It names `math` at one exact canary of 2026-12-03, and `navcat` names `math` as `^0.2.0`, which A-28b pins at 0.2.0.** A-26b first sets an override of the workspace that gives the library `math` 0.2.0, and runs the pose tests of its adapter under both versions. The plan audit ran one probe of 240 frames that way and got one digest under 0.2.0 and under the canary. A probe is a hint, so the unit still runs every pose test under both. If every pose is equal, the lockfile holds one `math`, at 0.2.0, and A-28b changes nothing there. If one differs, the lockfile holds exactly two, each exact and each with its line in the notices, and a test names the pair. That is then the one exception to the single version of rule 1. | Not measured by the audit. The package is 1.0 MB unpacked with all five entries. A-26b measures the core entry in the 3D starter before it merges. | The adapter is not built. Every rig draws the pose of the simulation, as today. |
| `@dimforge/rapier2d-deterministic-compat` | 0.21.0 | Apache-2.0 | A-25d. Approved (A23): the owner said yes to this exact version on 2026-12-24, and confirmed it the same day with the measured sizes. | `physics`, behind the entry `/2d` alone, for opt-in 2D bodies (section 3.8, rule S33). It is the 2D build of the engine that `physics` uses for 3D, at the same version. The registry lists no dependency for it. It steps a world inside `onTick`, like the 3D build, and its snapshot is saved state. It gets its line in `THIRD_PARTY_NOTICES.md` beside the 3D build. | *Measured* on the package of the registry on 2026-12-24: 2.44 MB of WebAssembly (2,436,321 bytes), 924 KB gzipped. The file that a game loads, `dist/rapier.mjs`, holds that WebAssembly as text and is 3.45 MB (3,452,335 bytes), 1.29 MB gzipped (1,295,567 bytes). Runtime, and 0 KB in a game that does not import the entry. The decision first named about 1.3 MB and about 450 KB, which nobody had measured and which were too low. The owner saw the measured numbers and confirmed the yes on 2026-12-24. A-25d measures the 2D starter with the entry and without it. | It has the yes. If the version that installs is not 0.21.0, the unit asks again, and 2D bodies and the 2D character controller wait. |
| `uqr` | 0.1.3 | MIT | A-24f. Approved (A24): the owner said yes to this exact version on 2026-12-24. | `tools` alone, for the QR code that `automata dev` prints in the terminal (section 6.7). `tools` is what an author runs, and no game holds it. *Measured* on the registry on 2026-12-24: version 0.1.3, licence MIT, no dependency, 79,278 bytes unpacked. A-24f reads the licence file again, records these numbers and adds the line in `THIRD_PARTY_NOTICES.md`. | 0 runtime. Development only, and a test finds no byte of it in a built starter. | `automata dev` prints the address as text alone |
| `fflate` | 0.8.4 | MIT | A-31b `[!]` | `tools`, behind `packZip`, always with one fixed `mtime` (section 11.5) | 4,671 runtime | `packZip` uses the browser's `CompressionStream`, and its bytes may differ between engines |
| `three-mesh-bvh` | 0.10.1 | MIT | A-29 `[!]` | `3d`, for picking and for the rays of an editor (section 6.4). Never for a ray of the simulation, and not in the light baker before Gate A. | 15,468 runtime | The plain `rayMesh3D`. A pick still reads the `owner` target. |
| `navcat`, and `math`, which it depends on | 0.5.0, and `math` 0.2.0 | MIT, both | A-28b `[!]` for the baked mesh. M4B.7 for paths in a game. | `build-3d`, outside its `/kinds` entry, for an optional navigation mesh in a file of its own (section 12.4). `navcat` was changed on the day of the audit and is below 1.0, so the pin matters. It names `math` as `^0.2.0`, which is a range. A-28b pins `math` at exactly 0.2.0 with an override of the workspace, so the lockfile holds one exact version of each. Since A19 `@pmndrs/klipp` brings `math` first, in A-26, and the row of that package says how the two pins meet. The owner's yes at A-28b names both packages. | 24,081 build only. 10,998 runtime from M4B.7. | A-28b ships the links and obstacles alone |
| `meshoptimizer` | 1.3.0 | MIT | M4A.0 `[!]`, after Gate A | `build-3d`, in place of `asset-shape/levels.ts`, 135 lines. It simplified 10,406 triangles to 2,601 in 39 ms, where the framework took 402 ms. Silhouettes, material seams and skin weights are compared in pictures first. The impostor baker stays. | 19,195 build only | `levels.ts` stays |
| `@pixiv/three-vrm-springbone`, and the four packages of types that it depends on | 3.7.0, each | MIT. The unit reads the licence of each of the five. | M4A.1 `[!]`, after Gate A. Chosen by the owner (A24). | The cloth extension alone (below, and section 10.5), for the chains of hair, capes and cloth, with ball, capsule and plane colliders, on WebGPU and on WebGL2. Never in the simulation: it moves joints for drawing and feeds no hash, so rule 3 holds whatever its arithmetic gives in another engine. Its one peer is `three` `>=0.137`, which the pin of 0.188.0 meets. *Measured* on the registry on 2026-12-24: licence MIT, and four dependencies, each at exactly 3.7.0: `@pixiv/types-vrm-0.0`, `@pixiv/types-vrmc-springbone-1.0`, `@pixiv/types-vrmc-springbone-limit-1.0` and `@pixiv/types-vrmc-springbone-extended-collider-1.0`. The unit first proves the fit with the framework's rigs on one figure, and it asks before the commit that adds the package. | Not measured. M4A.1 measures one 3D game with the extension and without it. A game without the extension holds 0 KB of it. | The framework's own `secondary` module moves the chains of the extension |

**What `three` 0.188.0 already ships.** The largest saving of the audit is no new package. These are parts of the pinned library, so they need no approval of their own. The audit checked that they link. **None was drawn**, so each is proved by its unit.

| Part of `three` | Size | Use | Unit |
| --- | ---: | --- | --- |
| Screen effects as TSL nodes: ambient occlusion, blurs, bloom, `TRAANode`, `TAAUNode`, `FSR1Node`, motion blur, depth of field | 1,948 to 5,293 each | A pass starts from the node where it gives the approved look (section 5.4) | A-23 builds the candidates for today's passes, and A-24d judges them. M4B.6 for motion blur and depth of field. |
| The HDR and EXR loaders | 12,915 | No reader of the framework's own for sky and light pictures | M4B.2 |
| `ClusteredLighting`, with its `ClusteredLightsNode` | 3,752 | Tried as a candidate for the node `light-clusters`, in place of `modern/lights`, 532 lines. The framework's arithmetic stays as the fallback. | A-24, judged in A-24d |
| `unwrapUVs` | 6,284, build only | Tried against xatlas for the second UV set of an imported mesh | M4B.2 |
| `LightMapper` and `RayTracedRadiosity` | 11,389, build only, with `three-mesh-bvh` | The second fallback of the light baker. They need a WebGPU device, and GPU results do not match between machines, so they never feed a digest. | M4B.2 |
| `SkeletonUtils` retargeting | 1,589 | Tried before the framework writes its own `retarget` | M4A.1 |

**Tried first.** Each is a spike with a fixed end, like A-01b: a report, a yes or a no, and no dependency until the owner has seen it.

| Candidate | Version | Where | The question |
| --- | --- | --- | --- |
| A Rust light baker: `rayon`, `glam`, and `parry3d` or `bvh` | 1.12.0, 0.34.4, 0.31.1 or 0.13.0 | M4B.2 | Below |
| `unwrapUVs` of `three` against `xatlas-wasm` or `watlas` | 0.188.0 against 0.2.0 or 1.0.1 | M4B.2, before the baker | Which leaves fewer seams and fewer wasted texels on one imported model. The kits make their own lightmap UVs already. Fewer charts mean fewer seams, and the first numbers are no ranking: 293 charts on one mesh against 34 on another. |
| `@pmndrs/upscaler` | 0.6.2 | M4B.6, after A-24c | Is it visibly better on a real phone than `TAAUNode` and `FSR1Node`? It needs WebGPU, throws on WebGL2, reads inner parts of `three` and costs 48 KB. WebGL2 keeps the nodes of `three` in every case. |
| `navcat/blocks`, crowds | 0.5.0 | M4B.7 | Can agents steer round each other with position and steering kept in framework state? A crowd restored from JSON took another course, so a crowd is never game state. |
| `math/ik` | 0.2.0 | M4A.1 | Does its FABRIK give equal bits in both engines? It imports the quaternion code that did not. If not, it moves poses for drawing only, outside the hash. `two-bone.ts` stays. |
| `math/noise` | 0.2.0 | The first unit that needs noise | `simplex3d` and `worley2d` gave equal hashes in both engines. The core of `math` never replaces `core/numbers`. |
| `@gltf-transform/core`, `extensions`, `functions` | 4.5.1 | M4A, after Gate A | Draco, KTX2 and other extensions in imported files. The framework's stricter checks stay after it, and `glb/read.ts` stays in games. |
| `partysocket` | 1.3.0 | A-20, or the first client unit of Spec B | Does it leave enough over a plain `WebSocket` with `maxEnqueuedMessages: 0`? The log rebases each waiting transaction, so blind resending is wrong and `SyncPort` owns the queue. |

**Not now.**

| Package | Why it waits | Look again when |
| --- | --- | --- |
| `@pmndrs/gi` | Not on npm. WebGPU only, and pinned to `three` 0.187. | It has a release that accepts the pinned `three` |
| `@pmndrs/raytracer`, `@pmndrs/pathtracer`, `@pmndrs/bvh` | About five weeks old, WebGPU only, 300 to 353 KB each. `bvh` excludes 0.188. | A unit needs reference pictures for a baker |
| `@pmndrs/uikit` | Classic GLSL through `onBeforeCompile`, so its panels would not draw on `WebGPURenderer`. 584 KB. The shell draws screens in Svelte. | Never planned |
| `@pmndrs/vanilla` | Mostly classic GLSL, and it does not load in Node | Never planned |
| `@pmndrs/glyph` | 626 KB with its WebAssembly, fonts baked beforehand (section 3.1) | A game needs words in the 3D world that stay sharp close up, long paragraphs or animated letters |
| `@pmndrs/pointer-events` | Nothing needs events on objects in the world yet | A public example does, after A-29 |
| Blood 0.0.21 | Early pre-alpha, and it needs Clang 16 or newer to compile. The owner chose Rust in its place. | Not planned |
| `three-bvh-csg`, `manifold-3d` | The owner keeps CSG out of the editor | Not planned |
| `flatbush`, `potpack`, `maxrects-packer` | No profile shows a need. The layout of today's packer is part of the bake digests. | A profile does |
| `three.quarks`, `three-gpu-pathtracer`, `@sparkjsdev/spark` | GPU particles, reference pictures and large splat scenes are not work of this spec | M4B.7 or later |

**Stays the framework's own.** Seeded random, the trigonometry of `core/numbers`, eases, state hashes, canonical JSON, `AtomicOp`, the PNG, JPEG and WAV codecs, loudness, colour, pixel art, autotiling and path curves, garments with the binding and the drawing of cloth, gamepad and haptics. Each either feeds a hash, or is part of a bake digest, or is smaller than the package that would replace it.

**Cloth and secondary motion are an extension (A24).** The cloth solver that runs on the processor is too heavy for a phone, so M4A.1 drops it. Two things move cloth, hair and capes in its place. The first is `@pixiv/three-vrm-springbone` at exactly 3.7.0: chains of joints on springs, with ball, capsule and plane colliders, fast on a phone, on WebGPU and on WebGL2. In the table of tried packages it was a spike with an open question about determinism. A24 makes it the chosen backend, and the question falls away, because the motion is presentation and feeds no hash. The second is optional and needs no package: a sheet of cloth as a Verlet compute pass written in `three/tsl`, for a wide piece such as a skirt or a flag, on WebGPU alone. On WebGL2 and at the `low` level the same piece falls back to chains. Both ship together as **the first real extension**, a folder with an `extension.json` and no special place in the framework. It lists `monitors` for the milliseconds of its step and for the number of live chains, `inspectorActions` for a garment, and it obeys `strip` and `refuse` through `extensionTargets`. So it proves the extension system from end to end, as the fixture of section 7.4 does in small. The binding and the drawing of cloth stay the framework's own (`shared/cloth`, A-22a). Nothing of this changes before Gate A: every picture of the corpus keeps the motion that it has, and the owner sees the outfits of the repository in motion before the old solver is deleted.

**The three PNG files stay apart.** `3d/bake/read.ts`, `art/lib/png.ts` and `build-3d/pictures/png.ts` are 347 lines together, and sections 1.5 and 8.2 keep them separate. `art` depends on no other package. The readers of `art` and `3d` import `node:zlib`, so neither can move to `core`. The bytes of the writer in `build-3d` are in the bake digests, and no other encoder gives those bytes.

**The light baker of M4B.2 is a Rust program behind a file boundary (A16).** It bakes deterministic lightmaps, and light probes in a 3D volume, from many bounces of traced light. Characters made of Gaussian splats move through that volume and read the probes while the game runs, as figures read the baked light field today. It is a spike first. Nothing of it was compiled for the audit.

- *The boundary.* `build-3d` owns the file format. It is a Node package. Only its `/kinds` entry, and from M4A.1 the parts that make characters, stay free of Node. So the code that writes and reads the baker's files stays out of `/kinds` and out of those parts, and so does the code that uses `navcat`. An architecture test of `build-3d` holds both. `build-3d` reads the glTF file, adds the second UV set, and writes `scene.json` with one flat binary file of positions, normals, UVs, colours, emission, lights and the probe grid. `packages/tools` starts the native program, which keeps the handling of processes out of `build-3d`. The program reads both files and writes 32-bit float lightmap and probe values with a `report.json`. `build-3d` checks the sizes, converts to the present formats and packs the atlas.
- *Nothing else learns that it exists.* No part of it is in a shipped game, in an export or in `pnpm install`. **A shipped game stays TypeScript and `three` only.**
- *Crates.* `rayon` for threads, `glam` for vectors with its feature `libm`, and one ray tree: `parry3d` with `enhanced-determinism` first, `bvh` second. The compiler is pinned in `rust-toolchain.toml`, and `Cargo.lock` is committed.
- *Fixed order.* A parallel `sum` or `reduce` over floats may group them differently in each run. So each texel and each probe owns its samples, is seeded by its index, adds them in a fixed order, and the results are collected by index.
- *It passes only if all four hold.* One thread and many threads give equal bytes. Windows, Linux and macOS give equal bytes, or else one named platform bakes and the result is committed. The picture is clearly better than today's baker, or the bake is at least five times faster at equal quality. The program builds in CI from the pinned compiler and lock file, which is a workflow change that the owner approves with the spike.
- *The fallback, in order.* First today's TypeScript baker, `light-bake/` in `build-3d`, 451 lines, which already traces two bounces with a fixed seed. More bounces and real surface colours are changes to it, and no new program. Then `RayTracedRadiosity` and `LightMapper` of `three`, for a preview that feeds no digest.
- *A project without the Rust program always bakes with the TypeScript baker.* The approved bakes stay on it through Gate A.

---

## 9. Open-source surface and canonical `skills/`

### 9.1 What exists and what is missing

Measured at the baseline: `README.md`, `LICENSE` (MIT), `AGENTS.md`, `REVIEW.md` and a README in 15 packages. There is no change log, contributing guide, code of conduct, security policy, issue template or pull request template. The 14 skills live in `packages/tools/skills` and are copied to four folders in the two starters.

### 9.2 Front door

| File | Content |
| --- | --- |
| `README.md` | One picture, one sentence, `npm create automata@preview`, the 2D starter from section 2.5 in full, links to the cheatsheet, guides and examples |
| `CHANGELOG.md` | One entry per user-visible change with the edit to make. A test fails a pull request that changes the public API file without an entry. It starts in A-08a, with the first breaking unit, and not at the end. |
| `CONTRIBUTING.md` | Set-up, one command for all checks, module policy, the review checklist from section 1.5, how to add a kind, a node, a filter, an action and a tool module, and **what a pull request from a fork can and cannot run** (below) |
| `CODE_OF_CONDUCT.md` | Contributor Covenant, with a contact the owner chooses |
| `SECURITY.md` | Private report route, supported versions, what `Remote` is and why it is never in a build |
| `.github/ISSUE_TEMPLATE/` | Bug with a replay file, content problem with `automata check` output, feature request |
| `.github/pull_request_template.md` | Why, what changed, proof, preview link, and the nine questions from section 1.5 |
| `THIRD_PARTY_NOTICES.md` | Every outside work this repository contains or ports code from, with its licence text. Section 9.5. |
| `docs/cheatsheet.md` | Section 6.1 |
| `docs/guides/` | One page and one picture each: first 2D game, first 3D game, how a hit feels, sprites, light and depth in 2D and 3D, looks and filters, materials and lights, characters, rooms and portals, cutscenes and missions, saves and replays, editing content, writing an extension, exporting |
| `docs/architecture.md` | The diagram in 1.2, the package graph and the module policy |

Pictures in guides come from `automata shot` on a named test state, so they can be made again. A test checks that each picture's source still exists. It does not compare pixels.

**Pull requests from a fork.** A fork gets no secrets. The check `private-names` reads its list from a secret, so on a fork it cannot run. **It fails there, and it stays that way.** `AGENTS.md:62` asks for a check that fails closed, and a check that passes because it could not look is worth nothing. On a pull request it is a required check of its own, the job in `.github/workflows/commit-authors.yml:38`. While it is red the pull request cannot be merged. The job `gate` in `ci.yml` does not wait for it: `ci.yml` has a second job with the same name that runs on `main` only, and on a pull request `gate` expects that one to be `skipped`. So on a fork `gate` can be green while the merge is still blocked. `CONTRIBUTING.md` says so before the first step and describes the way in:

1. The author opens the pull request from the fork as usual. All other checks run. `private-names` is red, and its text says why and links to this section.
2. A maintainer reads the changes. Then they push the same commits, with the same author, to a branch in this repository and open a pull request from it. All checks run there, `private-names` too.
3. The maintainer's pull request names the first one, and the review goes on there. After the merge the first one is closed with a link.

No setting makes the check pass on a fork, and no workflow that has the secret ever runs code from a fork. A-34 writes the text and the message. It does not change the check.

**Example code is tested code.** Every `ts` block in the README, cheatsheet, guides and skills is extracted and compiled, as `packages/core/tests/readme.test.ts` does for one README now.

### 9.3 API reference

- Every public export has TSDoc: one sentence, parameters, and an example for a function a beginner uses.
- `docs/api/<package>.md` is an extracted list of exports and signatures. It is committed. A change to the public API is then a visible line in a pull request.
- `tests/consumers/` holds two small projects, one 2D and one 3D. A-08a makes them, so each breaking unit after it is checked from outside. They install the packed tarballs and compile with `tsc --noEmit` under `nodenext` and under `bundler` module resolution. `skipLibCheck` is off, so a broken `.d.ts` file fails.

### 9.4 One canonical `skills/`

- The 14 skills move from `packages/tools/skills` to the root `skills/`. That folder is the only one a person edits.
- A new `skills/automata-core/SKILL.md` is the router. It holds the mental model in under 100 lines and a table that says which skill to open for which task.
- **The commands are the default way to work (A20).** The router and every skill that changes a project teach `create_content`, `delete_content`, `edit`, `rename`, `press` and `scaffold_code` first, each by its CLI and its MCP name. A hand edit of a JSON file comes second, for what no command covers. A TypeScript file is still edited directly, and `scaffold_code` only writes its first lines. The skills show game state in the stores of rule S32 (A18).
- A new `skills/make-pixel-art/SKILL.md` teaches the only way a generated picture gets into a game: section 9.6.
- A new `skills/author-2d-scene/SKILL.md` teaches the high-effort 2D look. It holds what the package leaves out (section 3.7): choosing a palette and a light direction first, building a scene from planes, painting surfaces with normals, posing figures that read at a small size, and tuning the feel table. It ends with a **look round**: render the scene, compare it with the reference at real size, name the three weakest things, fix them, and repeat until a round finds none. Its code samples come from the 2D examples, so they compile.
- `scripts/sync-skills.ts` copies them to `packages/tools/skills` for publishing and to the four starter folders. All copies are marked generated.
- `tests/Skills.test.ts` fails when a copy differs, when a skill names a command, export, content kind or file that does not exist, when a front-matter field is missing, when a code block does not compile, or when the router misses a skill.
- `site/.well-known/agent-skills/index.json` is generated. Each entry has `name`, `type`, `description`, `url` and `digest`, where the digest is SHA-256 of the raw file. The discovery format is a draft, so the generator is one small file and the test pins the schema address it was written for.
- `llms.txt` lists the guides, the cheatsheet, the API pages and the skills with one line each. `llms-full.txt` joins the cheatsheet and guides.
- **`skills/find-an-example` is pinned while the refactor runs.** Today it links to `tree/main`, so an agent with an installed preview would read examples for another API. A-01 points it at the commit of the last release. It stays there until M5 has made the examples again. Until then the examples on `main` are not what a person should copy from. M5 then lets it follow the installed version.
- **Docs over MCP.** `automata mcp` gains `search_docs` with `search` and `read`. It reads the docs packed in the installed version, so an agent never sees instructions for another version. It needs no hosted service.

Where the `.well-known` folder is served is the site's concern. This repository produces the files.

### 9.5 What is open, what is not, and the licences

**Everything in this repository is free and open source, and it stays that way.** A person can make, export and sell a game with it and owe no royalty and no fee. What stays is the attribution that a bundled font or motion-capture clip data under CC-BY 4.0 asks for.

| In this repository | Not in this repository, and never added |
| --- | --- |
| The runtime, renderers, content kinds, ops, sync contracts, tools, skills and examples | Billing, prices, licence keys or feature locks |
| The hooks an editor needs: annotated schemas, ops, `Remote`, overlay, picking, time travel | An editor's interface code |
| `SyncPort` and an authoritative log that anyone can host | Accounts, sign-in or team permissions |
| `HostPort`, with an optional purchase interface that a host platform fills | A payment provider |
| Local reports that a person asks for | Telemetry or a call home |

**Automata Studio** is a separate closed-source product for desktop and tablet. It lives in its own repository. Every starter and example here must open in it, and section 7.4 tests that through public contracts. It uses only what these packages export, the same as any other studio's tool. It has no private entry point, no special build and no early access to a contract. If it needs something that is missing, the change is made here, in public, for everyone.

**A test holds the line.** `tests/open-boundary.test.ts` fails when:

1. a package imports a payment, analytics, sign-in or error-reporting library;
2. source code contacts another server outside a short list of files, each with its reason: the room port, the development socket, the `link` and `export` uploads, and the picture service that `art` calls when the author asks it to. A game that reads its own files is fine;
3. a `package.json` has a licence that is not in the table below;
4. a file imports a path outside `exports`, or names a package that is not public.

| Licence | What | Rule |
| --- | --- | --- |
| MIT | **Every package in this repository, with no exception** | The rule for all code, first-party or copied in |
| OFL 1.1 | Fonts in `shell` | Shipped with their licence files |
| CC0, CC-BY 4.0, MIT | Curated motion-capture clip data in `base-figures` (from M4A.1) | Clip data only. Every line of code stays MIT. Shipped with its notice and licence text. M4A.1 updates `tests/licences.test.ts` and carries the credit into exported games that include those clips. |

Outside dependencies keep their own licences and are listed in `THIRD_PARTY_NOTICES.md`. One is not MIT-like: Mediabunny, MPL-2.0, which the shell uses unchanged to save a video. Every package that section 8.6 adopts is MIT: `three`, `fflate`, `three-mesh-bvh`, `navcat` with `math`, which it depends on, and `meshoptimizer`. Each gets its line in the unit that adds it, and `pixi.js` loses its line in A-22. The crates of the Rust light baker are MIT or Apache-2.0. They are in no package and in no game, and a notices file beside the program's source lists them. `tests/licences.test.ts` runs on every pull request from A-01c on. It fails when a package of this repository names another licence than MIT, when a copied-in file has a licence that is not on the list above, and when a dependency that a package ships or needs at run time is GPL, AGPL or has no licence. *Changed by A25:* the curated starter pack of motion-capture clips lives in `packages/base-figures`, beside the base figure templates, which is `base-3d` until A-33b, and a clip that a project imports lives in the content folder of its game. M4A.1 updates `tests/licences.test.ts` so that it allows clip data whose licence was verified at its original source as CC0, CC-BY 4.0 or MIT, with its notice and licence text beside it, and it keeps all code strictly MIT. M4A.1 also carries the CC-BY 4.0 credit from `THIRD_PARTY_NOTICES.md` into every exported game that ships those clips.

**S19. `art` becomes MIT.** Its GPL part is one compiled file. A-01c replaces that file and keeps the MIT parts of the library around it. Section 9.6 has the design. These lose their exception text in the same unit: `README.md:10-12`, `REVIEW.md:14-15`, the package's `LICENSE`, `SOURCE.md`, `package.json` and `src/index.ts`, and the row "A blown-up picture shrinks back to its real pixels" in `docs/superpowers/features.md` (line 806 at `12d1fe03`, line 851 at `65cf8ee4`). The waiting row at `roadmap-details.md:345` (at `65cf8ee4`), which asks for the exact GPL source, is closed because there is none left.

**A private look stays private (A12).** Open source here means the engine and its generic parts, and it does not mean every picture that somebody made with them. The generic `crt` and `lcd` filters and the `ScreenFilter` seam are public and MIT. The hybrid CRT and LCD screen is a custom look. It is in the repository today, it stays through Gate A because approved pictures use it (section 5.6), and M4A.0 takes it out before the first publish in M5.0. From then on it is a private `ScreenFilter` in its owner's own repository, like any studio's own look, and it uses only what these packages export. M5.0 checks that the packages to publish do not hold it.

**Ideas and ported code.** An idea needs a mention. Copied or closely ported code needs the original notice. If a unit ports a function from `xikhar/pixelcore`, which is MIT, the unit adds its copyright line and licence text to `THIRD_PARTY_NOTICES.md` and names the source file in a comment.

### 9.6 Generated pixel art: one pipeline, always quantized, MIT

An image model draws "pixel art" that is not pixel art. The pixels have uneven sizes, the edges are half clear, and a flat wall has two thousand nearly equal colours. **Every generated picture that is meant to be pixel art goes through one pipeline before it enters a project.** There is no way round it.

**What stays.** `jenissimo/unfake.js`, copied in at commit `6636868`, is MIT and is the pipeline. `edge-detect.js` stays as it is. `pixel.js`, `cvfree.js` and `utils.js` stay with the small edits listed below. All keep their licence.

**What goes.** The compiled core `vendor/unfake/vendor/unfake-core/unfake_wasm_bg.wasm` (445 KB) contains `imagequant` 4.4.1, which is GPL-3.0-or-later. It goes, with its loader `unfake_wasm.js`, its worker, `core-client.js` and `core-codec.js`. The hidden Chromium page in `clean.ts` goes too.

**What takes its place** is one TypeScript file, `src/pixels/core.ts`. It exports the same three names that the library imports today: `ensureCoreWorker`, `runCoreOp` and `CORE_DS`. `ensureCoreWorker` answers `true`, because the code is there at once. `runCoreOp` calls plain functions. So the library's own logic does not change.

*Measured:* the library calls 15 operations by name. Each has one answer:

| Operation | Replacement | From |
| --- | --- | --- |
| `quantize` | Wu's method in Oklab for a free palette, and the nearest palette colour for a fixed one | Written new from the published method |
| `detectGrid`, `gridForScale` | A grid whose cells are not whole pixels, such as 10.24 | Ported from the MIT source of the same core, without its `imagequant` part |
| `elasticBounds` | Cells of uneven size that follow the drawn edges | The same |
| `downscaleGrid`, `downscaleBounds` | One pixel per cell by its main colour | The same |
| `downscale` | `downscaleGrid` with a whole-number grid that starts at 0 | One line |
| `detectTiled`, `detectLegacy` | `tiledEdgeDetect`, `singleRegionEdgeDetect` | `edge-detect.js`, already there |
| `cropOffset` | `findOptimalCropOffset` | `cvfree.js`, already there |
| `morphCleanup` | `morphologicalCleanupCvFree` | `cvfree.js`, already there |
| `encodePng`, `detectAuto`, `detectColorCount`, `contentAdaptive` | **Removed**, with the settings and the code that lead to them. The pipeline gives back a picture and writes no file, and the package uses none of the other three. | |

**The pipeline has no Node import.** Reading and writing a PNG stay in `src/lib/png.ts`, which imports `node:zlib`. Only the callers that have files use it: `make-art`, `asset prepare` and `automata check`. Neither `src/pixels/core.ts` nor the entry `@automataframework/art/pixels` imports it, so the entry also runs in a page. A page reads a PNG with its own canvas. A test bundles the entry for a browser with the helper in `tests/lib/bundle.ts` and fails when any `node:` import is left in the result.

**The edits to the MIT files.** The library was made for a page. Its pictures are `ImageData` objects, and it opens a file with a canvas. Node has neither. A picture here is a plain object: `{ width, height, data: Uint8ClampedArray }`. The library reads only these three fields, so nothing else has to change.

| File | Edit |
| --- | --- |
| `pixel.js` | `processImage` takes `image` in place of `file`, and does not call `fileToImageData`. `new ImageData(...)` at line 215 becomes a plain object. The import of `core-client.js` names `../core.ts`. The branches for `autoColorCount` and for the core's `detectAuto` go. Step 7, the PNG, goes. **Step 5 (lines 397 to 455) keeps one way to make a picture smaller, `dominant`,** which is the default and the only one that the package uses. The branches for `qvote`, `median`, `mode`, `mean`, `nearest`, `content-adaptive` and for an unknown name go, with their calls into the core and with `quantizeAfter`, which is then never true. `downscaleBounds` and `downscaleGrid` get `CORE_DS.dominant` with no fallback to `median`. `CORE_DS` keeps that one entry. |
| `utils.js` | `fileToImageData` (lines 60 to 85) goes, with `createImageBitmap`, `OffscreenCanvas` and `document.createElement`. `encodePng` (lines 92 to 106) goes, with its canvas. `detectOptimalColorCount` goes, and so does `downscaleBlock` (lines 360 to 426), because only the removed branches called it. `morphologicalCleanup` calls `morphologicalCleanupCvFree`. Two `new ImageData(...)` at lines 133 and 179 become plain objects. The import names `../core.ts`. |
| `cvfree.js` | Two `new ImageData(...)` at lines 109 and 179 become plain objects |
| `edge-detect.js` | None |

The four files move from `vendor/unfake/lib` to `src/pixels/unfake`, so `tsc` copies them into the build with `allowJs: true` in `packages/art/tsconfig.build.json`. The root `tsconfig.json` gets the same line, because without it `pnpm typecheck` refuses the import of `pixel.js` (`TS7016`, measured). *Measured* in a small project with TypeScript 7.0.2: the import of `../core.ts` in a `.js` file becomes `../core.js` in the output, and Node runs both. Their `LICENSE` and `SOURCE.md` move with them. `SOURCE.md` lists every edit, the digest of each file as copied and as changed, and the source and licence of each ported function. In `packages/art/package.json`, `exports` gets `./pixels`. In `files`, `src/pixels/unfake/LICENSE` and `src/pixels/unfake/SOURCE.md` take the place of `vendor`, so the MIT notice and the origin still ship in the package on npm (measured with `pnpm pack`).

**Reading a PNG.** The package can write a PNG today and cannot read one, because the browser did it. `src/lib/png.ts` gains `decodePng(bytes): Picture`, beside `encodePng`. It uses `inflateSync` from `node:zlib`, checks each chunk, undoes the five row filters, and reads 8-bit grey, RGB, RGBA and palette pictures. It refuses interlaced and 16-bit pictures, and more than 10 million pixels, with one plain sentence each. That is about 80 lines and no new dependency.

```ts
export type Picture = { readonly width: number; readonly height: number; readonly rgba: Uint8Array }
export type PixelArtRequest = {
  /** The most colours in the result, not counting clear. */
  readonly maxColours: number
  /** `#rrggbb` for each colour. Every pixel becomes its nearest one. */
  readonly palette?: readonly string[]
  /**
   * The size of one drawn pixel, when it is known. `cleanPixelArt` finds it by itself when it is absent.
   * For `checkPixelArt` it is the size that the raw picture had, and 1 says that the file is right as it is.
   */
  readonly cell?: number
}
export type PixelArtReport = {
  readonly cell: { readonly width: number; readonly height: number }
  readonly width: number
  readonly height: number
  readonly uniqueColours: number
  readonly palette: readonly string[]
  readonly partlyClearPixels: number
}
/** Not a `ContentProblem`: `art` knows nothing of files and paths in a project. The caller adds them. */
export type PixelArtProblem = {
  readonly rule: 'colours' | 'palette' | 'alpha' | 'cell'
  readonly message: string
  readonly fix: string
}
/** What `<name>.art.json` says about a picture that went through the pipeline. The other fields of today stay. */
export type PixelArtMark = PixelArtRequest & { readonly cell: number }
export declare function cleanPixelArt(
  picture: Picture,
  request: PixelArtRequest,
): Promise<{ readonly picture: Picture; readonly report: PixelArtReport }>
/** Empty when the picture is real pixel art. Used by every door into a project. */
export declare function checkPixelArt(picture: Picture, request: PixelArtRequest): readonly PixelArtProblem[]
```

The two functions are in the entry `@automataframework/art/pixels`. With no browser and no worker left they run in plain Node and in a page, and nothing in the package needs `playwright-core` any more. Taking it out of `package.json` is a change of dependencies, so it needed the owner's yes, which the end of this section records. The colour sums use tables and plain arithmetic and no `Math` function that engines round in different ways, so the same input gives the same bytes on every machine.

**The four rules that `checkPixelArt` enforces:**

1. `uniqueColours` is at most `maxColours`.
2. With a palette, every colour is one of its colours.
3. Alpha is 0 or 255 and nothing between.
4. One drawn pixel is one pixel of the file. The picture is not an enlarged copy.

**Rule 4 fails only on evidence.** A plain tile is one colour, so it looks like an enlarged picture of every size. An artist may also draw in blocks of two pixels on purpose. Neither may be refused. So the rule fails in two cases and in no other:

| What is known | It fails when |
| --- | --- |
| `cell` is 2 or more, from the mark or from the caller | Every block of that size holds one colour, and the picture has at least two colours. It is still the raw size. |
| `cell` is absent | The finder reports a whole-number size of 3 or more, every block of that size holds one colour, and at least 64 colour changes lie on the borders of the blocks and none lies inside a block |
| `cell` is 1 | Never |

**`cell: 1` is the way out for a clean picture that only looks enlarged.** Take a finished tile of 16 by 16 pixels, the left half brown and the right half green, whose raw picture had 8 pixels for each drawn one. Every block of 8 by 8 holds one colour and the tile has two, so the first row refuses it, although it is right. The way out is `cell: 1` for the finished file. It means "this file is right as it is", and rule 4 is not asked. The other three rules still hold. `make-art` writes it into the mark by itself in one case: rule 4 alone refuses a picture that it has just made smaller by the cell it found. Then it knows that the file is right. Everywhere else the author writes it, in the mark or in the asset's settings. The `fix` of a rule-4 problem names it. The raw picture is still cleaned with its own cell of 8.

**It stands at every door, in the unit that has what the door needs.**

| Door | Which pictures | Unit |
| --- | --- | --- |
| `make-art` | All that it makes. It cleans, checks and writes the mark. | A-01c |
| `asset prepare` | Those with a mark. It prints the command that cleans a refused one. | A-01c |
| `automata check`, on every build | Those with a mark, so a file that was changed by hand later is found | A-01c |
| The same three | Problems become `ContentProblem`s with file and path | A-14 |
| A `palette` id in place of colours | The caller reads the kind `palette` and passes its colours. `art` never sees an id. | A-17 |
| `automata check` and `asset prepare` | Those with `pixelArt` in their `assetSettings`. Also those with **no mark and no settings** on a surface that draws pixels, and pictures inside a `.glb` (section 12.2). | A-32 |

So after A-01c a marked file cannot be wrong. A file that somebody dropped in with no mark is found only after A-32. A tool that imports a picture through a `SyncPort` calls the same function. The skills `make-pixel-art`, `prepare-a-texture` and `brief-an-asset` name it as the required step.

**Tests.** `clean.spec.ts` runs in Chromium today. It becomes a plain test, `clean.test.ts`, with the same picture and the same numbers: blown up 8 times with noise, it comes back equal, cell for cell. A picture at 10.24 pixels per cell does too. A raw model picture with 2,000 colours is refused at each door and passes after cleaning. For rule 4 these pass: a tile of one colour, a tile with one line, a picture drawn in blocks of two pixels, and the clean half-and-half tile of 16 by 16 with `cell: 1`. These fail: the test picture enlarged 8 times with `cell: 8`, the same with no `cell`, and the half-and-half tile with `cell: 8`, whose message names `cell: 1`. The bundle of the entry for a browser holds no `node:` import. The same input gives the same bytes on macOS and Linux.

**The tests and checks that know the old state change in the same unit.** `clean.spec.ts` is the only browser test of `art`, and no package depends on `art` today. This unit changes both. Each one below fails without its edit and passes with it (measured in a copy). Two are different. The browser test `newcomer.spec.ts` was read and not run. The source hooks matter only before a build.

- `tests/scripts/select-browser-tests.test.ts` expects `art` to have one. Five of its tests fail without a change. `art` leaves the list of packages with browser tests (line 103). The cases that use `art` only as an example of a small run (lines 260 to 267, 396 to 439 and 756) use `examples-3d` and its `hall.json` in its place. `tools` and `build-3d` now depend on `art`. So the reach table (line 372) names them and the five packages that use them, and the case at line 229 expects the browser tests of those packages.
- `tests/feature-map.test.ts` fails when a row of the feature map names a test that is gone. The row "A blown-up picture shrinks back to its real pixels" in `docs/superpowers/features.md` (line 806 at `12d1fe03`, line 851 at `65cf8ee4`) gets the new file and the new title.
- `tests/scripts/publish-preview.test.ts:147-158` lists the packages that are on npm. `tools` now needs `art`. With no `art` in the list, the plan leaves out `tools` and `create-automata`. So `@automataframework/art` joins the list.
- `packages/build-3d/tests/architecture.test.ts` lists the dependencies of `build-3d` (lines 68 to 72) and the imports that it may have (line 91). `@automataframework/art` joins the dependencies. The import rule allows its entry `@automataframework/art/pixels` and nothing else of it. In `packages/art/tests/architecture.test.ts:5` the folder `pixels` joins the layers.
- `packages/tools/tests/journeys/newcomer.spec.ts` packs the packages and installs them outside the repository. `art` joins the packed names (line 18), the expected tarballs (line 225) and the `overrides` of the game (lines 244 to 247). Otherwise npm fetches the published `art`, which has no entry `pixels`.
- Some tests run `build-3d` from its source in plain Node. `scripts/source-3d.ts` and the hook in `packages/build-3d/tests/jpeg.test.ts:46-50` tell Node where the source of a package is. Both get `@automataframework/art/pixels`, and `tsconfig.json` gets a path for it. This is for a bare `bun test` and for a script in plain Node before the first build. There, tests in nine files fail without it. `pnpm test` builds first since `6ad95afe`.
- `scripts/check-line-budgets.ts` holds each part of a package to a number of lines, and `tests/scripts/check-line-budgets.test.ts:107-109` checks the real repository. `tools/check` has 1,732 of 1,732 lines and `build-3d/asset-door` has 200 of 200, so one more line in either is too many. The new code goes into a folder of its own in each package, with its own row. The two full rows grow by the lines of the call. In `tools` the call stands in `features/check/` and not in `features/commands/check.ts`, because `tools/commands` is full too (904 of 904). In the test, the list and the total of 3,000 for `tools` (lines 449 to 457) follow, and the 201 for `build-3d/asset-door` (lines 683 and 684) becomes the new budget plus one. Each new folder joins the layers in its package's `architecture.test.ts`. A-02 replaces this script.
- `scripts/check-line-budgets.ts:14` allows `art` 700 lines for all of `packages/art/src`, which has 493 today. The four MIT files bring 1,381 more before their edits, so 1,874 in all. The row `art: 700` goes, and `counts()` gets two rows in its place, by the split rule at line 81. `art/pixels` counts `packages/art/src/pixels`, and its number fits the four MIT files, `core.ts` and the entry as they are at the end of the unit. `art/rest` counts the lines of `packages/art/src` less those of `art/pixels`, and stays at 700. Both rows stand in `counts()` itself, because `partRows()` looks only into `src/features`. They last until A-02 replaces the script.
- `pnpm lint` leaves out copied code only in `packages/*/vendor`. In `src/pixels/unfake` the four files fail both `oxlint` and `bun fmt --check`. They stay close to their source, so they are not cleaned. `packages/art/src/pixels/unfake/**` joins `ignorePatterns` in `.oxlintrc.json:9`, and `packages/art/src/pixels/unfake/` joins `.prettierignore`. `core.ts` and the entry are checked like all other code.
- `pnpm knip` reads only `.ts` and `.svelte` files in `packages/*`. So it does not see that `pixel.js` and `utils.js` import `core.ts`, and it reports the three exports of `core.ts` as unused. With `.js` files in its list it would report 12 unused exports in the MIT files. So `knip.json` gets a workspace block `packages/art` that stays, like those of `packages/physics` and `packages/rooms`. A block of its own replaces `packages/*` for this package, so it names everything. Its `entry` is `src/index.ts`, `src/bin.ts`, the file of the entry `./pixels` (such as `src/pixels/index.ts`) and `tests/**/*.test.ts`. Its `project` is `src/**/*.ts` and `tests/**/*.ts`. `ignoreIssues` gets `"packages/art/src/pixels/core.ts": ["exports"]`, beside the line that `packages/shell` has at `knip.json:70`.

**Three edits needed the owner's explicit yes, and they have it.** `AGENTS.md:38` asks for one before a dependency or a workflow changes, and the approval of the quantizer does not cover them. The owner gave it beforehand on 2026-12-22, with the approval of M0.4c: point A3 in `docs/owner-rules.md:252`, at `65cf8ee4`, names the commit of A-01c that takes `playwright-core` out of `art` and changes the version check in `setup-browsers/action.yml` lines 23 to 26 and its test. So this `[!]` is closed, and section 10.6 lists it among the closed questions. The three edits are:

1. `playwright-core` leaves the dependencies in `packages/art/package.json`.
2. `.github/actions/setup-browsers/action.yml:23-26` loops over `tools art` and stops when `art` does not name the same `playwright-core` version. The loop drops `art`, and its message says "two" in place of "three".
3. `tests/ci-caches.test.ts:216-220` asks for that loop (lines 250 to 254 at `65cf8ee4`). It changes with it, and its name says "two" in place of "three".

The three still go in one commit of their own in A-01c, so that the change of a dependency and of the runner setup can be read and taken back alone. **The unit is green before that commit and after it.** Before it `art` goes on naming `playwright-core` in `package.json`, the block `packages/art` in `knip.json` has `"ignoreDependencies": ["playwright-core"]` for that time so `pnpm knip` stays green, the loop finds it, and every check stays green. The commit then removes `playwright-core` from `packages/art/package.json` and changes `setup-browsers/action.yml:23-26` and `tests/ci-caches.test.ts:216-220`. In `knip.json` it takes out only that `ignoreDependencies`. The rest of the block and the line for `core.ts` in `ignoreIssues` stay.

A new quantizer picks slightly different colours. A-01c puts the old and new results of the stored examples side by side in its pull request, at full size. An independent visual review compares them. The change of the quantizer was approved on 2026-12-22, and the owner sees the pictures at Gate A.

The package's texts still name a palette it used at first. The 256-colour list stays as one ordinary list that a brief may name, and becomes a `palette` file in A-17. The description in `package.json` becomes "Build time only: makes generated pictures into clean pixel art."

---

## 10. Pull request units, acceptance and risks

### 10.1 Rules for every unit

0. **The checklist in section 1.5 is answered by the author and by an independent reviewer. One "no" blocks the merge.** It ranks equal with a failing test.
1. **Every pull request compiles and is green by itself.** A unit that changes an API moves every caller in the same pull request and deletes the old form. No unit relies on a later one. Where two units share a change, the *Needs* column says which comes first.
2. Each unit ends with the full fast check, the browser tests it affects run locally, and the characterization corpus.
3. **Pictures and times are recorded in one fixed setup.** Another browser or another graphics driver gives another picture, so the corpus names its own.
   - *Pictures.* Frame hashes come from the Chromium of the pinned `@playwright/test`, with the start options in `tests/lib/chromium-3d.ts`. The reference is Linux on `ubuntu-24.04`, where both WebGL2 and WebGPU run on SwiftShader through Vulkan. On a Mac only WebGL2 runs on SwiftShader, and WebGPU uses the graphics chip. So a list made on a Mac is good for that Mac alone: the author runs the base commit and the unit on it and compares the two. A new Chromium comes in a pull request of its own that records the hashes again and changes nothing else. A new version of `three` comes the same way, and its pictures go through rule P3.
   - *Times.* One script measures a tick and a frame of each example, as the middle of five runs. Two machines are never compared, because they may differ by more than the limit. Before the merge the author runs the script for the base commit and for the unit, in turn, on one machine, and puts both in the description. A unit may not make either time more than 10% slower. At each gate the same is done for the commit of A-01 and the newest one. On `main` the script also runs as a browser test in the selector's `alone` list and writes its numbers into the report, so a slow drift can be seen. That needs no change in `ci.yml`, and one CI run alone never blocks.
4. **Browser tests run only on `main` today.** The shader compile check of A-01a runs on every pull request. It proves that shaders compile and says nothing about the picture. A unit that touches rendering or the shell therefore runs the affected shards locally before merge and puts the result in its description. **The six 3D browser packages run on no CI machine until a GPU runner exists** (owner rule of 2026-12-23): `examples-3d`, `3d`, `sample-3d`, `worlds`, `physics` and `characters-3d`. A unit that touches 3D rendering runs `pnpm test:browser:3d` locally, and so does each gate. The browser tests of `2d` and of the shell do run on `main`. That is one reason why the 2D stage is the first to move onto `three` (A-22).
5. A visual unit has a playable preview. A unit that is meant to change nothing visible shows the frame comparison instead. A unit under rule P3 shows the three pictures of that rule for each frame that changed.
6. Each unit updates `docs/superpowers/features.md`, `docs/queue.md`, the change log once it exists, and the skills it makes wrong.
7. Units run in the order of the rows, one at a time. The numbers are names, not an order. *Needs* lists what a unit uses directly. A row never needs a later row. A script checked the table for that.
8. **Every unit can be taken back.** It is one merge commit, and reverting it leaves `main` green as long as no unit that needs it has merged. The *Undo* column says what else is needed, above all for file formats. "Revert" means nothing else is. A-24d has the most units after it. So its pictures are signed before the next unit of phase 3 merges (rule P3, part 4), and the packet of Gate A names the way back for both moves.
9. Sizes are relative: S, M, L. They describe the amount of change and are not time estimates. Nothing larger than L is allowed. A unit that grows past it is split before review.
10. **The work runs without waiting for the owner until Gate A.** Gate 1 and Gate 2 are checks by machine and by an independent reviewer. A new picture gets an independent visual review before its merge, and the owner sees all of them together at Gate A. A picture that rule P3 records again is put to the owner as soon as its review has passed, and it is signed at Gate A at the latest. Phase 3 waits for the owner at three named points, and phase 2 goes on at each: the dependency and the `K16` question in A-21, and the 3D record of A-24d, which A-24e and A-24b wait for (section 10.6). Apart from those, the work pauses at once and asks the owner in these cases only:
    - A state hash changes that the unit's row does not name.
    - A frame hash or an approved golden picture changes in a unit whose row names neither rule P3 nor that change, or in a unit of rule P3 beyond what its reviewer accepted.
    - A bake digest changes.
    - A time is more than 10% worse and one repair did not mend it.
    - Rule P1 would be broken (section 1.3), or the unit needs a dependency or a workflow change that is not in its row.

    **A dependency that is in a row is still asked for (A16).** The unit asks before the commit that changes a `package.json` or the lockfile, and goes on with everything else meanwhile. Section 8.6 says what the unit does if the answer is no.

    **`[!]` marks what only the owner can close.** A row that carries it is not itself the yes. Section 10.6 lists them all. Where one comes before Gate A, the row says how the rest of the unit goes on without it.

A **ratchet** controls the change from ambient to explicit state. `tests/no-ambient-state.test.ts` holds the number of allowed ambient reads. Each unit in phase 1 lowers it. It can never rise and is zero after A-11. During A-05c to A-10a the old context exists only as a private detail inside `core`. No public alias is published for it.

### 10.2 The units

**Phase 0: lock behaviour, move files, lay the ground**

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-01** Characterization lock | RF-11 | Record state hashes for every example, both starters and the shell test game. Record frame hashes for each look and tier, the passes that really run and their order, composed shader text, the digest of every bake with all its stamps masked and listed apart (section 1.3), the names of the browser journeys, the public API list, and tick and frame times, all in the setup of rule 3. The script for times joins the `alone` list in `scripts/select-browser-tests.ts`. Run the plain-data check of rule S21 on every game and list what it finds. Pin `find-an-example` to the last release (section 9.4). Bring the roadmap rows up to date (appendix, facts 11 and 13). | M | The corpus passes three runs in a row on unchanged `main`. A one-line change to a constant makes it fail. A change in one light value moves a bake digest, and a change in one stamp does not. | Revert |
| **A-01a** Shader compile check on pull requests | A-01 | *Workflow change, approved by the owner (A10.2).* A `shaders` job in `ci.yml` that `gate` needs, with `runs-on: ubuntu-24.04`. It installs Chromium only, from the cache that the browser jobs use, and compiles every program on WebGPU and WebGL2. It draws nothing. From A-21 the same job builds the TSL modules, and `ci.yml` does not change for that (section 5.5). `tests/gate.test.ts:57-114` and `tests/ci-caches.test.ts:53-58` list the jobs and caches and change with it. In `playwright.config.ts:17` the path in `AUTOMATA_CHROMIUM` is given to every browser, also to WebKit. It now goes to the Chromium projects only. | S | A broken WGSL file and a broken GLSL file each fail a pull request and name the file and line. The job ends in under two minutes on the CI machine. | Revert |
| **A-01b** Renderer spike | A-01 | Section 3.11. Runs on a branch. Only its report is merged. *Done: its answer was no for `@pixi/3d`. The spike of `three` followed it, and A14 is the result.* | S | Each of the seven questions has a yes or a no, with pictures and numbers. The two tables then name one row each. The owner runs questions 6 and 7 on a phone when one is at hand. Until then they have a provisional answer from desktop Chromium, labelled `Real-device performance not measured`, and the phone is signed off at `[!]` Gate A. | Nothing to undo |
| **A-01c** `art` becomes MIT, generated pixel art is always quantized | A-01 | Section 9.6. The quantizer was approved on 2026-12-22. Remove the compiled core: `unfake_wasm.js`, `unfake_wasm_bg.wasm`, the worker and `core-client.js`. Add `src/pixels/core.ts` with the same three exports, no browser object and no Node import, the listed edits to `pixel.js`, `utils.js` and `cvfree.js` with their dead core calls removed, a PNG decoder beside `encodePng` in the Node-only `src/lib/png.ts`, `cleanPixelArt` and `checkPixelArt`. Colours are plain hex texts, the problems have their own small type, and the mark is a sidecar file, so nothing here waits for a later unit. Use the check for marked files in `make-art`, `asset prepare` and `automata check`. **Approved beforehand by the owner on 2026-12-22 (`docs/owner-rules.md:252` at `65cf8ee4`, M0.4c, point A3), and still a commit of its own:** drop `playwright-core` from `packages/art/package.json` (and only the temporary `ignoreDependencies` from the block `packages/art` in `knip.json`), and `art` from the loop in `.github/actions/setup-browsers/action.yml:23-26` and in `tests/ci-caches.test.ts:216-220`. Before that commit the unit keeps that `ignoreDependencies`, so `pnpm knip` is green at both commits. Change every text that names the exception, and add `tests/licences.test.ts`. `clean.spec.ts` becomes `clean.test.ts`. In `tests/scripts/select-browser-tests.test.ts`, `art` leaves the list of packages with browser tests, its cases move to `examples-3d`, and the reach table names the packages that now use `art`. The row "A blown-up picture shrinks back to its real pixels" in `docs/superpowers/features.md` (line 806 at `12d1fe03`, line 851 at `65cf8ee4`) names the new test. `tools` and `build-3d` now depend on `art`, so these change too, as section 9.6 says: the list in `tests/scripts/publish-preview.test.ts:147-158`, the dependencies and the import rule in `packages/build-3d/tests/architecture.test.ts:68-72` and `:91`, the layers in `packages/art/tests/architecture.test.ts:5`, the packed names, tarballs and `overrides` in `packages/tools/tests/journeys/newcomer.spec.ts:18`, `:225` and `:244-247`, the source hooks in `scripts/source-3d.ts` and `packages/build-3d/tests/jpeg.test.ts:46-50`, the path in `tsconfig.json`, and the rows in `scripts/check-line-budgets.ts` with its test. There `art: 700` (line 14) becomes the two rows `art/pixels` and `art/rest`. `packages/art/src/pixels/unfake` joins the ignore lists in `.oxlintrc.json:9` and `.prettierignore`. `knip.json` gets a lasting block `packages/art`, and `packages/art/src/pixels/core.ts` with `exports` in `ignoreIssues`. The `LICENSE` and `SOURCE.md` of `unfake.js` move there too, and in `packages/art/package.json` they take the place of `vendor` in `files`, beside `./pixels` in `exports`. `allowJs: true` goes into `packages/art/tsconfig.build.json` and the root `tsconfig.json`. | L | The tests of section 9.6 pass in plain Node, and `clean.test.ts` is one of them. The whole test suite, `pnpm lint`, `pnpm knip`, `pnpm typecheck` and `scripts/check-line-budgets.ts` pass in this unit, before that commit and after it, with no browser test left in `art` and with `art` as a dependency of `tools` and `build-3d`. The newcomer journey installs `art` from its new tarball, which holds the licence and the origin of `unfake.js`. A plain tile, a picture drawn in blocks of two pixels and a clean half-and-half tile with `cell: 1` pass rule 4, and an enlarged picture fails it. A browser bundle of `@automataframework/art/pixels` holds no `node:` import. The licence test fails on a planted GPL file. An independent visual review compares the old and new results. | Revert. No file format changes. |
| **A-02** Review bar, move tool, first move | A-01 | The checklist of section 1.5 in `REVIEW.md`, and the `duplicate-code` test with its first allow-list. `move-modules`, `verify-move`, `modules.json`, new budget script, `module-graph` test. Move `characters-3d`, `physics` and `worlds`. | L | Move proof passes. No file cycle in the three packages. | Revert the move commit alone |
| **A-03** Move `core`, `extensions`, `2d`, `art` | A-02, A-01c | First commit: cut the `core` cycle. Then move only. | L | Move proof passes. Corpus equal. | Revert the move commit alone |
| **A-04** Move `3d`, `build-3d` | A-03 | First commits: cut the `build-3d` and `modern-3d` cycles, and move the `sectors3D` schema to `3d/scene`. Then move only. | L | Same. The package graph has no cycle. | Revert the move commit alone |
| **A-05** Move `shell`, `tools` | A-04 | First commits: cut the `shell` cycle and the two in `tools`. Then move only, with the 39 `@source` lines. Delete `parts.ts`. | L | Same, plus all shell browser specs, and an equal list of generated class names | Revert the move commit alone |
| **A-05a** One home for each repeated helper | A-05 | The A-05a rows of the table in section 1.5 | M | Corpus equal. Those rows leave the allow-list. No helper is added that has one caller. | Revert |
| **A-05b** Smallest content kinds | A-05a | `kind()` without annotations, `ContentSet`, `swapContent` and loading by kind. Today's kinds are registered through it. The old `content(id)` reads from it. | M | Every file loads as before, with equal values and equal error texts. Each entry of `examples-3d` and `sample-3d` starts. | Revert |
| **A-05c** Engine core behind the old calls | A-05b | `createEngine`, `EnginePlan`, `Simulation`, `Renderer`, the four schedules and `group`. The old `step`, `newState` and `context()` run on them inside `core`. No game file changes. | L | Every hash equal. Tick time within the limit. No public name is removed. | Revert |

**Phase 1: runtime**

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-06** Games use `defineGame`, by tool only | A-05b, A-05c | Steps 2 to 5 of the migration tool (section 2.13) on all 17 projects: `packages/sample-3d`, the 13 folders in `packages/examples-3d`, the two templates `template` and `template-3d`, and the shell's test game. Each gets `defineGame` with `start`, `systems`, `traits`, `kinds` and `versions`. Each call to `content(id)` becomes `simulation.content(kind, id)`. `registerPart` becomes shared objects. By hand: the `store.listen` in `navigate.ts:389` goes, `changes.ts` compares the state per tick, and `play`, `record` and `replay` in `tools/.../commands/` use `engineFor`. No draw, input or effect call changes yet. No game is made nicer in this unit. | L | **Every hash equal, with no exception.** Every recorded play replays. The reviewer runs the tool again and gets the same files. | Revert |
| **A-07** Explicit input and effects | A-06 | Step 1 of the tool for the families in 2.12 that take the simulation. The shell takes effects from their queues. A load clears held input (row `8-n`, section 2.11). The same row names a check in `drop-downs.spec.ts:148` that cannot fail, because `.or(':focus')` accepts any focus. It now names the one row it means. | L | Rollback never repeats an effect. A key held through a load gives no press on the first tick. The mended check fails when the focus is lost. The ratchet falls. | Revert |
| **A-08** `module2D` | A-07 | Step 1 of the tool for the 2D draw calls. `Stage` with quality names. PixiJS loads only in `openRenderer`, until A-22 puts the shared `three` renderer in its place. Delete `openStage2D`, `run` and the `shell -> 2d` edge. `ModuleOptions2D` has `pixelArt` and `canvas` only (section 3.3). | L | The first and third points of section 3.10. `automata play` on a 2D game loads no graphics code. | Revert. A saved quality of 1, 2 or 3 still reads. |
| **A-08a** Change log, consumers and outside package | A-08 | `CHANGELOG.md` with its test, the two projects in `tests/consumers/`, and the first form of the package in section 7.4 with one module and one shared thing. `scripts/publish-preview.ts:75-77` reads only `template/package.json`, so nobody checks the versions in the 3D starter. `templateMismatches` now reads `template-3d/package.json` too. The order and the plan of a publish still follow the 2D starter alone. The 3D starter needs seven packages that are not on npm yet, and `plan` leaves out a package whose dependency is left out, so `create-automata` would drop out of every preview. M5.0 adds them. | M | Both consumers and the outside package compile from packed tarballs on every pull request. A wrong version in either template stops a preview. A dry run on `main` still lists `create-automata`. | Revert |
| **A-09** Merge `vintage-3d` and `modern-3d` | A-08a | Move only, into `/vintage` and `/modern`. Update CI maps, templates, docs and the tests of section 8.5 that name the two packages. | M | Move proof passes. The one-look bundle test passes. | Revert |
| **A-10** `module3D` | A-09 | Step 1 of the tool for the 3D draw calls. `vintageLook3D()`, `modernLook3D()` and the small `plainLook3D()`. Each wraps today's frame function in a private `LookAdapter3D`. `ModuleOptions3D` has its first four fields, and `LookDefinition3D` is opaque (section 5.2). `beforeDraw3D` and moving `contactPools` for the examples that need them. `read` in the options of `startGame`, which `sample-3d` uses for `?surface=mesh`. Delete `openStage3D`, `framePipeline3D`, `pipelineSwitch3D`, `run3D`, `bothLooks` and `studioShell`. `FramePipeline3D` stops being public. | L | All frame hashes equal. `examples-3d/seams` and `sample-3d` run, and `figure.spec.ts` passes with `?surface=mesh`. The Node import test passes for 3D. | Revert |
| **A-10a** Smooth motion | A-10 | Section 2.4, row `8-i`, once for 2D and 3D. The loop hands on `owed / stepMs`, and holds it still whenever no tick runs. Draw calls take a thing. The joints of a figure are kept by its entity, or by the figure and its owner. | M | The loop's share is right for 60, 90, 120 and 144 Hz. In a pause, a menu, a freeze and an online wait two frames in a row are equal. A sprite, a mesh and two figures of one kind at a steady speed are drawn at the blended place. A load and a portal do not slide. State hashes are equal at every screen speed. Pictures at `tickProgress` 1 are equal to the corpus. | Revert |
| **A-11** Delete ambient state | A-10a | Remove `context.ts`, module registries and the migration tool. Traits, relations, kinds and versions belong to the plan. | M | Ratchet is zero. Two games with a trait of the same name run on one page. | Revert |
| **A-12** Events, observers, traits | A-08a, A-11 | Sections 2.6 and 2.7, with `relation` and the check for an unregistered trait. `findSubject` with the line `player`, `subjectName` and the finder of `3d`. The finder of `2d` comes with `scene2D` in A-13a. Rule triggers map to events. A missing trait fails at once. A load suspends required traits. The outside package gets its event. | M | Order, depth, restore and rollback tests. `findSubject` finds the player as an object in a shared thing and as an entity, for one player and for two, and gives the same key after a load. A trait or a relation that no module lists throws in the tick it is first used, also when most registered ones are unused. `registered-traits` passes for every sample. | Revert |
| **A-13** Scenes, tweens, timelines, `shutdown` and `destroy` | A-12 | Sections 2.8 to 2.10, with `Symbol.dispose` and the list of open worlds | M | Hash of a game without them is unchanged. 40 restarts leak no Koota world and no GPU memory. | Revert |
| **A-13a** Starters that read well | A-13 | Both starters as written in section 2.5, with the smallest `scene2D` and its finder for names. Things stand where the scene file says. `.automata/` is in the `gitignore` of both. No example changes. | M | A reviewer who has not seen them says what each line does. Moving the coin in the file moves it in the running game. The two starters get new state hashes and pictures in the corpus. An independent visual review compares them with the old ones, and the owner sees them at Gate A. No golden picture and no other hash changes. | Revert |

**Gate 1, after phase 1.** It is a check of the engineering and not a stop for the owner. It needs A-01a, A-01b and A-13a and passes when all of this is true:

1. The fast check and the whole browser suite are green on `main`.
2. The corpus is equal, except for the two starters.
3. The ratchet is zero, and tick and frame times are within the limit.
4. An independent reviewer, who wrote none of the units, reads both `main.ts` files and the public API list and answers the checklist of section 1.5 for the whole phase.

A-01a and A-01b are named because no unit of phase 1 needs them. With them the gate stands on every unit of phases 0 and 1. Its report is one page in the repository. If a point fails, it is mended before phase 2 starts. If the work stops here for another reason, the repository has one finished runtime and no half-done change.

**Phase 2: content**

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-14** `field`, structural schemas, formats | Gate 1, A-01c | Metadata under `x-automata`. Open the six closed kinds and the three that change a value while reading. A newer format is refused and an older one is read forward (row `9-data`). `cameras3D` goes to format 2, with `speed` in degrees. Problems of the pixel-art check become `ContentProblem`s. The key `actions` in `field`, with `FieldAction` and its coverage rule (S26). | L | Values equal, bit for bit. Error messages keep their approved text. The Zod round-trip test passes, also for a button. Every bake digest equal. New stamps are listed. | Revert. Files on disk are untouched. |
| **A-14a** Annotations and ids | A-14 | `field` on every leaf. Ids for every record in a list, and in the same upgrade the line `uid` in every content file, with `ResourceUID`, `firstUid` and `newUid` (section 4.2). `sequence` format 2, ids in `rules`, the kind `manifest` with format 2 (`kinds` as a map, `extensionTargets`, `uid` in each row, and `overrides` and `direction` as fields with their schema), and the kind `messages`. | L | The annotation coverage test passes with no exception. Two machines that upgrade one project write equal bytes, with equal uids, and a second run changes nothing. No state hash and no bake digest changes. New stamps are listed. | Revert, with the commit that changed the files |
| **A-14b** Canonical files | A-14a | `writeContent`, and one commit that formats every content file | M | Reading and writing any file twice gives equal bytes. Every bake digest equal. New stamps are listed. | Revert both commits |
| **A-14c** Tags, and words for every language | A-14b | Section 4.3: `applyOverrides`, the check of the tags in `overrides` against the eight built-in ones, and what `startGame` does with `touch` and `debug`. The kind `messageNotes` with `context` and `plurals` and its key in the table of section 4.2, `pluralCategories`, and `dir` on the root of the page from `direction`. `wordsFiles` in `packages/tools/src/features/check/words.ts` and `areasOf` in `packages/shell/src/features/words/plugin.ts` leave out a file with the name `notes.json`. | M | One recorded play of each starter gives one hash under every tag. A tag that is none of the eight and a key that may not be replaced are problems with a fix. A `notes.json` beside `en.json`, and one alone in a folder, is reported neither as an unlisted language nor as an area, and the compiled words are equal with it and without it. A snapshot holds the list of `pluralCategories` for the six languages of the shell and for Arabic, French and Russian, so another version of Node or of ICU cannot change it unseen. Choosing a language with `rtl` sets `dir`, and choosing another takes it away. No content file of the repository changes, because every new field is absent. | Revert |
| **A-15** `AtomicOp`, transactions, groups, rebase, diff | A-14b | Section 4.4: `canonicalize`, `Applied.ops`, `rebase` over the files after the remote work, held batches in `.automata/held/`, and `automata edit`. Section 4.9: edits while paused and at tick 0, and what Stop does. | L | The nine laws hold on generated files for every kind. A paused edit leaves the tick, the saved state and the hash as they were. | Revert |
| **A-16** References and safe rename | A-15 | Section 4.11. One check of references for the command and the game (row `9-data`). `checkProject` over `ContentFiles`, with no Node import. `uidIndex` and `repairOps`, with every row of the table of repairs that a `uid` proves. The two rows for assets come in A-18, with the digests. | L | Renaming one id of each kind leaves `automata check` clean. A broken reference has one text in both places. `checkProject` runs in a page. Each row of the table of repairs that needs no digest has a test: the problem is reported, `automata check --write` mends it in one transaction that can be undone, the project then passes `automata check` with no problem left, and a second run writes nothing. Two files with one `uid` and a row each are mended to equal bytes on two machines. | Revert |
| **A-17** Character kinds | A-14c, A-16, A-01c | `outfit3D`, `hair3D`, `palette`, `pose3D`, `clip3D`. The pixel-art check takes the colours of a `palette`. The three checks for `messages`. | L | Each kind has a fixture, an upgrade test and an editor-schema snapshot. A text with `plurals` that lacks a category in one language is a problem that names the language and the category. One more valid category is accepted, and a key that is no category is a problem. Every bake digest equal. New stamps are listed. | Revert. Old inline forms still load. |
| **A-17a** Props, sounds, blueprints | A-17 | `prop3D`, `sound`, `blueprint3D` | L | 21 kits convert, and every bake digest is equal. New stamps are listed. | Revert, with its converted files |
| **A-17b** Prefabs and links | A-17a | `prefab3D`, overrides for each field, and links between environments as data with their check (section 12.3). Nothing loads while a game runs yet. | L | A scene built in code and in JSON has equal bytes and hashes. "Revert to prefab" works on one field. A link to a missing environment is an error in the file. | Revert |
| **A-17c** Base figure templates | A-17 | Section 12.8. `automata validate-template` checks the file, the skeleton, the joints and the binding of one test outfit. `boneMap` on the template, with `HumanBone3D` and its check (section 12.4). The starter's `figure.js`, `gitignore` and `automata.json` follow. | M | Every bake digest equal, bit for bit. The third template wears the existing clothes. A map with a missing part, an unknown joint or a joint that is named twice fails with the name of the part. A search for the two names finds nothing outside `base-3d`, content files and fixtures. | Revert |
| **A-17d** Layer numbers and the leak report | A-17c | The part of section 12.9 that changes no bake: `layer` in `outfit3D`, filled in from today's order, and `findLayerLeaks3D(mesh, splats?, options?)` on the processor alone, as a report. `validate-template` calls it. | M | Every bake digest equal, bit for bit. New stamps are listed. The report lists the leaks of today's outfits and the time for each figure. They become the measured start for M4. | Revert |
| **A-18** `AssetServer`, loaders, digests | A-16, A-17, A-17b | Section 4.6. `loadScene3D`, `loadEnvironment3D` in `worlds`, `loadCharacter3D`. A portal loads its environment while the game runs (rule S8). Room **protocol 2**: `protocol` in `make` and `join`, `onlineWrongVersion`, and the messages that hold a tick while all players load. `sha256` and `bytes` in each manifest asset row, the `assets` argument of `repairOps`, and the two rows of the table of repairs that a digest proves (section 4.11). | L | A failed file leaves the old scene on screen. Load order does not change a hash. A player with a slow disk is not dropped while a load is declared. A client without the number is refused with a clear sentence. An asset that was moved outside a tool is found by its digest and mended in one transaction that can be undone, and a second run writes nothing. One that was moved and changed is reported as `asset-missing`, and nothing is written. | Revert client and room together |
| **A-18a** Loading by `uid` | A-16, A-18 | Section 4.6: `uid` on `Handle`, `load` with a `uid://` name, and `locate`, which `liveContent()` sets. | S | A file that is moved while the development server runs still loads, with one warning that names both keys and the command that mends the project. An id and its `uid` give one handle. A build never asks `locate`, and a test on the output shows it. No hash changes. | Revert |
| **A-19** `SyncPort`, Local-First, Git | A-15, A-16, A-18 | Sections 4.7 to 4.10: `folderSync` over `FolderFiles` with no Node import, `memoryFolder`, `nodeFolder`, the journal in `.automata/journal/`, `present`, and `openBaseFiles` in a reconcile. Live content uses it. | L | Conformance suite. Parity test through all four edit routes. A crash between two files of one transaction leaves all or none of it. A conflict in one file does not block the others, and a second reconcile with it still open works. | Revert |
| **A-20** Authoritative log and Cloudflare adapter | A-19 | Section 4.8, with in-memory storage and no deployment. `since` answers `'tooOld'` after compaction. A transaction or a file over 1 MB is refused before it is written. The client side also tries `partysocket` 1.3.0, as a spike with a report and no dependency (section 8.6). If this unit has merged before the amendment of 2026-12-23 reaches it, that spike belongs to the first client unit of Spec B. | M | Conformance suite. 1,000 mixed submits from three clients converge, also when a blob check waits. A client that is too far behind gets a snapshot and loses no local work. | Revert |
| **A-13b** Game state in Nano Stores | Gate 1 | Rule S32 of section 2.2 (A18). *It stands here by its place in the order and not by its subject.* Dependencies: `nanostores` 1.5.5 in `core`, the version that `shell` holds, and `@nanostores/deepmap` 1.0.0 in `core` for the nested store, both approved by the owner beforehand (section 8.6). A line for each in `THIRD_PARTY_NOTICES.md`. `sharedAtom`, `sharedMap`, `sharedDeepMap` and `sharedComputed` with their four store types and `Viewed`, the store of each simulation, saving through `store.get()`, loading without a notice, and notifying after the frame. The value of a store is `DeepReadonly` and is frozen in development and in tests (point 3). **Smooth motion (point 9):** the table of names, the read by path before a tick in `packages/core/src/view/motion.ts`, and its use in `packages/2d/src/renderer/position.ts` and `packages/3d/src/motion/motion.ts`. **The lookup of names (point 10):** `findSubject` and `placeSubject` in `packages/core/src/subjects/find.ts` read a store through `get()` and write through the store, and still serve a plain `shared` thing. Both starters, the two templates of `create-automata`, the first two samples of section 2.5 with `tests/spec-samples.test.ts`, the HUD and its bindings in the shell, and the guides and skills that show game state. The plain `shared` and `start` stay for the other games in the repository, which this unit does not touch. The test for ambient state gains the four names at module level, for game state, with its short list of stores of the interface (point 1). The lint rule gains `listen` and `subscribe` inside a system. | L | Every state hash of the corpus is equal, bit for bit, both starters included, against the record that A-13a left. A save from before the unit loads after it, and a recorded play replays to its hash. A listener hears nothing inside a tick, a load, a rollback of eight ticks or a replay, and hears the newest value once after the frame. Two simulations of one game share no store. A `sharedComputed` that is read inside a tick gives the value of its sources at that moment. **Types:** the declarations of rule S32 compile under `tsc` against both packages. `sharedAtom('score', 0)` takes `set(1)`. `store.get().coins += 1`, a `set` on a store from a `SimulationView` and a `Map` as a starting value do not compile. In a test the same write behind a cast throws and names the store. No file imports `deepMap` from `nanostores`, and the install prints no deprecation notice. **Smooth motion:** a thing in a store moves from 0 to 2 by `setKey` in one tick. Drawn with `tickProgress` 0.5 it stands at 1, in 2D through `placeOf` and in 3D through the copy of a placement, and the scene object of the 3D starter does too. With two ticks in one frame it starts from its place one tick ago. After a load it is drawn where it is. An object in a list is drawn with no blend and gets the note once. **Names:** in both starters `findSubject(simulation, 'player')` gives the key `yard.player` and the place in the store. `placeSubject` moves it, `store.get()` shows the new place, a listener hears it once after the frame, and the state hash equals that of the same move by `setKey`. Both functions give the results of today in a game of the corpus that keeps a plain `shared` thing. The ambient test fails on a planted module-level `atom` in a template and passes with `players` of the shell on its list. The spec samples compile. Tick and frame times are within the limit. | Revert, with the two packages. No file format and no save changes. |

**Phase 3: render, on `three` (A14)**

The phase builds the new renderer beside the old one and moves each stage across once. A-21 is the go or no-go: it brings in `three`, puts two questions to the owner, opens the render owner and builds the shader tools with the shared shaders. A-22 moves the 2D stage, which CI can test. A-21b and A-21c write the Vintage and the Modern shaders in TSL. A-22a, A-23 and A-24 build figures, the graph and materials on the render owner and prove them with fixtures, while the old GPU layer still draws every 3D frame. A-24a puts the looks and the atmospheres into files on that old renderer, with every frame equal bit for bit. A-24d then moves all of 3D in one unit and deletes the old layer. A-24e, A-24b, A-25 and A-24c work on the new record. A-24e adds the shading modes of rule S30 and changes no picture of that record (A17). A-24f stands right after A-24d by owner decision A24. It draws nothing and changes no picture, hash or digest: it shows the game that A-24d has moved on a real phone, and it waits for no signature. **Two units record pictures again under rule P3: A-22 for 2D and A-24d for 3D.** No other unit of this spec may. The audit of this amendment split two units that had grown past L (rule 9): A-21 into A-21, A-21b and A-21c, and A-24a into A-24a and A-24d. The render owner moved from A-22 into A-21 with that, because the tools of A-21 need it.

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-21** `three`, the render owner and the shader tools | Gate 1, A-10, A-01a, A-01b | `[!]` Dependency: `three` 0.188.0 and `@types/three` 0.188.0, exact, in `core`, `2d` and `3d` (section 8.6), with the test for one version. `[!]` The `K16` question of section 5.3, put to the owner with the list of the twelve extensions. *First, before any other work:* the image checks of the spike run again on the reference setups of rule 3, which are Linux with SwiftShader on WebGPU and on WebGL2 and a Mac, and on Safari when one is at hand (section 3.11). Then `core/render` (section 5.3): `openRenderOwner`, targets with depth, textures and buffers with their bytes, `read` with its one flip, the packed owner id, colour with no conversion, `shutdown` and `destroy`, and the test helper with the recorded list of extensions. `ProgramManager` with the program key and the pipeline key of section 5.5, with `program`, which gives a handle and throws no build error, and with `build`, which waits for `compileAsync` or for a failure signal of the library, whichever is first, and throws the error that the library reported. The three rules that tie a signal to a program, the folding of the library's lines and the memory of failures, all of section 5.5. The lint rules of section 5.5, and the script of A-01a, which builds the modules on both backends. `shaders.snap` gains the hash of each built text. The TSL functions that both looks and 2D share, in `core/src/render/shaders` and `3d/src/shaders/shared`, and the plain look in `3d/src/shaders/plain`. They come from the 8 files outside `vintage` and `modern` that held shader stages at `0b58ac94`, and the unit counts again. No string is deleted, and no game draws with any of it yet. | L | The owner has said yes to the dependency and has answered the `K16` question. The spike's checks pass on each reference setup, and the report holds each result, with Safari's or the words `Safari not measured`. If `WebGPURenderer` alone is stopped there, the unit stops and asks the owner, because the classic renderer would bring a second shader language back. On both backends: 40 render owners that are opened and destroyed on new canvases leave no buffer, texture, program, device or context. 40 runs on one canvas, each ended by `shutdown`, leave the counts of the first run. A canvas that is opened after `destroy` gives the error of section 5.3. The ids 1, 255, 256, 4097 and 65,535 read back exactly, and the main frame has equal bytes before and after a pick. A draw that blends leaves the id of the solid thing behind it, also with `OES_draw_buffers_indexed` hidden. A palette atlas keeps every byte, white at half opacity over black reads 110 to 145, and a mid-grey tint given as `0x808080` reads 128. The fixtures draw equal pictures with every extension answered by `null`, and a name outside the recorded list fails the helper. Each shared function is within one colour level of its TypeScript reference, and every program builds. A planted broken module fails the compile check on each backend and names itself, its choice and the backend. A second program with the same broken text fails `build` too, with an equal draw state and with another one, and no `build` stays open. On a WebGPU device that was made without `float32-blendable`, a pipeline that blends on an `rgba32float` target fails `build`, and a second pipeline with the same text and no blend builds. On a new render owner, a broken module that is first built by a draw beside a good program sets `error` on its own program and on no other, writes one console error for all the lines of the library in each of 24 runs on each WebGPU setup, also when the `Invalid CommandBuffer` line comes late, and throws nothing into the frame, and it is hidden from the next frame on. A broken draw while a good `build` is open leaves that `build` good. `Renderer.destroy()` returns at once, and a rejection of the render owner's `destroy` is reported and is no unhandled rejection. After the owner's yes on `K16`, the companion spec holds the one overriding note of section 5.3 at `K16`, and its `K16` row and its note on pre-warming point to it. A planted `.toUint()` on a vector, a planted import of the whole library and a planted `wgslFn` each fail the lint. Importing a starter in Node loads no file of `three`, and the root of `core` imports no render code. Every frame hash of A-01 is equal, because nothing draws with the new code. | Revert, with the dependency |
| **A-22** The 2D stage on the render owner | A-21 | The 2D stage moves onto the render owner of A-21 (section 3.2): one instanced draw for each unbroken run of one atlas, in the draw order that the game gave, blended in display values with no colour conversion, the Canvas 2D words with their picture cache, the tinted shapes and the edge-blur copy, and `2d/src/shaders` with the sprite card. `pixi.js` leaves `packages/2d`, the lockfile and the notices. **Rule P3 applies to the 2D pictures.** The spike drew sprites and words equal byte for byte in Chromium, so the unit expects no difference and lists each one that it finds. | M | The 2D golden pictures and the eight `packages/2d` browser specs pass, with a sprite, a rectangle and a sprite in that order among them. White at half opacity over black reads 110 to 145 on both backends. Every edge pixel of a word, over a dark and over a light ground, is within one colour level of the PixiJS record. A frame that differs from A-01 is shown and accepted by rule P3, and only then are the 2D frame hashes recorded again. The two fixtures of rule S29 pass, with the cards drawn where the picture holds display values. 100 labels that change over 600 frames leave no texture behind. A search finds no `pixi.js` in the repository. The bundle of the 2D starter is recorded and is no larger than before. Every 3D frame hash is equal, because 3D does not draw on the render owner yet. State hashes and bake digests are equal. | Revert. `pixi.js` comes back with it. |
| **A-21a** Warm pipelines | A-14b, A-22 | Section 5.5. *First the three measurements of `compileAsync` on each backend,* because the spike did not test it. Then `add`, `warmPipelines` and `seen` on `ProgramManager`, with `warmPipelines` over `build` of A-21, which takes its errors from the two signals of section 5.5. The kind `pipelines`, which is born with the `uid`, the annotations and the canonical form of A-14 to A-14b, and with `geometry` in each entry. One manifest for the 2D stage from the corpus, and `automata shot --pipelines`. The manifests of the looks come with A-24d, when the looks draw with these programs. | M | Frames equal, with the manifest and without it. With it, a counter under the library sees no pipeline made after the first frame of any 2D example in the corpus, on WebGPU and on WebGL2. A-24d repeats this for every 3D example. The loading screen goes on drawing while programs are built, and the report holds its longest frame, on WebGL2 with `KHR_parallel_shader_compile` present and with it hidden. A list with a broken program makes `warmPipelines` throw with the module, the choice and the backend, though the promise of the library resolved. An old entry is skipped with a warning and stops nothing. The loading screen shows the progress. | Revert, with its files |
| **A-22a** Shared figure drawing | A-22 | Section 5.6: one `figure-draw` module for both looks on the render owner, built beside the old one. Splats as instanced ellipses with the TSL projection, skin through `shared/skin` and the framework's bone rows, cloth through `shared/cloth`, and colour, owner and depth in one pass. The type `ContactPool3D` gets its one home. `tests/looks/bone-rows.ts` and `packages/3d/tests/features/figures/browser.ts` each get a run on the new module with the extension helper of A-21 (section 5.3). Their runs on the old pipeline stay as they are. | L | The robot fixture has zero owner and colour failures against the CPU raster in three poses, behind a box, in front of it and through it, on both backends. `statue.txt` and `crate.txt` pass the test that reads them, with neither file changed. `bone-rows` holds within one pixel on the new module, as its test says, and asks WebGL2 for no extension outside the recorded list. A clothed figure matches the vertices that plain TypeScript works out. 12 figures draw in one frame. No game draws with the module yet, so every frame hash is equal. Its rows leave the allow-list. | Revert |
| **A-21b** Vintage shaders in TSL | A-21 | Section 5.5. Each shader function of the Vintage strings becomes one TSL function in `3d/src/shaders/vintage`, with its features and parameters as data: the retro light, the scene and figure programs, decals, the screen pass with the hybrid screen and edge reconstruction, reflections and rain. 8 files of `vintage` held shader stages at `0b58ac94`, and the unit counts again. `shaders.snap` gains their hashes. No string is deleted, and no game draws with a module yet. | M | Each function is within one colour level of its TypeScript reference on WebGPU and on WebGL2, and every program builds on both in the compile check. Every frame hash of A-01 is equal, because nothing draws with the new code. | Revert |
| **A-21c** Modern shaders in TSL | A-21 | Section 5.5. The same for `3d/src/shaders/modern`: the forward programs, the shadow cascades, the light clusters, ambient occlusion, bloom, exposure, temporal anti-aliasing, water, fog, the composite and the other screen passes. 7 files of `modern` held shader stages at `0b58ac94`, and the unit counts again. The string split in `caster3D` becomes the feature `DEPTH_ONLY`, and the passes of `screenPasses3D` become one function each. A step that only computes is built on WebGPU alone. `shaders.snap` gains their hashes. No string is deleted. | L | Each function is within one colour level of its TypeScript reference on WebGPU and on WebGL2, and every program builds in the compile check on each backend that can run it. A step that only computes fills the buffer that plain TypeScript works out. Every frame hash of A-01 is equal, because nothing draws with the new code. | Revert |
| **A-23** Executable render graph | A-22a, A-21b, A-21c | `RenderNode3D`, `NodeContext3D` and `createRenderGraph3D` in `3d`, over `RenderPipeline` of `three` and the framework's own scene pass node (section 5.4), built beside the old pipeline. A node with the framework's arithmetic for every pass of the table, and `compute` on a node. The trace. For ambient occlusion, the blurs, temporal anti-aliasing and bloom a candidate node of `three` is built beside the framework's node (section 5.4). The report lists the candidates and what each fixture showed. | L | By name: the node names that run, in their order, equal the pass names that A-01 recorded, on all tiers and options. By picture: each node with the framework's arithmetic is within one colour level of its TypeScript reference on both backends. Each candidate node of the library builds on both backends, gives pictures on WebGPU and on WebGL2 within one colour level of each other, and answers each line of `PassSettings3D` as the table of section 5.2 says. Its look is not judged here. A 360-line look has 360 lines for every short side from 300 to 3,000. A pass with no `clear` draws over the picture of another, and `renderView3D` fills the `RenderTexture` that it was given. A graph that gives `owner` to a pass of clear draws is refused. On WebGL2 a fixture node with `compute: 'optional'` is left out and its line of the trace says `skipped`, and one with `compute: 'required'` stops the graph with its name. The trace gives draws, triangles and both times for every node. No game draws with the graph yet, so every frame hash is equal. | Revert |
| **A-24** Materials, lights, shaders | A-23, A-17a | `material3D` with `linearColour` and `emissiveStrength`, and the 22 files that hold both material tables (section 5.6). Unified `Light3D` with `lamp`, `linearColour`, the `seed` of a flicker and a cone as two cosines, and with `kelvin`, `ambient`, `sunKey` and `shadowRadius` on a sun. The one rule for the colour of a light, with its two checks. The kind `shader` as the name of a TSL module, with `shaders` in `ModuleOptions3D` (section 5.5), the name table in 5.6, and `tests/gate-a-shims.test.ts` with the first three shims. The node materials of both lights, built on the render owner beside the old ones. `ClusteredLighting` of `three` as a candidate for the node `light-clusters`, beside the framework's node, by the two steps of section 5.4. | L | Frames equal through the override blocks, bit for bit, because the old pipeline still draws. Each sun of `moodSun3D`, and one with no `ambient`, gives the colour, the sky and the power of `sunlight3D` at the base commit, number for number. A sun whose `colour` is not the rounding of its `kelvin` is a problem with a fix, and so is a light whose `colour` is not the rounding of its `linearColour`. A sun with both `kelvin` and `linearColour` is a problem. Each of the 22 material files gives both lights the numbers of `surfaceMaterials3D` and of `modernMaterials3D` at the base commit, bit for bit, the 12 fallbacks of the physical light among them. A Vintage sun with `linearColour`, `sunKey` and `shadowRadius`, and a lamp with a cone and a flicker, pack the light block of the base commit, number for number. A `shader` file that names a test module draws on the render owner, on both backends. A file that names a module nobody offers is a problem with the closest names. Each node material is within one colour level of its TypeScript reference for a lit sphere. The candidate for `light-clusters` builds on WebGPU and lights a fixture of many lamps within one colour level of the framework's node, or the report says where it differs. Its look is judged in A-24d. The shim test fails on a planted fourth block. | Revert, with its files |
| **A-24a** Looks and atmosphere as files | A-24 | On the old renderer, which still draws every frame. `look3D` and `atmosphere3D` as files. `look3D` is the flat `LookSettings3D` of section 5.2 from its first day, with `passes` and `qualityPresets3D`, and with `gridLines`, `jitter`, `ditherFades` and `splatSky`. `LookAdapter3D` hands the old pipelines the numbers of the files, in the two settings types that they read today. `bark` in `Placement3D` (for `drawModel3D` and shape draws) and `FigureOptions3D` takes the place of the function of the look. The stage takes the `pixelRatio` cell of the look before the cap of the shell (section 5.2). The eleven atmosphere files of section 5.6, with `meter`, `gains`, `figureRim` and `grade`, and with `daylight`, `knee`, `emissiveReflection`, `lowSun`, `lightKey` and `ambientStrength` for the retro light, the type `GradeSettings`, and the one rule that joins the grade of the air and of the look. `module3D` draws with the first look of `looks` when none has the `lighting` of the file (section 5.2, point 6). The nodes of A-23, which draw no game yet, read their line of `passes` by the table of section 5.2. `hybridScreen` joins the shim test. | L | **Every frame hash of A-01 is equal, bit for bit,** and so are the trace, the shader text snapshots, the state hashes and the bake digests. This is the proof that the files hold today's numbers, and it comes before any 3D picture may move. Presets load from files. For each of the six atmosphere files of `modern`, the numbers that reach the grade and the fog of a frame are those of today's tables, one by one. For each of the five files of `vintage`, the uniforms of a frame are those of the base commit, number for number. A search of `3d/vintage` finds no comparison with the name of a mood and no table by one. A file with a `lighting` that no look of the game draws is drawn by the first look, and nothing throws. The canvas of every example has the size of A-01 at each level, and that of `examples-3d/modern` follows its four cells. Each node of A-23 gets from each preset, at each level, the numbers that the old pipeline gets, one by one. | Revert, with its files |
| **A-24d** The move of 3D onto `three` | A-24a, A-21a | **The move (A14), and nothing else.** `module3D` draws the plain look, Vintage and Modern through the graph of A-23 on the render owner, with the figures of A-22a and the materials of A-24, from the files of A-24a. `nodes` and the full `LookDefinition3D`. The candidate nodes of `three` from A-23 and A-24 draw the corpus and are judged (section 5.4). `packages/3d/src/gpu.ts`, `gpu/`, `gpu-webgl2/` and `gpu-webgpu/`, the old pipelines with `LookAdapter3D`, `FramePipeline3D`, the two settings types and their `RangeError`, and the last shader strings are deleted. The pipeline manifests of the looks. The six harnesses and the three recording tests of section 5.3 change to the extension helper, and the runs on the old pipeline go with it. **Rule P3 applies to every 3D picture.** | L | Rule P3 for both presets at every level and in every atmosphere that the corpus of A-01 holds, and for the `figure` example: each frame beside its approved picture and their difference, reviewed, with each pass named that runs on a node of the library. A pass whose candidate the reviewer or the owner rejects runs on the framework's arithmetic of A-23, and the report says so. The frames, the trace and the shader hashes are then recorded again in the setup of rule 3. The approved pictures stay beside the new record until the owner signs (`[!]`). The owner is asked at once, because A-24b waits for the signature (rule P3, part 4). State hashes and bake digests are equal, bit for bit. The numbers that reach each node are those that A-24a proved, one by one. `pnpm test:browser:3d` passes locally on Linux and on a Mac. A search finds no file of the old GPU layer and no shader string. No integer target is made on WebGL2, and no test asks WebGL2 for an extension outside the recorded list. The two fixtures of rule S29 pass with a look that tones in its forward program and with one that tones in a later pass. No pipeline is made after the first frame of a warmed 3D example. The budget tests pass with the counts of section 5.9, and the bundle of one 3D game is recorded. Nothing names the four deleted types. A search of the nodes finds no test of the name of a level and no read of `modernTiers3D`. The `vintage` preset draws its halo with `bloom: 1` and adds no node of the bloom chain. | Revert. The old GPU layer and the old pipelines come back with it. The files of A-24a stay. |
| **A-24f** Live device preview | A-19 | Section 6.7 (A24). Dependency: `uqr` 0.1.3, exact, in `tools` alone, approved by the owner beforehand (section 8.6), with its line in `THIRD_PARTY_NOTICES.md` and the numbers that the registry gave. The command `automata dev` in `packages/tools`, on the CLI alone, with `--lan`, `--tunnel`, `--port`, `--host`, `--allow-writes` and `--no-qr`. It is dispatched beside `mcp` in `main()` of `packages/tools/src/commands/registry.ts`, which `bin.ts` calls, with one line in the help of the CLI, and it stays out of `builtins` and `loadCommands()`, where a command must name its `tool`. It takes `vite` from the `node_modules` of the project of the game, so `packages/tools` gains no dependency on `vite`. The choice of the address for `--lan`, with the notice about plain HTTP. The start of the outside program `cloudflared` for `--tunnel`, the read of its address, the install hint when it is missing, and the order of the start: because Vite 8.4.0 fixes `server.allowedHosts` when it makes a server, the tunnel starts first, and Vite is made after it with the host in that list and with `server.hmr.host`, `server.hmr.port` and `server.hmr.protocol` unset, so each page opens its sockets at its own origin. The key `t` makes the Vite server again once the new host is known, with a new token, and ends every earlier session that is not on the loopback. The token of each start. Beyond the own machine it is in no page, it travels in the address of the code alone, the first request with it gets an `HttpOnly` session cookie, which is `Secure` when that request came over HTTPS and not otherwise, and without the token or the session nothing is served: no page, no source file, no `/__automata/locate`, no socket upgrade and no report. The one guard that every handler of the live plugin asks, with `read` or `write`, and content writes that are off beyond the own machine unless `--allow-writes` is given. The unit builds and tests the token and the guard against `/__automata/locate` and against a write handler of its own tests. It needs nothing of A-30b, which comes later and uses both. The reports of each connected page in `packages/shell/src/live/plugin.ts` and `client.ts`, under `apply: 'serve'`: each needs the token or the session, loses every C0, C1 and ANSI control character before it is printed, is cut at 4,096 bytes, and is one of at most 10 a second for each client. The four keys. The interfaces, the processes, the clock and the terminal are given from outside, so no test needs the internet. | M | Every state hash, frame hash and bake digest of A-01 is equal. With interfaces handed in, the address that `--lan` picks is never a loopback, a link-local or a virtual one, and `--host` wins over the choice. A recorded output of `cloudflared` gives its address, and a missing program gives the install hint and starts nothing. `uqr` 0.1.3 draws a code that reads back as the address with its token. Under `--lan` and under `--tunnel`, a request with no token and no session gets no page, no source file, no answer of `/__automata/locate`, no socket and no report through, and no answer holds the token. The first request with the token gets the `HttpOnly` cookie, and the address that it is sent on to holds no token. The write handler of the test is refused there until `--allow-writes` is given, and on the own machine it is let through. With a recorded output of the tunnel, the Vite server is made after the host is known and lets that host in, and `t` closes it and makes it again with the new host. The settings that the command hands to Vite name no `hmr.host`, no `hmr.port` and no `hmr.protocol`, with and without a tunnel. With `--lan` and `--tunnel` together, the cookie of a request with `x-forwarded-proto: https` has `Secure`, and that of a request over plain HTTP has none. **While `--tunnel` runs, a page at `127.0.0.1` keeps its hot reload:** its socket is upgraded over `ws://` at `127.0.0.1` with its session, and a changed file reaches it, and a page at the address of `--lan` gets the same. After `t`, the old token and the cookie of a session from another device are refused, the terminal prints a new code, a page on the loopback gets the new address and connects again, and a request that names the host of the tunnel or carries `x-forwarded-for` is never taken for the loopback. A report with an escape sequence is printed without it, a report of 5,000 bytes is printed as 4,096, and of 25 reports of one client in one second 10 are printed and one line counts the rest. `automata dev` is in `automata --help` and in no list of MCP tools. It starts the `vite` of a fixture project while `packages/tools/package.json` names none, and a project with no `vite` gets one sentence with the fix. A report of a page reaches the terminal through `liveContent`, and a play with a connected page and one without have one hash. The built 2D starter and the built 3D starter hold no byte of `uqr` and none of the report code. `packages/core/tests/node-only.test.ts` and `tests/package-boundaries.test.ts` pass. | Revert, with `uqr` |
| **A-24e** Shading on every material and draw | A-24d | Rule S30 of section 5.1, and section 5.6: the type `Shading` in `core`, and `shading` on `Material3D`, on `Placement3D`, on `FigureOptions3D` and on the component `material3D`. The feature `UNLIT` of the standard shader of the plain look and of each light, for meshes, skinned figures and splats, and the feature `RAW` with the draw after the last pass that tones, by the depth rule of S29. No file of the presets and no scene of the corpus names the field. **It does not merge before the owner has signed the 3D record of A-24d** (rule P3, part 4). | L | The owner's signature of the 3D record is in the description. No frame of the record of A-24d, no program hash of today and no bake digest changes. `shaders.snap` gains lines and changes none, and the 22 material files are equal byte for byte. A fixture draws one box, one skinned figure and one splat figure in each mode under each preset. The `lit` one is the frame of today. The `unlit` one equals its base colour after the fog and the tone that plain TypeScript works out, within the tolerance the 3D tests use. It takes no shadow, and the box still casts one. The `raw` one holds the bytes of its picture at every level, behind and in front of a thing of the world, with a look that tones in its forward program and with one that tones in a later pass. `shading` of one draw wins over its material. A hundred boxes with one material and one mode are one draw in the trace. A game that names no mode builds no new program. Equal on WebGPU and WebGL2. | Revert |
| **A-24b** Every pass setting alone | A-24d | Section 5.2, points 2, 3, 5 and 6: `fit` with its reasons, which on WebGL2 sets each line that differs from its `low` value, `Render3D.lowered` and `LookPort.lowered` with the entries for a line, for `lighting` and for a node that was left out, the notes of `automata check` for a pass that is left out and for a setting that nobody reads, `modernTiers3D` cut down to its ten budgets, and `effectQuality3D` deleted with its test case. **It does not merge before the owner has signed the 3D record of A-24d, repairs included** (rule P3, part 4). | M | The owner's signature of the 3D record is in the description. Frames equal to the record of A-24d for both presets at every level. A test changes each line of `PassSettings3D` alone and sees what the table of section 5.2 names for that line, so no line is without an effect. The two mixes of point 5 build a graph, draw, and name what was left out. On WebGL2 the list of what was turned down names each line and its reason, `clusteredLights` among them and `shadowReach`, which goes from 8 to 16, and the graph is built. Each of `gridLines`, `jitter`, `ditherFades` and `splatSky` alone changes what point 5 names for it. A game with only `vintageLook3D()` and a file with `lighting: 'physical'` draws, and `lowered` holds the one entry of point 6. A search finds no place that refuses a setting because of another one. | Revert |
| **A-25** Filters, editor overlay and panes | A-24d, A-22 | `ScreenFilter` in both modules, with its shader as a TSL function from picture to picture and the runner for full-screen steps in `core/render` (section 5.7). `gradeFilter` as the one name of the grade function, which the passes that tone go on calling where they stand, so no pass is split. `crt` and `lcd` added, both off by default. `editorModule3D`, `editorOverlay` and `editorPanes`, with own targets and history for each pane, for the panes `game`, `free` in perspective and `flat` (section 5.8). It adds the sizes `phone-390` and `computer-1920` to `automata shot` and makes the CRT and LCD stills with them (section 5.7). | L | No frame of the newest record and no golden picture changes, and no program hash of a pass that grades moves. A 2D game with `gradeFilter` in its list draws the grade that plain TypeScript works out, with the tone curve off, and neutral settings leave its picture equal byte for byte. An independent visual review looks at the CRT and LCD stills. They are provisional until the owner signs them off at `[!]` Gate A. The overlay never appears in a capture. Three panes show no trace of each other's last frame. | Revert |
| **A-24c** Stencil, global values, values for each instance, debanding | A-24d, A-25 | Sections 5.3 to 5.7: `stencil` on `DrawState`, `Material3D` and `RenderNode3D` with the format `depth24plus-stencil8`, `globalUniforms` with `setGlobalUniform3D` and `globals` in the build context of a shader, `per: 'instance'` with the instance buffer, and `deband` in `grade`. *First the proof that a stencil works through `three` on WebGPU and on WebGL2,* which the spike did not try. | L | No frame of the newest record, no program hash and no count of GPU bytes changes, because nothing uses any of the four. A fixture draws a square only where a mask wrote the stencil, equal on both backends. A hundred boxes with one material and a hundred tints are one draw in the trace. A value that is set once reaches two shaders. A capture with `deband` on is equal twice. | Revert |

**Gate 2, after phase 3.** It works like Gate 1 and needs A-13b, A-17d, A-18a, A-20, A-21a, A-24f, A-24e, A-24b and A-24c. It passes when all of these hold. The browser suite is green, with the six 3D packages run locally through `pnpm test:browser:3d`, because CI has no GPU runner. Every frame hash equals the newest record. Every picture that rule P3 recorded again has its review. State hashes and bake digests equal those of A-01, bit for bit. The times are within the limit of rule 3 on Linux and on a Mac. Both looks run for 600 frames on the phone that the owner names, if the owner has one at hand. If not, desktop Chromium stands in, the report says `Real-device performance not measured`, and the gate passes. The phone is then signed off at `[!]` Gate A (section 3.11). An independent visual review compares both looks with the pictures from A-01 at full size, by rule P3, and an independent reviewer answers the checklist for phases 2 and 3. If the work stops here, the repository has one finished renderer, and it draws 2D and 3D.

**Phase 3b: game feel, sprites and 2D**

The sprite units stand beside the 2D units on purpose (A17). A-25j makes the one quad before planes use it. A-25k puts it into a 3D scene, and A-25c lights it on a 2D stage. So a sprite is already there when cameras (A-26), animation states (A-28), picking (A-29) and the Studio contracts (A-25g, A-30b) are built, and each of those names it.

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-25f** Emitters | Gate 2, A-24d | The kind `emitter` and its runtime for 2D and 3D (section 12.7). It takes a plain tick, and callers give it `state.tick`. | M | The same emitter gives equal particles on two machines and after a seek | Revert |
| **A-25a** Feel table, hitstop, slow motion | A-25f, A-12, A-17a, A-18 | Section 2.14, with `gameTick`. The callers of emitters change to it. Room **protocol 3**, because a saved frame holds `frozenPresses` and `frozenCommands`. Rename the shell's `createFeel`. Change two tests on purpose: case A23 in `feel.test.ts`, and `effects.test.ts:61`. | L | Ten hits in one tick give the moment of one hit. A run with hitstop replays and rolls back to an equal hash. A press and a command during a freeze are not lost. A game with none keeps its hash. The same table runs in a 2D and a 3D game. Frames that change because two shakes no longer add up are listed one by one. | Revert client and room together |
| **A-25j** The shared sprite quad | Gate 2, A-22, A-21a, A-24e | Rule S31 of section 3.6. The batch of cards and its shader move from `packages/2d` into `core/render`, as the module `quads` and the TSL module `quadCard`, with their line of the pipeline manifest. `QuadOptions` and `Billboard` in `core`. `SpriteOptions2D` on `drawSprite2D`, with `pivot`, `flipY`, `colour`, `pixelsPerUnit`, `filter`, `cutout`, `order`, and `shader` with `params`. The trait `spriteStyle2D` beside `sprite2D`, which keeps its six fields. The kind `clip2D` with `playClip2D` and `clipPicture2D` in `core`, which `2d` exports too. `shading`, `material`, `normalMap`, `castsShadow` and `owner` are fields from this unit on. A-25k and A-25c read them. | M | Every golden picture of A-22 and each of the eight browser specs of `packages/2d` is equal byte for byte. Every state hash is equal, because `sprite2D` has the fields it had. `shaders.snap` shows the card under its new name with the text it had. A test for each new field draws it and reads the bytes that plain TypeScript works out: a pivot at a corner, a flip on each axis, a tint, `nearest` on a turned sprite, a cutout edge, and three sprites whose `order` goes against their calls. Sprites of one atlas that follow each other are still one draw. A clip shows each picture for its ticks and replays to one hash. `packages/2d` imports no file of `packages/3d`, and `tests/package-boundaries.test.ts` holds both directions out. `tests/dimension-names.test.ts` passes with the new names. The bundle of the 2D starter holds no shader of a look and is within the 5% of section 3.11. | Revert. The batch and its shader go back to `packages/2d`. |
| **A-25b** 2D cameras, planes and tilemaps | A-13a, A-14b, A-25, A-25j | Section 3.5: `cameras2D`, `Plane2D`, `tilemap2D`, and their three fields in `scene2D`, with `hazeColour`. A plane is the sorting layer of its sprites, with `order` inside it, and `haze` is a mix on the card. `pixelsPerUnit` of `module2D`, and the rule that makes a place of the stage a place of the world (section 3.6). The pane `layers`, which tilts the planes and pulls them apart (section 5.8), and with that the first cards and depth in one picture (rule S29). | M | Pictures with no plane are unchanged. A plane with `haze: 0.5` equals the mix that plain TypeScript works out, byte for byte, and a scene with no `hazeColour` draws as before. A place of the stage maps to the world and back for three values of `pixelsPerUnit`. A `layers` pane shows every plane in its order, at its `depth`, and changes nothing in the game's picture. A changed cell redraws one block. No shimmer in the slow camera test. | Revert |
| **A-25k** Sprites in the world | A-17b, A-24e, A-25j | Section 5.6: `drawSprite3D` with `Sprite3D`, the component `sprite3D`, and `sortingLayers` in `scene3D`. The three values of `billboard`. The modes `lit`, `unlit` and `raw` of rule S30, with `material` and `normalMap`. `cutout` with `castsShadow` into the shadow maps of both lights, `nearest` sampling, the owner id of a solid sprite, blended sprites in the order of layer, `order` and depth, and one instanced draw for the sprites of one atlas and one mode. A thing with `sprite3D` and `clip2D` plays a clip. One example scene in the HD-2D style: pixel-art figures that face the camera, in a lit room of meshes. *First the fixture that proves a lit quad equal to a wall,* which the spike did not try. | L | No frame of the newest record, no golden picture and no program hash of today changes, and a scene with no sprite builds no new program. A fixture for each value of `billboard` has the corners that plain TypeScript works out, from three camera places. A `lit` sprite with a flat face takes the light of a wall of the same material at the same place, within the tolerance the 3D tests use, under both presets. With a normal map its lit side follows the lamp. A sprite with `cutout` and `castsShadow` throws a shadow with the outline of its picture, and takes one. An `unlit` sprite equals its picture after the fog and the tone that plain TypeScript works out. A `raw` one holds its bytes behind and in front of a box, with a look that tones in its forward program and with one that tones in a later pass. A turned sprite with `nearest` shows no mixed texel. A pick on a solid sprite gives its owner on both backends, and a clear texel gives what stands behind. A hundred sprites of one atlas are one draw in the trace. A clip changes the picture on the ticks of its frames and replays to one hash. Equal on WebGPU and WebGL2 within that tolerance. `packages/3d` imports no file of `packages/2d`, and the bundle of the 2D starter is the one of A-25j. An independent visual review looks at the HD-2D picture. It is a new file, and it is provisional until the owner signs it off at `[!]` Gate A. | Revert |
| **A-25c** Lit sprites in 2D, and the palette snap filter | A-22, A-25, A-25b, A-25k | Section 3.6. A card of the 2D stage that is `lit` or `unlit` is drawn by a look of `module3D`, in its scene pass, through the camera of the stage. The component `light3D` in a `scene2D`, with `atmosphere` and `filters` of the scene. The rule for `<id>-normal`. Shadows from `cutout` and `castsShadow`, with what a plane says for its sprites. `shading` of `module2D`, and the note for a `lit` sprite that no look lights. The retro light draws the lit stage, and its haze goes by view depth under an orthographic camera and by the distance from the eye under a perspective one. Under the physical light a `lit` sprite of the stage is `unlit` until A-26, and `lowered` says so. `paletteSnapFilter` in `core/render` (section 5.7). The fixtures of rule S29 name `raw`. None of the names that A17 withdrew is made. | L | Section 3.10. A game with no look and no `lit` sprite draws as before, byte for byte, and its bundle holds no shader of a look. One lit scene of three planes equals the same light worked out in plain TypeScript, on both backends, within the tolerance the 3D tests use: a lamp in front of a wall, a normal map, a sprite of a near plane that shades a far one, and haze by view depth. Two planes at two depths differ in haze, one plane has the same haze at its middle and at its edge, and every perspective frame of the record is equal, bit for bit. A test turns each of shadows, bloom and palette snap on and off alone, through `passes` of the look and `on` of the filter. `paletteSnapFilter` gives every colour of a test picture the nearest colour of its palette in Oklab, as plain TypeScript works it out. The fixtures of rule S29 pass unchanged with `raw`, and the same stage with `unlit` takes the fog and the tone of the look. A game with `module2D` alone that names a `lit` sprite draws it `unlit` and gets the note once. The owner measures the frame budget on the phone that the owner names. Until then the desktop numbers stand in, labelled `Real-device performance not measured`, and the phone is signed off at `[!]` Gate A. The bundle of the lit example is recorded. An independent visual review looks at one lit picture, and the owner sees it at Gate A. An example adds its own light-bounce screen filter with no package change. The search of section 3.10 finds none of the withdrawn names. | Revert |
| **A-25d** Opt-in 2D physics, and one set of body types | A-25b | Section 3.8, rule S33 (A23). The entry `@automataframework/physics/2d` on `@dimforge/rapier2d-deterministic-compat` 0.21.0, with its line in the notices: `loadPhysics2D`, `physicsModule2D`, the kind `physics2D` with `pixelsPerMetre`, bodies and the component `body2D`, the four shapes, layers and masks, sensors, ground tags, `worldQuery2D`, `touches2D`, saves and rollbacks by snapshot with the `oneWay` list, and `addTilemapColliders2D` for an id or a map. The 2D schemas in `/kinds`. `BodyType` with `static`, `rigidbody` and `kinematic` in `bodySchema2D` and in `bodySchema3D`, the version step that reads `fixed` and `dynamic`, and the list of files that keep an old word because a digest covers them. `movedBy` with `moveBodyTo2D` and `moveBodyTo3D`. `linearDamping` and `angularDamping` in `bodySchema2D`, each given to Rapier only when a file names it. The sample of `packages/physics/README.md` says `rigidbody`, and `tests/lib/older-content.ts` stays as it is. The boundary tests and the bundle test of rule S33. | L | Every state hash, frame hash and bake digest of A-01 is equal. A file that says `fixed` and one that says `static` build equal snapshots. A stack of crates on a tilemap replays to one hash in Node, Chromium and WebKit, and a rollback into it gives an equal hash. A body that slides over a floor of forty tiles never leaves it. A platform with `movedBy: 'position'` carries a crate, in 2D and in 3D. A body that names no damping builds the snapshot of before, byte for byte, and one that names it keeps it through a save and a rollback. The 2D starter has the size it had before. A bundle of the entry alone holds no module of `three`, of `3d` or of the 3D build of Rapier. The 2D starter with the entry added holds no module of `3d` and of the 3D build, and the same `three` modules as without it. A layer of a far plane gives no collider, and a map value gives the colliders of its file. The unit records the size of the starter with the entry. | Revert, with the files that the unit rewrote |
| **A-25l** The floating capsule in 2D and in 3D | A-25a, A-25d | Section 3.8 (A23). A unit of its own by rule 9. The kind `movement2D` with `mode`. `addFloatingCapsule2D` and `moveFloatingCapsule2D` with the three rays, the ride on a moving body, one-way floors with `dropDown`, the wall slide and the wall jump, `'crushed'`, and the mode `topDown`. `jumpTiming` in `core` with `JumpTimers`, which both controllers call. The components `characterController2D` and `characterController3D` with `moveCharacter2D` and `moveCharacter3D`, the saved `characters` of both physics modules, and the events `jump`, `land` and `step`. | L | Every 3D movement hash of A-01 is equal, bit for bit. A recorded side-view run and a recorded top-down run each replay to one hash in Node, Chromium and WebKit. A test names the tick for each kind of forgiveness, for a platform ride, for a drop through a one-way floor and for a wall jump, and a rollback into each gives an equal hash, and so does a rollback into the ticks before a capsule is `'crushed'`. The saved value of a 3D game with no scene character has the bytes of today, and one with a scene character replays and rolls back to an equal hash. **A landing settles with no bounce, up to a named speed.** With the default file, a capsule that lands from a free fall of up to 10 metres, which is a landing speed of 14 metres a second and 224 pixels a second at 16 pixels a metre, dips and settles within `heightTolerance` of its height, with no rebound. The test names that speed and records the lowest place of the dip. A faster landing is outside the promise, and the unit writes down what it does. A capsule pushes a crate, and it climbs a step and a slope. **A pushed crate comes to rest.** In a top-down world with no gravity, a crate with `linearDamping` that the capsule pushes stands still within a named number of ticks after the push ends, and a rollback into its slide gives an equal hash. **`landed` and steps.** A fall just under and one just over each of `landAirTicks`, `landDrop` and `appearTicks` give no `landed` and one `landed`, on the tick that the test names. A rollback into the middle of a walk gives `Events.step` on the same ticks, and the saved capsule holds `distanceSinceStep` and `appeared`. A walk of three times `stepDistance` gives three steps: in 2D with the default of 22.4 pixels at 16 pixels a metre, and in 3D with the default of 1.4 metres. It gives three at a slow speed, at a fast one, and at a speed at which one tick walks more than `stepDistance`, because a step subtracts `stepDistance` from `distanceSinceStep` and never sets it to 0. After a walk of two and a half times `stepDistance` the counter holds half of `stepDistance`. The counter of a 3D scene character is in its entry of `characters`, and a 3D scene with no scene character saves the bytes of today. | Revert |
| **A-25e** Sounds without files | A-17a | `playVoice` in section 2.14 and the `voice` field of the `sound` kind | S | The same voice gives equal samples twice in an offline audio context. The shell's tones sound as before. | Revert |
| **A-25g** 2D in Automata Studio | A-17b, A-25, A-25a, A-25b, A-25c, A-25j | Section 3.9: the rest of `scene2D`, prefabs in 2D, the 2D components and `editorModule2D()`. The component `sprite2D` holds every field of `SpriteOptions2D`, and the component `clip2D` plays the kind that A-25j made. A light in a 2D scene is the component `light3D`, and a handle of the editor moves it as in 3D. Frame markers, `interact2D` and `effector2D` come in A-28. | L | Every other row of the table in 3.9 has a test. A 2D prefab change reaches its copies. | Revert |
| **A-25h** Terrains and paths in 2D | A-25b | Section 3.5: `terrains` with `paintTerrain2D`, the kind `path2D` with `pathPoint2D` and `pathLength2D`, the control `path2D`, and the curve function in `core`, moved from the draft `#396` with no change. | M | Each of the 16 and of the 47 neighbour cases gets a tile that fits, and painting the same cells twice writes equal bytes. A map with no `terrains` is read and drawn as before. A place on a path is equal on two machines and after a seek. | Revert |
| **A-25i** Groups, the back buffer and occluders in 2D | A-25c, A-25g | Sections 3.5, 3.6 and 3.9: `drawGroup2D` and `copyBackBuffer2D` with the components `group2D` and `backBuffer2D`, `occluder2D` as an unseen shape that casts into the shadow maps of the look, and the stock `waterShader2D` on a quad with `backBuffer2D`, exported by the new entry `@automataframework/2d/shaders` and not by the root. First the proof that a group drawn into a target and a copy of the back buffer work through `three` on both backends, which the spike did not try (section 3.5). | M | A group at half opacity shows no seam where two of its sprites overlap. A shader reads what was drawn before it. The water shader mirrors what stands above its line. A shape gives a sharp shadow where the picture of a sprite gives none. An occluder in a game with no look does nothing and gets a note of `automata check`. Each is equal on WebGPU and WebGL2 within the tolerance of section 3.10. A scene with none of the three gives the picture of A-25c. The root of `2d` and its `.d.ts` still name no file and no type of `three` (section 3.10). The frame budget of section 3.10 holds with one occluder. An independent visual review looks at one picture of each, and the owner sees them at Gate A. | Revert |

**Phase 4: ergonomics and Studio contracts**

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-26** Cameras and orthographic 3D | A-14, A-24d, A-25, A-25b, A-25c, A-25h, A-25k | Section 6.2: the rig, five modes, the five starting presets in `cameraPresets3D`, the kind `path3D` with the rail on it (from the draft `#396`), `cameras3D` format 3 with `turns` and `preset`, `cameraMatrices3D` and the new `projectWithDepth3D`, and `Projection` in every place of the table. The panes `plan` and orthographic `free` (section 5.8). The cascades, the clusters and the screen passes of the physical light under an orthographic camera, so that it lights a 2D stage too (section 3.6). Format 3 also holds the optional `body`, `aim` and `extensions` of a rig, so that the kind changes its format once. Until A-26b they draw nothing, and `automata check` says so in a note. The camera library itself is A-26b. | L | Orbit and shoulder journeys equal. Perspective frames equal, bit for bit. A rig from each preset gives the pose of its row. Each of the six request patterns of section 6.2 runs through `useCamera3D`, `releaseCamera3D` and `cameraRig3D` and gives the pose of the reference of 2026-12-20 at every tick. So does each one that is saved and loaded in the middle. No `sequence` file is read here. A box has the same size near and far in an orthographic view, in both looks and as a splat. So has a sprite, with each value of `billboard`. The lit 2D scene of A-25c draws under the physical light, and its `lowered` entry for `shading` is gone. A rig that names a `body`, an `aim` or an extension draws the pose of the simulation and gets the note. No package is added. | Revert, with camera files |
| **A-26b** The camera library behind one adapter | A-26 | Section 6.2 (A19). The plan audit split it out of A-26 by rule 9. `@pmndrs/klipp` 0.20.1 with the `math` it names, `[!]` for the version of `math`, behind the one adapter in `packages/3d/src/cameras/`: the two bodies, the two aims, `FollowZoomExtension`, `ConfinerExtension`, blends by priority, impulse and noise under `lessMotion`, and the collision arm and the wall fade through `addExtension`. A rig gets a part of the library only by naming it in `body`, `aim` or `extensions`. A rig that names none gets no part at all, and so no blend, no impulse and no noise of the library. One fixture rig that names a body, an aim and an extension. The test `CAM-2` leaves `packages/3d/tests/architecture.test.ts`, and the import test of section 6.2 takes its place. A line for each of the two packages in `THIRD_PARTY_NOTICES.md`, and the pins of section 8.6. | M | A rig that names no part of the library draws the pose of the simulation, bit for bit, so every frame of the corpus and each of the six request patterns of A-26 stays equal. That holds for a blend between two such rigs and for a shake of the feel table on one. Each part in the table of section 6.2 has a pose test against the saved values. Every pose test runs under the canary of `math` and under 0.2.0. The probe of the plan audit, 240 frames with one digest under both, does not stand in for that run, and the lockfile follows its result (section 8.6). A play with a body of the library, a shake and a blend is replayed, saved in the middle and rolled back eight ticks, and its state hash is equal each time, in V8 and in JavaScriptCore. At rest the drawn pose equals the saved one. Under `lessMotion` no impulse and no noise moves the picture. Only `packages/3d/src/cameras/` imports the library. The lockfile holds the versions of section 8.6, and the core entry is measured in the 3D starter. An independent visual review looks at the picture of the fixture rig, and the owner sees it at Gate A. | Revert, with the two packages. Every rig draws the saved pose again, and no file changes. |
| **A-26a** Sockets | A-26 | `BoneSocket3D`, section 6.3 | S | A sword stays in the hand through a walk, a jump and a load | Revert |
| **A-27** Scene Director | A-12, A-14a, A-25a, A-25b, A-25f, A-25g, A-26 | Section 12.1: `GameAction` and the built-in actions that the table gives to A-27, `sequence` format 3 with `block`, `sequence` and `parallel` steps, `until`, `maxTicks` and `skippable`, the two rules for protected steps, the skip prompt in `packages/extensions/src/features/ui-skip-hold/hold.ts:63-75` that asks about the running steps and not only the file, the condition `near` and `filter` on a sequence's triggers through `findSubject`, `placeSubject` for a `move` that is skipped, talks that can be skipped, saved step paths, `SequenceState` with `ConditionTrace`, camera steps in 2D and 3D, and the upgrade of old `sequence` files. The drafts `#400`, `#403` and `#407` are the source for the camera director, for giving the camera back, and for the runner. | L | A setpiece with an `if` inside a lane saves, reloads and goes on at the same step with an equal hash. A step put in front of it changes nothing. An old file with the six camera calls is upgraded with every field, replays, and gives the poses that A-26 tested. A `parallel` ends by `until`, by `maxTicks` and by its last lane, each with the same end result after a load. A skip takes only the part that may be skipped. A skip that is pressed before a `block` with `skippable: false` finishes what stands before it, begins nothing in it, and leaves its choice to the player. The same is tested in the branch that an `if` takes, in a `sequence` step, and in one lane of a `parallel` while the other lane finishes. A second skip after the `block` works. In a file that may not be skipped, `skippableRun` offers a skip inside a `block` and inside a `parallel` with `skippable: true`. In a file that may be skipped, it offers none during a step with `skippable: false`, and offers it again after. In each case it agrees with `skip`. A hold that is under way when a protected step begins skips nothing. A step with `skippable: false` inside a `parallel` with `until`, and inside one with `maxTicks`, is an error in `automata check` and in `build()`, also when an `if` or a `sequence` step brings it in. The same step after that `parallel` is accepted, and after an early end it is played in full. A skip and an early end while a talk is open each close it in the same tick, run what its lines still had to do, choose nothing, and go on, also for cards that lead in a circle. `near` with `player` holds in both starters with no line added to them. Plays that stop inside a sequence get new hashes, listed. | Revert, with its files. Saves made since cannot be read. |
| **A-27a** Game Director | A-27 | `director` with the five rules for its phases, the action `phase`, `worldState`, `mission`, `schedule`, `any`, `all` and `named` conditions, `filter` and `else` on a rule, and `RuleTrace` with one entry for each condition | L | A mission runs from file to end with no code. A new game starts in the first phase. Two phases whose lists begin to hold in one tick, a request by `phase` in the same tick, and a load in between each give the phase that the rules name. One test for each row of the table of parents checks the order of `leave` and `enter`. Renaming a quality's label changes no hash. The trace of a rule that did not fire names the condition that failed and the value it found. | Revert |
| **A-27b** Pacing and music | A-27a | `pacing`, the kind `music`, crossfade, and the action `music` with `fadeSeconds` and `resume` | M | Tension never flickers between two bands. The default crossfade sounds as today. A sequence fades to another music state, and with `resume` that one goes on where it stopped. | Revert |
| **A-27c** Buses as a file, and sounds from a pool | A-17a, A-27b | Section 12.1: the kind `audioBusLayout` with routing and gain, and `source` in the kind `sound` with `randomizer` and `playlist`, with their checks. | M | A game with no bus file gives equal samples to those before the unit, in an offline audio context. A sound on a new bus is turned by that bus and by `master`. A pool of four never plays one twice in a row, and a replay picks the same ones. No state hash changes. | Revert |
| **A-27d** Stems and music that keep time | A-27c | Section 12.1: the sources `synchronized` and `interactive`, and `tempo`, `transitions` and stingers in `music`, all on one player. | M | Two stems stay within one sample of each other for a minute in an offline audio context. A change `at: 'bar'` begins on the next bar and not before, and its stinger plays once. A file with no `tempo` sounds as in A-27b. No state hash changes. | Revert |
| **A-28** Animation states, markers, tags, effectors, mouth shapes | A-12, A-17, A-25a, A-25f, A-25g, A-25k, A-27a | Sections 7.2 and 12.4: `animation3D`, `animation2D`, the action `animation`, markers in 2D and 3D, `effector2D` and `effector3D` with the condition `inside`, `interact2D` and `interact3D` with the event `interacted`, named mouth shapes from text and from markers | L | Markers fire on the same ticks at 30, 60 and 144 drawn frames a second. One state file with the same names drives a 2D clip and a 3D clip. One `animation2D` file drives a `sprite2D` on the stage and a `sprite3D` in the world, with its markers on the same ticks. A rule with `who: "player"` starts a sequence when the player enters one zone, and not when a guard does or in another zone. This is tested in both starters, where the player is an object in `yard` and the guard an entity, and in a game where both are entities. The same holds for `interacted`. A load inside a zone fires nothing. The same text gives the same mouth cues on two machines. | Revert |
| **A-28a** Blend spaces, modifiers and tracks | A-17c, A-26, A-28 | Section 12.4: `blendSpaces` with `blendWeights3D`, the ordered `modifiers` with `twoBoneIK` on today's solver and the other types as checked data, and `propertyTracks` in `clip3D` and `clip2D`. | L | A figure with none of the three keeps its hash and its pictures. The shares of a blend space add up to 1 for every value, on a line and in a field. Two modifiers in one file run in the order of the file, and the other order gives another pose. For two that write one joint `automata check` writes a note with both names in the order in which they run, and no problem. A type that has no solver yet is a note with its milestone and moves nothing. A track gives equal values at 30, 60 and 144 drawn frames a second, after a seek and after a rollback. | Revert |
| **A-28b** Links and obstacles for walking | A-28 | Section 12.4: the components `navigationLink3D` and `navigationObstacle3D`, their three checks, and the links that the build step writes. With the owner's yes (`[!]` dependency: `navcat` 0.5.0 and `math` 0.2.0, which it depends on, both exact, in `build-3d` and outside its `/kinds` entry, section 8.6), the build step also writes a navigation mesh, in a file of its own, for an environment that asks for one. | M | Every bake digest equal, bit for bit, because no environment has a link and none asks for a mesh. An environment that asks gets its file, a path over two floors is complete, a goal that cannot be reached comes back as partial, and no byte of an existing output changes. A fixture with one link holds it in its built file. An end in the air is a problem that gives the distance. The lockfile holds `navcat` and `math` at one exact version each, both have their line in the notices, and `build-3d/kinds` imports neither. | Revert |
| **A-29** Meshes, images, rays, gizmos, picking | A-25, A-25d, A-25g, A-25k, A-25l, A-26, A-26a | Sections 6.1, 6.4 and 6.5, with `drawGizmo*2D` and `drawGizmo*3D`, `PlacedThing`, and a pick in each pane. A sprite is picked by its owner id, or by its quad where it writes none. `three-mesh-bvh` 0.10.1 for the mesh rays of `Picking` and of an editor, every tree built with `indirect: true` (`[!]` dependency, section 8.6). | M | Every line of the cheatsheet compiles. A pick matches the owner target on both backends, in both projections and in each pane. A pick on a blended and on a `raw` sprite finds its quad, on a 2D stage and in a 3D scene, and what stands nearer wins. A mesh ray with the tree gives the distance of the plain `rayMesh3D`. The index and the vertex data of a mesh have equal hashes before and after its tree is built. A search finds no use of the tree in a system, in `physics`, in `worlds` or in `build-3d`. | Revert |
| **A-30a** Time travel, test states, two clients | A-13b, A-19, A-25a, A-27a | Section 12.5: `TimeTravel` with a memento every 30 ticks for the last 600 and a new branch after going back, `createTimeTravel` in Node, `developModule()` with it, the kind `testState`, `automata play --state`, the check of old saves in `automata check`, and `previewRoom` with delay and loss from a seed | M | A seek equals a fresh replay to the same tick. A drag inside the last 600 ticks replays at most 29. Playing on from an earlier tick offers the old branch as a file. A save of an older version that no longer loads fails `automata check`. Two clients with the same seed for delay and loss end with one hash, twice. No time travel code in a build. | Revert |
| **A-30b** `Remote` | A-19, A-24f, A-25, A-27, A-27b, A-29, A-30a | Section 6.6: the token and the guard of A-24f in front of every method, the three transports, every method group but *Trying things out* and *Screens*, pictures as bytes, going through a sequence with marks (section 12.1), the three recorded commands in `developModule()`, `monitor` with the topic `develop.monitors`, and `window.__automata` as a client of the same handlers | L | Every one of its methods has a test in both starters. A value given to `monitor` reaches a listener, and a play with a listener and one without have one hash. Before any value is given, `plan.order` lists the game's channels in `monitors`, and `render.look` lists `lowered` and the declared `globalUniforms`. The same messages work over the Vite socket, over `postMessage` and in memory. A mark stops the game in the tick before its step. A play with a development command replays to an equal hash, and a production build refuses it. The browser journeys that use `window.__automata` pass unchanged. No bridge code in a build. A real call of the bridge with no token, or beyond the own machine with no session, is refused on each transport. `content.submit` is refused beyond the own machine until `--allow-writes` is given, and with it it is one transaction. | Revert |
| **A-30c** Previews and the screen check | A-17a, A-25a, A-27d, A-28, A-30b | Section 6.6: `feel.preview`, `sound.preview`, `sound.heard`, `sound.moveEar`, `animation.preview`, `access.preview` and `screens.check` with its nine checks | L | No preview changes the state, its hash or a file, and each one ends when the connection closes. The product of `why` is the loudness of each sound. `sound.preview` picks from a pool, drives stems by single or named quality, steps a playlist with `next`, plays a transition with its stinger once, and stops on `null`, all without changing any simulation hash. A fixture screen with one planted fault for each of the nine checks gives nine problems, and the shell's own screens are listed with what is found. | Revert |

**Phase 5: tools, host and the front door**

| Unit | Needs | Work | Size | Accepted when | Undo |
| --- | --- | --- | --- | --- | --- |
| **A-31** Tool modules, and making and deleting content | A-16, A-24f, A-30b | `ToolModule`, `automata.config.ts`, the open command list for the CLI and MCP. `BuildStep` with `outputs` and `builds` on a `ToolModule`, with the order of the modules of `automata.config.ts` and of the steps inside a module, the error for a ring of steps at the start, and the watcher that starts no step for its own `outputs`. `automata dev` and `automata check` run them here (A24). `automata export` runs them from A-31b on. The steps of extensions and their order come with A-32a, and this unit reads no `extension.json`. Section 7.3 (A20): `createContentOps` and `deleteContentOps` in `core`, the commands `automata create` and `automata delete` with the MCP tools `create_content` and `delete_content`, and `automata new system\|shader\|module` with the MCP tool `scaffold_code`. | L | The installed commands do not change. A new command appears in both without a restart. The round trip takes its kinds from the registry of a fixture project and not from the table of section 4.3. That is every registered kind, with the kind of the outside package of A-08a and one kind that the game defines. For each, `create` and then `delete` leave the folder equal, byte for byte, and the undo of each gives back the bytes from before. The test names what it leaves out, with the reason beside each, and fails on a registered kind that is neither tried nor named. Left out are `manifest`, which both commands write a line into, and `messages`, whose files come and go with a language. Both commands refuse those two. No test is asked of the rows of section 4.3 that are no kind of their own: the anatomy inside `sectors3D`, the components `light3D`, `area3D` and the gameplay tags, and the row for the kinds of a game. A kind with one fixed path, such as `pipelines`, `feel` and `audioBusLayout`, is tried in a project that lacks its file, and a second `create` is refused as an id that is taken. `delete` refuses a file that another names and lists each edge. The CLI, the MCP tool and a direct call of the two functions give equal ops. What `automata new` writes compiles in both starters and passes `automata check`, and a second run writes over nothing. The halves of test 9 of section 7.4 for `dev` and `check`: the step runs in full before `automata check`, runs again under `automata dev` when a watched file changes, does not run again for a write into its own `outputs`, and two full runs write equal bytes. The steps of two modules of `automata.config.ts` run in the order in which the file lists them, and the steps of one module in the order of `builds`. A step whose `files` lie outside its `outputs` fails and names the file. A ring of steps is an error at the start that names them. A project with no build step runs `dev` and `check` as before. | Revert |
| **A-31a** `HostPort`, alone | A-25a | Section 11.3. `startGame(game, { host })`, storage, screen, lifecycle, haptics, `Start.owned` | L | Section 11.6, first list. The journeys for full screen, turning the device and saved videos pass unchanged. | Revert. Saves keep their keys. |
| **A-31c** Skins for panels and buttons | A-14a, A-30c | Section 4.3: `skins` in the kind `theme` with `NineSlice`, and `skin` on a panel and on a button of a `screen`, drawn with the border image of CSS. | M | A theme with no `skins` gives the screens of today, pixel for pixel. A skinned panel keeps its corners at three sizes and at a whole-number scale. A button shows each of its states. `screens.check` finds a text with too little contrast on a skin. An independent visual review looks at one skinned screen, and the owner sees it at Gate A. | Revert |
| **A-31b** Exports | A-14a, A-14c, A-16, A-19, A-31, A-31a | `ExportTarget`, the kind `export`, targets `web` and `itch`, `packZip` over `fflate` 0.8.4 with one fixed `mtime` made from local date parts and no Node import (`[!]` dependency, section 8.6), the trimmed `automata.json`, the MCP tool `export_game`, and `tags` on a target and in the export settings, with their overrides in the trimmed file. The check of `overrides` then also knows the tags of every target and the game's own. `automata export` runs the build steps of A-31 in full, in their order, before it reads the project (section 7.3). | L | Section 11.6, second list. The half of test 9 of section 7.4 for `export`: the build step of the outside package runs in full before an export, two exports hold equal bytes of what it wrote, and a project with no build step exports as before. An `itch` build holds the settings of `web` and then of `itch`, and no `debug` block. A tag of the game's own in `overrides` passes `automata check` when `config/export.json` lists it, and is a problem with the closest names when it does not. Two exports of one build give equal zip bytes, in Node and in Bun and under two time zones. | Revert |
| **A-32** Asset settings and budgets for each target | A-01c, A-17, A-17c, A-31b | Section 12.2, with the pixel-art check for pictures that have settings or no mark, and for pictures inside a `.glb`. The settings file holds the `uid` of its asset, and `boneMap`. | M | A re-import keeps every author setting. A model that was moved by hand is found by its digest and keeps its settings. A budget failure names the asset, the number and the limit. A picture with 2,000 colours and no mark is found, alone and inside a `.glb`. | Revert |
| **A-32a** Extension manifests | A-13b, A-14a, A-25, A-27, A-31b | Section 7.3: `extension.json`, found by itself, `offers` checked, `strip` and `refuse` with `extensionTargets`, and `extensions/index.ts` made with no Node import. The `tools` file of every extension that is on joins the tool modules of A-31, and the build steps of extensions run before those of `automata.config.ts`, in the topological order of `needs` in `ExtensionManifest` and then by id in alphabetical order, in the runs of A-31 and of A-31b. The two hooks of A24: `state` in `offers` for the stores that an extension keeps in the save, and `flags` of the file with the whole `PresentationFlag` of each, `presentationFlag`, `presentationFlagOn` for a `SimulationView` and for a `Renderer`, `presentationFlags` on `Module`, the field `flags` of `FilterAccess`, which `ScreenFilter.safe` gets, and the list in the settings of the shell. A store and a flag of an extension are named `<id>:<name>`, and `automata check` holds that. | L | Tests 5 to 7, 10 and 11 of section 7.4. `findSubject` finds `<id>:<name>.player` in the store of the outside package and `placeSubject` moves it, and a HUD item that shows `game.<id>:<name>.<field>` shows the value and paints again on a notice of the store. A name of an extension with a dot or with no colon is a problem with a fix. A flag whose entry in the file differs from what the module registers is a problem that names the field. An extension set to `strip` for one target is missing from that build and present in the other. **The order of the build steps of extensions.** Of two extensions with a build step, the one that the other names in `needs` runs first, whatever their ids are. Two with no order between them run by id, in alphabetical order. The steps of `automata.config.ts` run after both. The order is the same under `automata dev`, before `automata check` and before `automata export`, and a project with no such extension keeps the order of A-31. A game that registers no store of an extension and no flag keeps every state hash and every saved byte. | Revert |
| **A-32b** What an extension shows a tool | A-30b, A-31, A-32a | Sections 4.2, 6.6 and 7.3: `inspectorActions` and `monitors` in `extension.json` with their checks, `fieldActionOps`, and the command `automata press` for the CLI and MCP. | M | Test 8 of section 7.4. A press of a `set` button is one transaction that can be undone. A button with `tool` runs that command with the key and the path. A button that names no command, and a `monitor` call with a channel that the file does not list, are problems with a fix. The channels of an extension that is on are in `monitors` of `plan.order`. | Revert |
| **A-33** The whole outside package | A-01c, A-17d, A-20, A-25c, A-25d, A-25e, A-25l, A-28, A-31b, A-32a, A-32b | Section 7.4, all seams, with the three hooks of A24 | M | All eleven tests pass from packed tarballs, with test 9 whole: under `dev`, before `check` and before `export`. `automata export --help` lists its target. | Revert |
| **A-33a** Every example opens | A-30b, A-33 | The test `every-example-opens`, and one small scene file for each example that has no thing to move (section 7.4). `packages/sample-3d` is not touched. | M | All 17 projects pass the five steps of section 7.4. Every hash and picture equal. | Revert |
| **A-33b** Final names | A-33a | Section 8.1 (A21), by the move tool and one script, with no change of behaviour. Packages: `base-3d` to `base-figures`, `characters-3d` to `characters` and `build-3d` to `world-builder`, with their folders, imports, CI maps, templates, `modules.json`, the change log, the docs and the skills. Exports: every name that the rule of section 8.1 takes the `3D` from, by the list that the script writes and the reviewer reads. `tests/dimension-names.test.ts` in its new form. A name that a file, a save, a hash or a digest holds stays, and the unit lists each. | L | The corpus is equal: every state hash, frame hash and bake digest. The move proof passes. A search finds none of the three old package names outside history documents, the change log and the list of names that are data (section 8.1). It fails on an old name in a line that the list does not hold, and the list starts with the `licence` line of the two figure templates. `dimension-names` fails on a planted `3D` name with no 2D form, and on a planted bare name in `2d` that has a 3D form. Both projects of `tests/consumers/` build with the new names. | Revert the one commit |
| **A-34** Open-source front door | A-01c, A-13b, A-18a, A-20, A-25c, A-25d, A-25e, A-25i, A-25l, A-27b, A-27d, A-28, A-28a, A-28b, A-30c, A-31c, A-32, A-33a, A-33b | Sections 9.2 and 9.3, with the route for a pull request from a fork, and the boundary test of 9.5 | L | Every code block compiles. The boundary test fails on a planted analytics import. `private-names` still fails on a fork, and its message names the route. | Revert |
| **A-35** Canonical skills and agent docs | A-01c, A-13b, A-20, A-25c, A-25d, A-25e, A-25l, A-28, A-31, A-33b, A-34 | Section 9.4, with `author-2d-scene` and `make-pixel-art`. The skills teach `create_content`, `delete_content`, `edit`, `rename`, `press` and `scaffold_code` as the default way to work (A20), show game state in the stores of A-13b (A18) and use the final names of A-33b (A21). `find-an-example` stays pinned until M5. | M | Drift test passes. A fresh agent makes a 2D and a 3D game from the starter using only the packed docs, and one lit 2D scene that passes its own look round. On the way it makes and deletes a content file and adds a system with the commands of A-31 alone. | Revert |

**`[!]` Gate A closes the spec, and it is the one gate for the owner.** The three waits of phase 3 come before it (section 10.6). The work of M4 starts only after a yes. The packet holds:

1. The whole browser suite on `main`, the corpus with every approved change, and the tables of times.
2. A hard, independent review of the public API list.
3. The new pictures with their reviews: the pixel art of A-01c, both starters of A-13a, the CRT and LCD stills of A-25 at desktop and phone size, the lit 2D picture of A-25c, the HD-2D picture of A-25k, the three 2D pictures of A-25i, the picture of the fixture rig of A-26b, which parts of `@pmndrs/klipp` draw, and the skinned screen of A-31c. Each was a provisional yes until now. If the owner says no to one, it is mended before M4.
4. The pictures that rule P3 recorded again: every 2D frame that A-22 changed and every 3D frame of A-24d, each beside its approved picture and their difference, with the reviews. The owner signs each one or sends it back. Any that the owner signed earlier is listed as signed. With them the two spike reports of section 3.11, the sizes of one 2D and one 3D game before and after, and the list of every outside package that was added, with its version and the owner's yes (section 8.6).
5. The phone numbers of the `three` spike, A-25c and Gate 2, measured by the owner, or the page that measures them, ready to open. Until they are there, each report says `Real-device performance not measured`.
6. The commit of A-01c that takes `playwright-core` out of `art`, as a record. The owner approved it beforehand on 2026-12-22 (section 9.6).
7. Both starters, `sample-3d` and three examples to play, on a computer and on a phone.
8. The list of `tests/gate-a-shims.test.ts`, which is what M4A.0 deletes first, and the notes of `automata check` for each contract of A13 that moves nothing yet, with its milestone.
9. The record of the renderer from A-21: the owner's answer to the `K16` question with the recorded list of extensions, the results of the spike's checks on each reference setup, and Safari's result or the words `Safari not measured`.
10. The way back. For the move of 2D (A-22) and for the move of 3D (A-24d): the merge commit that takes it back, what comes back with it, and which later units would have to be taken back first. Each repair that the owner asked for under rule P3 is listed with the unit it counts under.
11. The record of the second amendment of 2026-12-24. Both starters as A-13b wrote them, with the list of games that still use the plain `shared` (A18). The versions of `@pmndrs/klipp` and of `math` in the lockfile, with the owner's answer on `math` (A19). The list of names that A-33b changed, and the list of names that stayed because they are data (A21).
12. The record of the fourth part of that day (A23). The size of the 2D starter and of one 2D game with physics, before and after A-25d. The files that still say `fixed` or `dynamic`, each with the digest that covers it. The 3D movement hashes before and after A-25l, and the hash of one recorded 2D run in Node, Chromium and WebKit.
13. The record of the sixth part of that day (A24). `uqr` with its version, its licence and the owner's yes. One run of `automata dev --tunnel` on the phone that the owner names, with the backend and the frame times that the terminal printed, or the words `Real-device performance not measured`. The three hooks of phase 5, each with its test in the outside package. The list of what M4A and M4B take upstream and of the three things that stay outside (section 10.5).

**Total: 92 units and three gates.** The amendment of 2026-12-23 changed the work of phase 3. Its audit then split two units that had grown past L, which added three: A-21b, A-21c and A-24d. The amendment of 2026-12-24 (A17) added three more, A-24e, A-25j and A-25k, and gave A-25c other work under its old id. The second amendment of that day (A18 to A22) added two, A-13b and A-33b, and gave A-26, A-31 and A-35 more work under their ids. The plan audit of that day then split the adapter of the camera library out of A-26, which added one, A-26b, and it sized A-13b as L. The fourth part of that day (A23) gave A-25d other work under its old id, sized it L, and made the character controller a unit of its own, A-25l, which added one. The sixth part of that day (A24) added one, A-24f, and gave A-31, A-32a and A-33 one small piece of work each under their ids. The plan audit of the sixth part added none. It gave A-30b one more need, A-24f, and it moved the `export` half of test 9 from A-31 to A-31b. Four adapter units follow outside the refactor and need their own approval:

| Unit | Work |
| --- | --- |
| **X-1** `ruken` | Package, bundle and policy check, sandboxed host bridge |
| **X-2** `wavedash` | Web bundle, manifest, platform host bridge |
| **X-3** `desktop` | Tauri v2 wrapper, native saves, controller, fullscreen, development signing |
| **X-4** `mobile` | Capacitor wrapper, safe areas, haptics, offline bundle, emulator checks |

### 10.3 Whole-spec acceptance

1. A search of the packages for the core functions `context`, `provide` and `partOf`, and for `openStage3D`, `framePipeline3D`, `FramePipeline3D`, `run3D`, `bothLooks` and `studioShell`, finds nothing outside history documents.
2. Every state hash in the A-01 corpus is equal, except where a unit lists an approved change with its reason. These units may: A-13a (the two starters), A-25a (frames where two shakes met in one tick) and A-27 (plays that stop inside a sequence). Every frame hash equals the newest record. A record changes only in those three units, for the frames that they name, and in A-22 and A-24d by rule P3, where each changed picture has its review and the owner's signature. A repair that the owner asked for counts under the unit that recorded the picture (rule P3, part 4). **Every bake digest is equal, with no exception.** Section 1.3 says what it covers and which units may change a stamp.
3. No example has a tick or a frame more than 10% slower than in A-01, unless the work paused for it and the owner accepted it.
4. Every content kind in section 4.3 loads, edits, undoes, saves and replays through code, JSON, the CLI and a `SyncPort`, with one content hash.
5. The 2D and the 3D starter share one shape, and a person who has never seen the framework can say what each line does.
6. An external package adds one of every seam with no change to this repository.
7. Every starter and example passes the five steps of section 7.4.
8. `automata export web` and `automata export itch` make builds that start, save, reload and replay to the recorded hash.
9. Every package in the repository is MIT, and `tests/licences.test.ts` proves it.
10. The browser journeys of row `14-api` pass as they were recorded.
11. No editor interface code, billing, telemetry, account, store credential, Tauri or Capacitor dependency is in the repository. The boundary test passes.
12. The duplicate test's allow-list is empty, or each line left has a reason that the independent reviewer accepted. The owner gets the list at Gate A.
13. The same feel table drives a 2D and a 3D game.
14. No public type uses `any`. No code names a base figure outside `base-3d`, which is `base-figures` from A-33b, and fixtures.
15. Every merged unit has a completed review checklist from an independent reviewer.
16. Every row of the table in section 12.11 that names a unit is done, and a test in that unit shows it.
17. A search of the packages finds no `RetroLook3D`, no `PhysicalLook3D` and no error that refuses a look setting because of another one. `tests/gate-a-shims.test.ts` lists exactly the four shims of section 5.6, and no content file outside the presets and the fixtures of A-01 uses one.
18. Every content file with an envelope holds a `uid`, every manifest row holds the `uid` of its file, and `automata check` is clean on every starter and example. One transaction mends each row of the table of repairs in section 4.11.
19. A search of the packages finds no `pixi.js`, no file of the old GPU layer and no shader text in WGSL or GLSL. The lockfile holds one version of `three`. Each outside package that was added has the exact version of section 8.6, its line in the notices and the owner's yes.
20. One batch draws every sprite. A search of the packages finds one module that builds the quad of a sprite, in `core/render`. `packages/2d` imports no file of `packages/3d`, and `packages/3d` none of `packages/2d`.
21. Each of `lit`, `unlit` and `raw` has a picture test on a mesh, on a figure and on a sprite, on both backends. Every material file and every scene that names no `shading` draws the frame of the newest record.
22. The search of section 3.10 rejects every name that A17 withdrew, with only the [A26](#a26-radial-lights-and-grounded-sprite-shadows) exceptions after Gate A. A 2D game that lights nothing holds no shader of a look in its bundle.
23. A search of the packages and the templates finds no call of `atom`, `map`, `deepMap` or `computed` at module level that holds game state. What it does find is on the short list of `tests/no-ambient-state.test.ts`, which names `players` in `packages/shell/src/theme/default.ts` and holds nothing that reaches a state, a save or a hash. No file imports `deepMap` from `nanostores`. Both starters hold their state in stores of the simulation, and their state hashes equal the record of A-13a. A listener hears no value inside a tick, a load, a rollback or a replay. A thing in a store is drawn halfway at `tickProgress` 0.5, in 2D and in 3D, and `player` is `yard.player` in both starters.
24. Only `packages/3d/src/cameras/` imports `@pmndrs/klipp`. A rig that names no part of it draws the pose of the simulation, bit for bit, and a play that uses it has equal state hashes in V8 and in JavaScriptCore.
25. `automata create` and `automata delete` work on every content kind of section 4.3 and on a kind of an outside package, through the CLI and through MCP, each with one undo.
26. A search of the packages finds none of `base-3d`, `characters-3d` and `build-3d` outside history documents, the change log and the list of names that are data, which holds each such line with its reason (section 8.1). `tests/dimension-names.test.ts` passes in the form of section 8.1.
27. Only files that the entry `@automataframework/physics/2d` reaches import `@dimforge/rapier2d-deterministic-compat`, and the lockfile holds it at exactly 0.21.0. A 2D game that imports no physics holds no file of Rapier. A bundle of the entry alone holds no module of `three`, of `@automataframework/3d` or of the 3D build of Rapier. The 2D starter with the entry added holds no module of `@automataframework/3d` and of the 3D build, and the `three` modules that it held without the entry. `packages/2d` and `packages/3d` import no file of `packages/physics`, and `packages/physics` takes types alone from `packages/2d`.
28. A body is `static`, `rigidbody` or `kinematic` in 2D and in 3D, and a kinematic body is moved by a velocity and to a place in both. A search of the packages finds no `fixed` and no `dynamic` as the type of a body outside the version step, its tests and the files on the list of names that are data.
29. One character controller moves a character in 2D and in 3D. A search of the packages finds one function for the jump timing, in `core`, and none of `PlatformerSettings2D`, `PlatformerBody2D`, `PlatformerInput2D`, `MovingPlatform2D`, `createPlatformer2D` and `movePlatformer2D`. Every 3D movement hash of A-01 is equal.

### 10.4 Risk and trade-off register

Written for the hard audit. *Chance* and *harm* are judgments.

| Id | Risk | Chance | Harm | Answer | How the audit can break it |
| --- | --- | --- | --- | --- | --- |
| K-01 | **The spec is long.** 92 units delay the visible roadmap. | High | High | No unit is larger than L, each is useful alone, and each can be taken back. After Gate 1 and after Gate 2 the work can stop with one finished runtime or one finished renderer. | Name the units that the 3D work of M4 truly needs. If phases 2 to 5 are not needed first, the order is wrong. |
| K-02 | **A-06 touches every game at once.** | High | High | It is done by the migration tool only, changes no hash, and makes nothing nicer. The reviewer runs the tool again and compares. | Run the tool on one example now and count the edits it cannot make |
| K-03 | **Hidden order changes.** A hash moves because a system or an observer runs in another place. | Medium | High | A-01 records hashes per tick, so the first different tick is known | Find a game in the repository that the corpus does not cover |
| K-04 | **`sample-3d` is frozen until `R5-7`**, but deleting `openStage3D` breaks it. | Certain | Low | Closed by A10.1. One mechanical commit in each of A-06 to A-10, with its 91 recorded hashes equal and no content, art or gameplay change. | Find a line in those commits that is not an API change |
| K-05 | **Two light models in one type.** The `retro` and `physical` blocks may become two materials with one name. | Medium | Medium | Overrides are allowed only where a frame would change. A-24 reports how many remain. They are shims with an end: a test lists them, and M4A.0 deletes them with the two texture generators (A12, section 5.6). | If more than half of the materials need an override, unification has failed |
| K-06 | **WebGPU-only Modern** leaves some players on Low. | Medium | Medium | Low and Vintage run everywhere. The setting says why. This is already the behaviour of `modernTier3D`. One TSL source could now build more for WebGL2, and M4A.0 asks again with phone numbers (A14). | Test the fallback after a lost device, which has little coverage |
| K-07 | **Generated shader modules in Git** are noise and can go stale. | None | None | *Closed by A14.* There is no generator. A TSL module is TypeScript, and that is the import form that works in Vite, Bun and Node with no build step. | Find a shader in the repository after A-24d that is not a TSL module |
| K-08 | **Zod metadata is lost** by a later method call. | Low | Medium | *Closed for the round trip:* one key, `x-automata`, survives `toJSONSchema` and `fromJSONSchema` in Zod 4.6.6 (measured). A regression test in A-14 holds it. A lint rule keeps `field` outermost. | Find a wrapper that the reader does not walk through |
| K-09 | **Structural schemas change approved error messages.** | Medium | Low | Message snapshots from A-01 | Look for messages that depend on the transform seeing the raw input |
| K-10 | **Two people edit one path** and must resolve it by hand. | Medium | Low | No silent loss is the chosen trade. Fields are small, so conflicts are rare. A conflict in one file does not hold up the rest. | Text fields. Two edits in one long string always conflict. There is no text merge. |
| K-11 | **An op log grows without limit.** | Low | Medium | Drag previews are not stored. A tile is one small entry. Compaction keeps ids. | Estimate the id table for a project with a million ops |
| K-12 | **Koota allows 16 worlds.** Test files and side-by-side replays can run out. | Low | Medium | A world is made on first use and freed by `using`. A list warns at 12 and names each holder at 16. | Run a replay of a replay inside a two-client preview |
| K-13 | **Cross-engine floating point.** A replay from one browser may differ in another. | Medium | Medium | Not claimed. Physics uses the deterministic build. | Decide whether the authoritative room or test states need a stronger promise |
| K-14 | **Browser tests run only on `main`,** so a broken frame is found after merge. | Medium | High | Affected shards run locally. The shader compile check (A10.2) stops a shader that does not compile. A shader that compiles and draws the wrong picture is still found late. The six 3D browser packages run on no CI machine at all until a GPU runner exists, so every 3D picture of phase 3 is proved on the author's machine and again at each gate. A-22 moves 2D first, because CI does test it. | Ask whether the unit author's machine is an acceptable gate. The check uses Chromium only. |
| K-15 | **A two-entry package shares internals.** `/vintage` and `/modern` may reach into each other. | Medium | Medium | Layer order, no import between looks, bundle test per look | Search for a type that only one look uses but sits in the core |
| K-16 | **Host storage is asynchronous and saves are synchronous.** A crash can lose the last write. | Medium | High | Write-behind plus `flush` on pause. The save screen says "saved" only after the host confirms. | Kill the page straight after a save on each host |
| K-17 | **`Remote` is a way in** for a page on another site. | Low | High | Development only, token and origin check on every transport, content writes off on the network by default | Try to connect from another origin, from a frame and from a phone |
| K-18 | **Renaming ids breaks code and saves.** | Medium | Medium | The command stops on code matches and prints the version step | Ids that code builds from parts, such as `'door-' + n`, are not found |
| K-19 | **Module moves conflict with open work.** | High | Medium | Moves run first and quickly, one package at a time, after RF-11 merges | List open pull requests on the day. The paused camera drafts will not rebase. Section 10.5 says which unit takes each one. |
| K-20 | **Directors overlap with rules and brains.** Two systems could own one fact. | Medium | Medium | One direction of control and one set of conditions and actions, section 12.1 | Find a mission in the existing content that needs both to write the same quality |
| K-21 | **Export limits are second-hand.** Host rules can change. | Medium | Low | Limits are data in the target, with the date they were read | Upload a real build before A-31b closes |
| K-22 | **The CRT method has an unclear licence.** | Low | Low | *Closed by the design:* the filter is written new from the published signal equations in section 5.7. No existing shader is a source. | Compare the finished shader with the known ones |
| K-23 | **`owner` ids stop at 65,535.** A dense built scene could pass that. | Low | Medium | Clear error at build time | Count owners in the largest baked environment |
| K-24 | **Beginner cost.** `simulation` and `renderer` add words to each call. | Certain | Low | The words say what the thing is. Samples name the game's own things first and use them on every line. | Give both starters to a new person and watch where they stop |
| K-25 | **The renderer question is open.** `@pixi/3d` may back the renderer, stay beside it, or fail. | None | None | *Closed by A14.* `@pixi/3d` failed in A-01b, and `three` passed its spike (section 3.11). What that leaves open is in K-46 to K-55. | Name a public type in section 5 that still speaks of PixiJS or of a GPU layer of the framework's own |
| K-26 | **2D grows into an art tool.** The reference project has far more than a package should hold. | High | Medium | Section 3.7 lists what stays out, section 3.10 sets a size limit, and a feature needs two finished examples first | Look for a field of `QuadOptions` or of `Plane2D` that only one picture needs |
| K-27 | **Hitstop splits time into two clocks.** Code that reads `state.tick` runs on during a freeze. | Low | Medium | Section 2.14 lists every reader and its clock. `tests/tick-readers.test.ts` fails on a new one. | Find a reader that the table does not name |
| K-28 | **The same-tick rule changes an existing game's shake.** | Medium | Low | A8.1 asks for it. A-25a lists each changed frame and the two tests it changes. | Find an example that depends on two shakes adding up |
| K-29 | **Joining copies changes the last digit of a result.** | Medium | High | Copies join only when the corpus is equal. A copy that rounds differently stays, with its reason. | Compare the seven smooth curves for input outside 0 to 1 |
| K-30 | **The review bar becomes a form that people tick.** | Medium | Medium | The reviewer answers alone, writes the two-sentence summary and does not see the author's answers first | Give one merged unit to a person outside the project and compare their summary |
| K-31 | **The new quantizer picks other colours** than the removed one. | Certain | Low | The four rules of section 9.6 hold for both. The change of the quantizer was approved on 2026-12-22, an independent visual review compares both results before A-01c merges, and the owner sees them at Gate A. | Clean the hardest stored picture with both and compare them at full size |
| K-32 | **Shared grid code in the MIT source may come from elsewhere.** | Low | High | A-01c lists the origin and licence of each ported function in `SOURCE.md`. What has no clear origin is written new. | Read the history of the grid finder in the source project |
| K-33 | **A bake changes by accident** during the refactor. | Medium | High | Every bake digest is in the corpus and no unit may change one (section 1.3 says what it covers). The new garment rules wait for M4, and so do every new encoder, simplifier and baker (A15). | Name a unit whose work reaches the bakers: A-04, A-05a, A-14 to A-14b, A-17, A-17a, A-17c, A-17d and A-28b do |
| K-34 | **A measured landmark is wrong** on an unusual head. | Medium | Low | `validate-template` prints the measured values and draws them, and the file may overrule each one | Give it a figure with a hat or a long nose |
| K-35 | **Smooth motion shows the game up to one tick late.** | Certain | Low | At most 16.7 milliseconds. Input is still read on the next tick. | Play the platformer on a 120 Hz screen with it on and off |
| K-36 | **An extension runs with full trust.** | Medium | Medium | Reading its manifest runs nothing. A registry package is off until the project names it. | Install a package with a manifest and check that nothing of it runs |
| K-37 | **A new picture is merged before the owner has seen it.** | Medium | Medium | Only eight units make a new one, A-01c, A-13a, A-25, A-25c, A-25i, A-25k, A-26b and A-31c, and each is off by default, in a starter, in an example or in a fixture. Two more, A-22 and A-24d, record existing pictures again under rule P3, and there the approved picture stays beside the new record until the owner signs. An independent visual review looks at each before the merge. Gate A can still say no, and each unit can be taken back alone. | Find a unit that changes an existing picture and does not say so in its row |
| K-38 | **The development tools are three units, and `Remote` is the largest.** The table in 6.6 is long. | Medium | Medium | Time travel, the bridge and the previews are A-30a, A-30b and A-30c. None is larger than L, and each works without the next. The methods are thin and call what earlier units made. | Count the methods of A-30b that hold logic of their own |
| K-39 | **An old client meets a new room.** The protocol changes twice, in A-18 and in A-25a. | Low | Medium | The room checks the number first and refuses with a clear sentence. Client and room go out together. | Join a room of protocol 3 with a client from before A-18 |
| K-40 | **A new Chromium changes every frame hash.** | Medium | Medium | The version is pinned with Playwright. An update is a pull request of its own that records again and changes nothing else (rule 3). The same holds for a new `three`. | Look for a frame test that starts a browser with other options |
| K-41 | **A contract arrives before what moves by it.** A file may hold a modifier, a link or a blend that does nothing yet. | Certain | Medium | Each such contract stands in section 12.11 with its milestone, and `automata check` writes a note with that milestone for each use. The schema, the check and the data for an editor are real from the first day, so no file is migrated twice. | Find a contract of A13 in a file for which `automata check` is silent and nothing moves |
| K-42 | **A mix of settings gives a picture that nobody approved.** The flat look allows far more than the two presets. | High | Low | Only the presets are approved through Gate A, and section 5.1 says so. A mix draws, and the trace names what was left out. M4A.0 goes through the mixes. | Choose a mix whose graph is built and whose picture is plainly wrong, with no note |
| K-43 | **Two files end up with one `uid`,** by a copy, by a merge in Git, or because two ids hash to one value. | Medium | Medium | `checkProject` reports it with both keys, and `repairOps` gives the copy a new one. When a row names each of the two, the key that sorts first keeps its `uid` and its id. The other gets a `newUid` and, if its id is taken too, the first free id of a fixed series, in the file and in its row (section 4.11). `newUid` takes the next of a fixed series when the first is taken. An export does not start while one is there twice. | Merge two branches that each added a file with one kind and one id |
| K-44 | **More units.** A12 and A13 add thirteen units to a spec that K-01 already calls long. | Certain | Medium | None is larger than L, eleven of the thirteen are M or S, and none changes an approved frame, hash or digest. Each makes a contract that M4A, M4B or Automata Studio would otherwise change later, with a second migration of every file. | Name one of the thirteen that no later milestone reads |
| K-45 | **A preset that changes later changes old files,** because a file leaves out what equals a default. | Low | Medium | A changed preset is a format change with an upgrade that writes the old values down (section 4.5), and a schema snapshot test catches it. Camera presets are copied into the file and have no such tie. | Change one number of `qualityPresets3D` and look for a file whose picture moves with no upgrade |
| K-46 | **3D is built beside the old renderer for six units.** A-21, A-21b, A-21c, A-22a, A-23 and A-24 make code that no game draws with until A-24d. It can drift from what the old pipeline does. | Medium | High | Each of the six proves its part against a TypeScript reference on both backends, and the node names against the recording of A-01. A-24a proves the files on the old renderer, bit for bit, and gives the new nodes the same numbers. A-24d is the one unit where everything meets. It does nothing else, and it can be taken back whole, the old GPU layer included. | Find a pass whose fixture passes and whose picture in a real scene is wrong |
| K-47 | **The spike ran on one Windows computer.** Linux with SwiftShader is the reference setup, and Safari with WebGPU was not tried. | Medium | High | A-21 runs the spike's image checks on the reference setups before one shader is ported. A blocker in `WebGPURenderer` alone goes back to the owner. | Open the spike's page in Safari on a Mac and on a phone |
| K-48 | **`three` changes names between releases,** and it is the whole GPU layer now. `PostProcessing` was renamed in r183, and `trackTimestamp` was removed in r188. | High | Medium | One exact version in every package, held by a test. An upgrade is a pull request of its own that records again. Only `core/render`, the stage of `2d`, the graph of `3d` and the TSL modules touch the library. | Count the files outside those four places that import `three` |
| K-49 | **A 3D game downloads at least 124 KB more,** and the frame time on a phone is not measured. | Certain | Medium | Named imports only, and a bundle test from A-22 on. The phone is measured at Gate 2 and signed at Gate A. The classic renderer is never shipped beside the other. | Build the 3D starter before and after A-24d and compare |
| K-50 | **A-21 and A-24a were past L, and the audit of the amendment split them.** A-21 still holds the render owner, the tools and the shared shaders. A-24d still moves three looks at once. | Medium | Medium | Rule 9 splits a unit before review. A-21 can give the shared shaders to a unit of their own. A-24d cannot split by look, because the looks share a canvas. So its parts are built and proved in the units before it, its files are proved in A-24a, and it does the move alone. A further split adds a letter to a unit name and changes the count of 84. | Size the TSL port of `modern` alone |
| K-51 | **A picture of the swap differs for a reason that nobody can name.** One level of rounding is expected: AMD hardware differed from the TypeScript reference in up to 24,774 of 230,400 bytes, always by one level. | Medium | Medium | Rule P3 accepts only a difference that the renderer explains, and anything else is a defect of the unit. The record is made on SwiftShader, where the spike saw at most 19 bytes differ. | Find a changed frame whose difference picture shows a shape |
| K-52 | **An outside package feeds a hash by accident.** A path of `navcat`, a spring bone or an IK solver may give other bits in another engine. | Medium | High | Rule 3 of section 8.6. An import test, added with the first such package, fails when a system or a simulation file imports one. A crowd is never state. | Import `navcat` in an `onTick` system and see which test fails |
| K-53 | **The swap makes a frame slower.** The spike found no difference on a desktop, where frame pacing set every median, and measured no phone. | Medium | Medium | Rule 3 compares times in A-22 and in A-24d like in every unit, and more than 10% pauses the work. The script of a frame took about 0.9 ms in the spike. | Measure the 3D starter on a phone before and after A-24d |
| K-54 | **The library asks WebGL2 for extensions, and `K16` allows none.** The backend of `three` asks for twelve when it starts. | Certain | High | The owner answers in A-21, before anything merges (section 5.3). After a yes the framework's own code still asks for none but `WEBGL_lose_context`, the library's names are a recorded list that a test holds, and the fixtures also draw with every name answered by `null`. | Hide every extension from the library and compare each picture of the corpus |
| K-55 | **Phase 3 waits for the owner three times before Gate A:** for the dependency, for the `K16` answer, and for the 3D record of A-24d. | Medium | Medium | Each question is put as early as its unit can put it, with everything the owner needs to answer in one reading. Phase 2 goes on at each. A-24e, A-25 and A-24c need A-24d alone, so their work is prepared while A-24b waits, and merges after it. | Count the days between each question and its answer |
| K-56 | **A lit 2D game ships the 3D package.** The light of a sprite is the light of a look, so such a game loads `3d` and one look. | Certain | Low | A game that lights nothing names no look and ships none, and a bundle test holds that. The lit example records its size in A-25c. One light model is what the owner chose over a second, smaller one (A17). | Measure the bundle of the lit 2D example against that of the 2D starter |
| K-57 | **A stage beside a look changes its picture at A-25c.** Its cards were drawn by rule S29, which is `raw`, and they are `unlit` from that unit on. | Low | Medium | No approved picture holds a stage beside a look. The fixtures say `raw`, `module2D({ shading: 'raw' })` gives the old draw back in one line, and the change log names it. | Search the examples for a game with both modules |
| K-58 | **The physical light draws no 2D stage before A-26.** Its cascades and its screen passes know no orthographic camera until then. | Certain | Low | The retro light draws lit 2D from A-25c on, and it is the light for a phone. Under the physical light a `lit` sprite of the stage is `unlit` until A-26, and `lowered` says so. The haze of the retro light reads the view depth under an orthographic camera from A-25c on, because the distance from an eye means nothing there (section 3.6). | Find the `lowered` entry for `shading` after A-26 |
| K-59 | **A-24e touches every forward program right after the record of A-24d.** A feature that is off must add no text. | Medium | High | The unit merges only with equal program hashes and equal frames for the whole record, and only after the owner has signed that record. | Compare `shaders.snap` before and after the unit |
| K-60 | **A store listener reaches the simulation.** Nano Stores call a listener at once on a write, and a listener that writes game state would make the result depend on who listens. | Medium | High | Rule S32, points 4 and 5. A write marks and calls nobody, notices go out after the frame, and a lint rule with a development check rejects `listen` and `subscribe` in a system. A-13b replays the corpus with a listener on every store and with none, and the hashes are equal. | Subscribe to a store in an `onTick` system and see which check fails. Then roll back eight ticks and count what a HUD listener hears. |
| K-61 | **Two forms of game state stand side by side until M5.** The starters and the skills use stores, and the other games in the repository still use a plain `shared`. | Certain | Medium | It is one state model, `state.game` as plain JSON, with two ways to write it. The owner chose the order (A18): a public example moves when M5 makes it again, and the plain form goes with the last one. Gate A gets the list of games that still use it. | Find a guide or a skill that teaches the plain form after A-13b |
| K-62 | **The camera library is young, and the drawn camera may differ from the saved one.** `@pmndrs/klipp` is below 1.0 with a canary on most days, it uses the engine's own trigonometry, and a damped body trails the saved yaw that a stick turns by. | Medium | Medium | The exact pin, one adapter and one import test. The simulation half stays the framework's own sums, so no hash can move. A rig that names no part of the library draws the saved pose, and the two are equal at rest. If the library is dropped, each rig draws the saved pose again and no file changes. | Play a rig with a damped body, push the stick while the camera turns, and say whether the direction feels wrong |
| K-63 | **Two packages name two versions of `math`.** `@pmndrs/klipp` names one exact canary, and `navcat` names `^0.2.0`. | Certain | Low | Section 8.6. A-26b tries one version for both under an override and compares every pose. If that fails, the lockfile holds exactly two, each exact and each in the notices, and a test names the pair. Neither feeds a hash. | Read the lockfile after A-28b and count the versions of `math` |
| K-64 | **The rename of A-33b is wide, and a name may be data.** A package name or an export is in imports, CI maps, templates, docs and skills, and a kind name is in files and in each `uid`. | Medium | High | One mechanical unit by the move tool and one script, placed after every other code unit and before the front door. A name that a file, a save, a hash or a digest holds stays as it is, and the unit lists it. The whole corpus is equal. | Find a renamed export that a content file, a save or a bake stamp also holds |
| K-65 | **`delete_content` removes a file that something outside the graph still names.** A TypeScript file can name a content id in a string that no reference field declares. | Low | Medium | Deleting is one transaction with its inverse, so one undo gives back equal bytes. `automata check` and the game's own check of references run after it. A-31 lists what the graph cannot see. | Name a content id in a system by a plain string, delete the file, and see what reports it |
| K-66 | **A-31 took on more work under an old id.** It grew from M to L. A-26 did the same, and the plan audit split its adapter off as A-26b. A-13b grew from M to L when the audit added smooth motion and the lookup of names to it. Since A24, A-31 also holds the build steps of a `ToolModule`, and A-32a, which is L, holds the saved state and the presentation flags of an extension, with the order of the build steps of extensions. | Medium | Medium | Rule 9 splits a unit before review. The three commands of A-31 can be a unit of their own, and so can the two lookups of A-13b. If A-31 or A-32a grows past L when its implementation plan is written, rule 9 splits the new hooks off as a sibling unit, in place, right after the unit that they leave. Each split keeps the order of the rows. | Size A-31, A-32a and A-13b when their plans are written |
| K-67 | **The opt-in WebAssembly reaches a game that did not ask for it.** One package holds two builds of Rapier. One shared file that imports a build would put it into every game that imports the other entry. | Medium | Medium | Rule S33, points 2 and 3. Two boundary tests and a bundle test hold it, and the 2D starter is measured in A-25d. The package names both builds, `3d` and, for types alone, `2d` in its `package.json`, so an install puts them on disk and no bundle holds what its game did not import. | Import the root entry from a file of the `/2d` entry and see which test fails |
| K-68 | **The new words for a body move a hash or a digest.** `fixed` and `dynamic` stand in scene files, in the environment that `worlds` compiles and in fixtures. | Low | High | The word is in no save, and Rapier gets the same body in the same order. A file whose bytes a digest covers keeps its word through Gate A and is read through the version step. A-25d merges only with the whole corpus equal. | Change one scene file of an example to `static` and compare its state hashes and every bake digest |
| K-69 | **The 2D build gives other bits in another engine.** Section 1.4 makes no promise across engines, and section 3.10 asks one hash of a 2D run in three. | Low | Medium | It is the deterministic build, and outside it the controller uses plain arithmetic and the trigonometry of `core/numbers`. A-25d records one run in Node, Chromium and WebKit before A-25l builds on it. If they differ, the promise for 2D becomes that of section 1.4, and the owner hears it at once. | Replay one recorded run of crates in WebKit and compare its hash |
| K-70 | **A spring feels soft in a pixel-art platformer.** The capsule hovers, where a mover on boxes stops dead. | Medium | Medium | The side-view default has a damping ratio of 1 and a small tolerance, so it settles with no bounce. A game draws the feet at the ground that the rays found. The forgiveness is the function of before. The public 2D sample game is the proof in play (A22). One controller is what the owner chose over two (A23). | Land from three heights with the default file and say whether the feet bob |
| K-71 | **A-25d and A-25l are both L.** A-25d got an adapter for a second engine and a change of every 3D body under its old id. | Medium | Medium | Rule 9 splits a unit before review. The body words with `movedBy` can be a unit of their own, and so can the mode `topDown`. Each split keeps the order of the rows. | Size both when their plans are written |
| K-72 | **One-way floors and crushing are rules of the controller.** Rapier has neither, and a hook into its solver would be one more thing to keep deterministic. | Medium | Low | A one-way floor is a matter of the rays of the capsule and of plain arithmetic, and its timer is saved with the capsule. A `rigidbody` that is no character meets such a floor as a floor from both sides, and the guide says so. | Throw a crate up through a one-way floor |
| K-73 | **A tunnel puts a development server on the internet.** Its address is open to anyone who learns it, and the bridge behind it can change content. | Medium | High | Section 6.7. The address is random and ends with the command. Every start makes a new token, a call without it is refused, and content writes are off unless `--allow-writes` is given. Only `--tunnel` or the key `t` starts the program. | Call the bridge through the tunnel with no token, and with the token of an earlier start |
| K-74 | **A chain of joints is no cloth.** It swings well, and a wide skirt or a flag folds in ways that a chain cannot show. | Medium | Medium | The sheet of cloth as a compute pass covers wide pieces on WebGPU, and chains are the fallback. Both are presentation, so a change of either moves no hash. The owner sees the outfits of the repository in motion before the old solver is deleted (section 8.6). | Put a long cape and a wide skirt on a running figure at the `low` level and look at the folds |
| K-75 | **A hook is made before anything large uses it.** The three hooks of A24 are shaped by what M4 is expected to need. | Medium | Medium | Each is small, additive and absent by default, and the outside package of section 7.4 uses each. The cloth extension of M4A.1 is the second user. A hook that proves wrong is changed during the preview line, with a change-log entry (section 7.5). | Write the cloth extension on paper against the three hooks and name what is missing |

### 10.5 Order of the whole roadmap, and hand-off

The owner fixed this order (Q1). Work goes straight from the approved specs into M1.

| Step | What | In this spec |
| --- | --- | --- |
| M1 | Phase 0: behaviour locked, files moved, one engine core behind the old calls | Yes |
| M2 | Phases 1 and 2: one runtime, then content. Gate 1 lies between them. | Yes |
| M3a | Phases 3 and 3b: the one `three` renderer for 2D and 3D (A14), then feel, sprites and lit 2D. Gate 2 lies between them. | Yes |
| M3b | Phases 4 and 5: directors, Studio contracts, tools and the front door | Yes, ends with `[!]` Gate A |
| M4 | All of 3D is finished, in two parts, M4A and M4B | No |
| After M4B.8c | Stop for the owner's review. Once the owner approves the `20-q` mockup for the skip prompt and hold ring, finish the Cutscenes & skip UI and polish. Then run the final beautify pass (owner decision, 2026-12-27). | No |
| M5.0 | The owner publishes the packages to npm for the first time. | No |
| M5 | Rebuild the 2D and 3D examples in all six languages (A22) and build the local-first Automata Studio. | No |
| M6 | The owner's 3D sample game remake, in `packages/sample-3d`, and the public 2D sample game beside it (A22) | No |
| M7 | The remaining export targets. Shop work is private content in its own repository. | X-1 to X-4 only |
| M8 | Cloud collaboration | No |

| Next work | What it gets | What it must not redo |
| --- | --- | --- |
| M3b, the shell sweep before Gate A | `direction` in the manifest and `dir` on the page (A-14c). The sweep moves every screen from left and right to start and end, and tests each in one language that is written from right to left. It runs with the other shell follow-ups of the roadmap. | A second set of screens |
| M4A.0, straight after Gate A | The flat `look3D`, the one `material3D`, the shim test, and the trace that names what a mix left out. It deletes the four shims of section 5.6 and the two texture generators, `material-shaders/material.ts` of Vintage and `material-settings/tiles.ts` of Modern, and gives both lights shared real texture files. It takes the hybrid screen out of the repository. It goes through the mixes of settings and records the pictures that the owner approves. All of it is done before Modern phases 2 to 8, before the examples are made again and before the publish of M5.0. **It is also the one place where the encoding of a bake changes (A15, A16):** `fflate` for the compression inside baked pictures, `meshoptimizer` in place of the simplifier, and any change to a PNG writer come together, so that the owner approves every new bake digest once. Each package is a `[!]` dependency of section 8.6. And it asks again, with phone numbers, whether the `modern` preset may draw more than `low` on WebGL2, now that one TSL source can build it. It also asks whether the grade of 3D becomes a node of its own (section 5.7). | A second look type, a second material, or a rule that forbids a pair of settings. A second change of bake encoding later. |
| M4A.0, upstream splats, surfaces and screen passes (A24) | The figure drawing of A-22a, the graph, `Material3D`, the shared texture files of the row above, the reserved `pixel` filter slot and `ScreenFilter`. *Splats:* guards that keep the projection of a splat steady. A splat at the near plane or behind the camera is culled. Its place is clamped to the frustum in device coordinates before the Jacobian is taken. Its footprint has a low-pass floor of 0.75 pixels and a cap of 0.45 in device coordinates. Solid splats are one pass, and see-through ones a second pass sorted from back to front. A level of detail swaps a buffer that was filtered beforehand for each region, in place of a stride of whole numbers that pops. *Surfaces:* general shaders in world metres, paired with the shared real textures that take the place of the two generators: `bandLimit` against shimmer, a bump from central differences in the tangent plane, a tint of the atlas that keeps mortar and grout, rain puddles that grow and move with Fresnel reflections, and glass with two sides, Schlick's Fresnel and a darker edge at the frame of each pane. *Screen:* a scale of the render lines that can change, with a smooth change over distance for Vintage Low and High Pixel. A palette as a lookup table of 64 by 64 by 64 with a Bayer dither. Contact shadows with ambient occlusion in screen space, outlines at silhouettes and seams, and bloom with two keys. And a slot that composites see-through cards after the finish, so that wisps of hair and fine cards stand clean over the outlines. The palette is the public `resurrect64` or a file that the game supplies. | A palette written into code, or a private one in this repository. A second splat path, a second surface material, or a pass setting outside `PassSettings3D`. |
| M4, Tier 3 | Graph, tiers, trace, `RenderTexture` | Another pipeline type |
| M4, Vintage vertex-painted lighting | A node in `/vintage`, vertex colour as a material input, light edits as ops | A second light model |
| M4, Vintage Low and High Pixel | The reserved `pixel` filter slot, render-resolution target, `nativeGrid3D` | A new stage |
| M4A.1, characters | Layer numbers, check poses, the leak report and rules 1 to 3 of section 12.9. There the report becomes a check that can fail a bake. Making a character moves off Node: `characters-3d` and the parts of `build-3d` that it uses take `FolderFiles`. Mouth shapes from the loudness of a voice may come here. So do the solvers for the modifiers after `twoBoneIK`, and `retarget` through two bone maps, on the list and the maps of section 12.4. Two spikes come before the framework writes one of them (section 8.6): `math/ik` for `fabrikIK`, and `SkeletonUtils` of `three` for `retarget`. One that cannot give equal bits in both engines moves poses for drawing only and stays out of the hash. The secondary motion of hair, capes and cloth is no spike any more: A24 chose its backend, and the second row below this one holds it. *Where animations come from (A25):* a build step that the framework writes itself, under MIT and from the BVH format alone, reads a BVH file and fits it to the skeleton and the rest pose of a base figure template: the `BoneMap3D` of the source dataset names its joints by `HumanBone3D`, and the template's own `boneMap` (section 12.8) names the joints that they land on. This clean-room MIT importer and retargeter writes a deterministic GLB that holds the retargeted joint curves, and a `clip3D` metadata file whose `source: { model, clip }` names that GLB and its clip. `ClipFile3D` stays unchanged, and both files are the same bytes on every run. It is a build step and no modifier, so `retarget` above stays what it is: a starter clip that is baked onto a base figure template plays on it directly in `onTick`, needs no `retarget` modifier while the game runs, and stays deterministic and inside the simulation hash. The starter set for walking and running is a curated pack of clips of **100STYLE** under CC-BY 4.0, cut by its `Frame_Cuts.csv`, with its credit in `THIRD_PARTY_NOTICES.md` and its raw archive outside this repository. The pack lives in `packages/base-figures`, beside the base figure templates after A-33b, and a clip that a project imports lives in the content folder of its game. M4A.1 updates `tests/licences.test.ts` so that it allows verified CC0, CC-BY 4.0 or MIT clip data and keeps all code strictly MIT (section 9.5), and it carries the CC-BY 4.0 credit from `THIRD_PARTY_NOTICES.md` into every exported game that ships those clips. For every further animation an open dataset is looked for online first, and its licence (CC0, CC-BY or MIT) is checked at the original source. Procedural poses and IK (`twoBoneIK`, foot planting, reach and look-at) stay for what is laid over a clip while the game runs, and for where no clean dataset fits. | A number for one outfit in code. Effectors, collider switches and tool modules, which this spec has made. A second list of modifiers or a second bone map. Non-commercial companion research code or raw multi-gigabyte mocap archives in this repository. |
| M4A.1, upstream character craft (A24) | The general craft of characters, on the rules of section 12.9 and the templates of section 12.8. Garments that are tailored by convex supports: tops, bottoms, skirts, footwear, accessories, and the grip of a prop in the hand. Hair and lashes as cards in several layers, drawn in an order that does not depend on the view, with a clean-up of wisps that are seen at a glancing angle, and with contact at a collar and at a hat. Faces with expressions, creases, gaze, an iris and lip-sync. Cosmetic surface detail on a face stays outside the public M4A.1, as on the rest of a figure, and comes through the seam of surface overlays in the row below. A cloud of Splat Interchange 1.0 with four weights for each point (`skin4`) reaches `registerFigure3D` as the equal of the framework's own clouds. With them come the garment layers and the leak gate, IK and retargeting of the row above. | A number for one outfit in code. A second figure path for a cloud from outside. |
| M4A.1, cloth and secondary motion as the first real extension (A24) | `ExtensionManifest` with `monitors`, `inspectorActions` and `extensionTargets`, the modifier `springBone` of section 12.4, and compute on a node (A-23). The heavy cloth solver on the processor is dropped for the sake of phones. `@pixiv/three-vrm-springbone` 3.7.0 moves the chains, with ball, capsule and plane colliders, on WebGPU and on WebGL2. An optional sheet of cloth is a Verlet compute pass in `three/tsl` with no package, and it falls back to chains on WebGL2 and at the `low` level. Both are one extension with an `extension.json`: a monitor for the milliseconds of its step and one for its live chains, its buttons in the inspector, and `strip` and `refuse` for a target. It is presentation and never feeds a hash (section 8.6). | A cloth solver inside the simulation. A special place for this extension in the framework. |
| M4A.1, seams for character and damage extensions (A24) | General public seams, so that an extension from outside needs no fork. *Buffers and masks:* `updateFigure3D` resizes and swaps the buffers of a figure while the game runs, and takes a mask of what is shown, for each region and for each point, on a mesh and on splats. A figure may be bare or wear part of an outfit: `outfit3D`, its validators and its bakers ask for no slot, and `skinPaint` never writes over a texture region that a base body brings itself. *Deformers:* hooks before the skin and after it, for a mesh and for splats, and a path that takes a cloud or a mesh that is posed already. They carry morphs, corrective flexion at a joint, springs for soft tissue and muscle, and clearance at a contact. *Surfaces:* layered overlay textures that change while the game runs, with roughness and tint for each region, for wetness, mud, scorch, paint, wear and damage, and a wear and tear mask on a garment that shows the layer beneath it cleanly, by the layer numbers of section 12.9. Custom cosmetic layers and layers of surface detail on a figure stay outside the public M4A.1. An extension from outside adds them through this general seam of surface overlays that change while the game runs. | A fork of the figure path for one extension. A slot that every outfit must fill. A private character or damage extension in this repository. A custom cosmetic layer or a layer of surface detail on a figure. |
| M4A.4, the photo camera (`#398`) and the headless compass (`#405`) | Both stay paused drafts until then. They get the rig, `ScreenFilter` and the director. | A second request stack. `#396` is ported in A-26, and `#400`, `#403` and `#407` in A-27. Each of these four is closed there with a link to the unit. |
| M4, Modern phases 2 to 8, `R5-10` to `R5-16` | Nodes and content kinds. Weather is `atmosphere3D`. Reflections and global light are nodes. Post effects are filters. | Editing one long frame function |
| M4B.1, fog in shapes | Nodes, `atmosphere3D` and `globalUniforms`. Fog inside a box, a ball or a cone is a component and a node. | A second atmosphere type |
| M4B.2, light from the surroundings and baked light | Nodes, loaders in `AssetServer`, and the kept pass name `reflections`. It reads `.hdr` and `.exr` pictures with the loaders of `three` and filters them at run time for light from the surroundings, by the split-sum method. It reads lightmaps with a bicubic filter and bakes tinted shadows. **The baker (A16, section 8.6):** first the comparison of `unwrapUVs` with xatlas on one imported model. Then the spike of the Rust light baker, which traces many bounces and bakes deterministic lightmaps and a 3D volume of light probes. The splat characters read that volume while the game runs. The program sits behind the file boundary that `build-3d` owns, `packages/tools` starts it, and today's TypeScript baker stays the fallback until equal bytes across threads and across platforms are proven. | A second way to load a picture, or a pass setting outside `PassSettings3D`. A baker inside a shipped game. A second file format for baked light. |
| M4B.4, materials in several passes | `Material3D`, `stencil` and `instanceUniforms`. `nextPass` draws a thing again with another material, and `grow` pushes it out along its normals, for a flash on a hit, a rim, and an outline through a wall. | A second material type. The stencil, which this spec has made. |
| M4B.5, sun shadows, reflections and shafts | The baked light of M4B.2, which it is paired with, and nodes, `stencil`, `SecondView3D` and the kept pass name `reflections`. The sun shadow of things that never move is drawn once and kept, so a frame draws only what moves. A flat mirror or still water is a second view from the mirrored camera. Shafts of sunlight are one screen pass that reads the sun shadow. All three are presentation and enter no hash. | A second shadow path beside the cascades, or a second way to draw a view |
| M4B.6, a camera and an air for each view | `atmosphere3D`, `CameraRig3D`, `SecondView3D` and the kept pass name `motionBlur`. An atmosphere for one camera or for one volume, a physical camera with aperture, shutter and sensitivity, and chromatic aberration with a strength that is 0 until somebody raises it and that `safe` takes away under less motion. Motion blur and depth of field start from the nodes of `three`. `@pmndrs/upscaler` is tried here against `TAAUNode` and `FSR1Node`, on a real phone, and WebGL2 keeps the nodes of `three` in every case (section 8.6). | A second camera stack or a second filter seam |
| M4B.7, effects, figures, walking and sound | The emitter of A-25f stays pure and seeded. Particles on the graphics processor, with trails, collision with the depth picture or a height map, emitters that start emitters, and attractors, are presentation and never enter a hash. The modifier `physicalBone` with the rag doll of the physics. Effects on a bus, and sound round the head. Agents that cross a `navigationLink3D` and steer round each other and round a `navigationObstacle3D`, where M4A has not done it. Paths over the navigation mesh of A-28b come from `navcat`, and each path is read with its flags. A crowd of `navcat` is a spike first and is never game state (sections 8.6 and 12.4). | A second emitter kind, a second list of buses, a second list of modifiers |
| M4B.7, sound behind walls | `sound.heard`, which then gives `wall` as a reason | A second list of what plays |
| M4B, upstream environment (A24) | Everything general of the environment pipeline, on nodes, `atmosphere3D`, `world-builder` and the emitter of A-25f. *Baked sky light:* a deterministic stream of sky visibility for each vertex, baked once and coloured live by `atmosphere3D` for the sun and the weather. *Occlusion:* a `SectorOcclusionIndex` that is safe in a browser and changes while the game runs, with the boxes of doors and partitions that move, visibility by rays against walls, and ambient occlusion worked out for wall corners and coves. `world-builder` culls or recesses triangles that lie in one plane, so that none flickers against another. *Fracture:* pieces of an environment that break in steps by Voronoi cells. The bake describes the shards. At run time a piece is hidden, shards and debris start, and the occlusion is brought up to date. *Volumes (M4B.1 and M4B.5):* beams in the air that are tested against depth, cones of light that spill through an open doorway and are switched as its door moves, and halos round lamps. *Decals:* marks in the world from a ring buffer of a fixed size, such as footprints, scorch, paint and the marks of an impact. *Parts that come off (M4B.7):* a rigged part or a bone socket that breaks. The region of the mesh or of the splats is hidden. A loose chunk of splats or of mesh starts at the `BoneSocket3D`, with its caps and a burst of particles. A grip there gets the socket events `lostContact` and `unavailable`, and the body goes on to the collapse and the rag doll. Decals, beams, debris and the loose chunk are presentation and enter no hash. What a rule of the game reads, such as a door that is open or a piece that is gone, is state of the simulation. | A private palette or look. A second occlusion index or a second decal path. A fracture that is worked out while the game runs in place of the bake. |
| M4B.8, the private bridge | The public seams alone: `ScreenFilter`, `RenderNode3D`, `LookDefinition3D`, `baseFigureTemplate3D`, `registerFigure3D` with `updateFigure3D`, `ExtensionManifest` and `ToolModule`. It shows, outside this repository, that three things plug straight in with no fork: private render looks, such as the hybrid CRT and LCD screen, private palettes and atlases, and private character and damage extensions. **Only those three stay outside (A24).** Every general upgrade is in the rows of M4A and M4B above. | Any private name or file in this repository. A general upgrade that is kept outside. |
| M5.0, packages | On 2026-12-27 the owner moved two tasks ahead of the first npm publish. After the `M4B.8c` review, finish the Cutscenes & skip UI and polish (`20-q`), then run the final beautify pass. The owner publishes the first version of the seven packages that npm does not have after A-09, and the first MIT version of `art`. Then a preview counts the needs of the 3D starter too (A-08a). No unit from M1 to M3b waits for this. | A second version line |
| M5, examples | Both modules, the feel table, lit sprites, tilemaps, cheatsheet, content kinds. The launch gallery follows the owner's vertical-slice plan: 8 Phase-1 engine/craft Must-Haves, 16 single-purpose Must-Have extension examples (all 15 first-party `@automataframework/extensions/*` plus 1 custom `ExtensionManifest`), and 8 Phase-1 core v2 migrations (with Phase-2 follow-ups and 17 redundant items pruned or kept strictly as internal test fixtures). Each example is one idea in one short `main.ts`. The 2D ones hold the high-effort painting, rigs and scene craft of section 3.7. Any retained playable 2D example written before the contracts of row `14-api` drops its workarounds. **Six languages (A22):** every public example has complete message files for `en`, `es`, `pt`, `ja`, `zh` and `ko`, and `automata check` fails on a missing text. The internal `packages/examples-3d/*` keep `["en"]` through Gate A, so the hashes of A-01 stay frozen. **Stores (A18):** each example holds its state in the stores of A-13b as it is made again, and the plain form of `shared` goes with the last one. | `studioShell`-style helpers, or a second renderer, store or input layer |
| M5, Spec B, Automata Studio | Annotated kinds, ops, groups, references, `SyncPort`, `Remote`, overlay, panes, picking, time travel, extensions, `ExportTarget` | Any change to `Simulation` or the renderer |
| M6, the owner's 3D sample game remake, `R5-7` | Both directors, scenes, portals, checkpoints, test states | The mechanical migration, already done |
| M6, the public 2D sample game (A22) | `module2D`, tilemaps, terrains and paths (A-25b, A-25h), opt-in 2D physics with colliders from the tilemap and the floating capsule in its side view (A-25d, A-25l), sprite clips, the shared quad with `lit` and `unlit` sprites on a 2D and a 2.5D stage (A-25j, A-25k, A-25c), the pixel-art pipeline (A-01c), the feel table and the kind `messages`. **The concept (A24):** a side-view platformer with an overworld and stages, and with a satire of capitalism as its twist. *The overworld* is a map of stage nodes that paths join. A stage has a regular exit, and it may have a secret exit that opens another path on the map. Each stage has a checkpoint at its midpoint. *The twist:* the player owes a debt, and each payment has a deadline. While the payments are made, the game is bright, cheerful, classic platforming. When the player misses a deadline, the tone, the lighting and the music shift, and a loan shark hunts the player across the stage. *The craft:* lit pixel art, the `floatingCapsule` in `sideView` on the opt-in Rapier 2D, one-way ledges, crates that the player pushes, dynamic lights and torches that light the scene, water that mirrors it, and the `FeelTable`. The shift is content and no new system: `pacing` raises the tension, the kind `music` crossfades to the state of the hunt (A-27b), and the dynamic lights change the lighting. It is a playable vertical slice first, in all six languages (`en`, `es`, `pt`, `ja`, `zh` and `ko`). `xikhar/pixelcore` at `8c77ab40` is its reference for art, feel and craft, as ideas and not as copied code (section 9.5). Its design is a spec of its own, with mockups that the owner approves. The Site then shows 2D, 2.5D and 3D as equals. | A second renderer, light model or sprite path |

**What goes upstream, and what stays outside (A24).** The line is drawn once. All engineering of general use for characters, the cloth extension, splats, surfaces, light, fracture, volumes and screen passes goes into the public M4A and M4B, in the rows above. Three things stay outside this repository and plug in through M4B.8: private render looks, private palettes and atlases, and private character and damage extensions. The three hooks of phase 5 (section 7.3) and the seams of M4A.1 exist so that none of the three ever needs a fork, a private file here or a private name here.

`R5-8` and `R5-9` keep their places in the roadmap. `plainLook3D()` stays until `R5-8` removes the last fixture that uses it, which is step M6.2 of the roadmap.

### 10.6 Decisions, open and closed

**Open, each marked `[!]`.** None of them stops the work before Gate A, with the exceptions that A14 brings. A-21 does not merge without the owner's yes to `three` at its exact version and the owner's answer to the `K16` question. A blocker on a reference setup sends the renderer question back to the owner. And A-24e and A-24b do not merge before the owner has signed the 3D record of A-24d. Phase 2 goes on in each of these cases.

| `[!]` | What the owner decides | When | Until then |
| --- | --- | --- | --- |
| A-25 | The look of the CRT and LCD filters, from stills at desktop and phone size | Gate A | Provisional. Both are off by default. |
| A-01c, A-13a, A-25c, A-25i, A-25k, A-26b, A-31c | The other new pictures. For A-26b it is the picture of its fixture rig, which parts of `@pmndrs/klipp` draw. | Gate A | Provisional, after an independent visual review |
| The `three` spike, A-25c, Gate 2 | The times on a real phone, which the owner runs | When a phone is at hand, at Gate A at the latest | Desktop numbers with the label `Real-device performance not measured` |
| A-22 | Each 2D picture that rule P3 recorded again, beside its approved picture and their difference | As soon as its review has passed, at Gate A at the latest | The new record is provisional, and the approved picture stays beside it |
| A-24d | Each 3D picture that rule P3 recorded again, in the same form, with each pass named that runs on a node of the library | As soon as its review has passed, and before A-24e and A-24b merge | The new record is provisional, and the approved picture stays beside it. A-24e, A-24b and the units of phase 3 after them wait. |
| A-21 | The dependency `three` 0.188.0, with `@types/three`, at its exact version | Before the commit that adds it | The checks of the spike run from a throwaway install, and nothing merges |
| A-21 | The classic renderer, only if `WebGPURenderer` alone is stopped on a reference setup or in Safari | When A-21 reports it | Phase 3 waits |
| A-21 | Whether `K16` binds the library, which asks WebGL2 for twelve extensions when it starts, `KHR_parallel_shader_compile` among them (section 5.3) | With the dependency, before A-21 merges | The checks of the spike run from a throwaway install, and nothing merges. If the answer is that `K16` binds the library, the renderer question goes back to the owner. |
| A-28b, A-29, A-31b | The dependencies `navcat` with `math`, `three-mesh-bvh` and `fflate` | Before the commit that adds each | The unit ships what section 8.6 names for a no |
| A-26b | The version of `math` that comes with `@pmndrs/klipp`. The owner approved the library itself at 0.20.1 (A19), and it names `math` at a canary that `navcat` does not use (section 8.6). | Before the commit that adds it | The adapter is built against a throwaway install, and every rig draws the pose of the simulation |
| M4A.0 and later | `meshoptimizer`, `@pixiv/three-vrm-springbone` at its exact version for the cloth extension (A24), the new bake digests, and each spike of section 8.6 that ends in a yes | After Gate A, at its unit | The framework's own code stays |
| Gate A | Whether the spec is done and M4 starts | After M3b | M4 waits |

**Closed:**

| Question | Answer | Where |
| --- | --- | --- |
| May `sample-3d` change before `R5-7`? | Yes. A mechanical API update only. | A10.1, K-04 |
| May pull requests run a shader check? | Yes. It is a workflow unit of its own. | A10.2, A-01a |
| What is an effector? | A general volume that acts on what is inside it | A10.3, 7.2 |
| How much of the 2D reference goes into a package? | Only the general parts. The rest is in the examples and the skill. | A8.2, 3.7 |
| Are shortened names allowed for generated meshes and images? | No | A8.5, S11 |
| Bevy's words or plain words? | Plain words, with Bevy's model behind them | A11.1, 2.1 |
| Which style do guides teach first? | `systems` with plain functions and `group`. `update` is the short form. | A11.2, 2.5 |
| Does `plainLook3D()` go? | Not yet. It stays small until `R5-8`. | A11.3, 5.2 |
| What lights a 2D frame? | Through Gate A, a look alone. After Gate A, a game without a look can use `lightModule2D`. A game that lights nothing needs neither. | A17, [A26](#a26-radial-lights-and-grounded-sprite-shadows), 3.6, 3.10 |
| Is there a second sprite or a second material for 3D? | No. One quad in `core/render`, one `QuadOptions` and one `Material3D`. | A17, 3.6, 5.6 |
| What does `unlit` mean? | No light and no shadow on the thing, inside the scene pass, so fog, tone, bloom and filters hold. `raw` is the mode for exact bytes. | A17, 5.1 rule S30 |
| Where does game-wide state live? | In Nano Stores that each simulation owns: `sharedAtom`, `sharedMap`, `sharedDeepMap` and `sharedComputed`. Rule S14 is taken back. Entities stay in Koota, and a save is `store.get()`. The nested store is `@nanostores/deepmap` 1.0.0. | A18, 2.2 rule S32, 8.6, A-13b |
| Is a camera library used? | Yes. `@pmndrs/klipp` 0.20.1 draws the camera behind one adapter. The saved camera numbers stay the framework's own. Choice F1 of the camera design of 2026-12-20 is taken back. A rig asks for each part by name. | A19, 6.2, 8.6, A-26b |
| How does a tool make or delete a content file? | With `create_content` and `delete_content`, for every kind, from its schema. `scaffold_code` is optional. | A20, 7.3, A-31, A-35 |
| Do `2d` and `3d` become one package, and which names keep `3D`? | No. They stay two. `base-3d`, `characters-3d` and `build-3d` become `base-figures`, `characters` and `world-builder`, and `3D` stays only on the 3D half of a real pair. | A21, 8.1, A-33b |
| How many languages has a public example, and is there a 2D sample game? | Six, with complete message files. Yes, beside the 3D one, after Gate A. | A22, 10.5 |
| Does 2D get a physics engine, and what does it cost a game? | Yes, and nothing for a game that does not ask. `@dimforge/rapier2d-deterministic-compat` 0.21.0 stands behind `@automataframework/physics/2d`, and a game that does not import that entry ships none of it. | A23, 3.8 rule S33, 8.6, A-25d |
| What are the types of a body called? | `static`, `rigidbody` and `kinematic`, in 2D and in 3D. `fixed` and `dynamic` are still read. A kinematic body is moved by a velocity or to a place. | A23, 3.8, A-25d |
| Is there a second character controller for 2D? | No. The floating capsule is the default in 2D and in 3D, with `sideView` and `topDown` in 2D. The mover in pure TypeScript is withdrawn. | A23, 3.8, A-25l |
| How does a game reach a phone while it is developed? | `automata dev` prints a QR code. `--lan` serves the local network, and `--tunnel` gives HTTPS through the outside program `cloudflared`. Each start has a token, and no content is written from another device unless `--allow-writes` is given. `uqr` 0.1.3 draws the code and reaches no game. | A24, 6.7, 8.6, A-24f |
| What is the public 2D sample game? | A side-view platformer with an overworld and stages, bright and cheerful until a missed debt payment turns the stage into a hunt by a loan shark, as a playable vertical slice in six languages | A24, 10.5 |
| Does an extension from outside need a breaking change of `ExtensionManifest` in M4? | No. Phase 5 adds build and watch steps, saved state and presentation flags. | A24, 7.3, A-31, A-32a |
| What stays outside this repository after M4? | Private render looks, private palettes and atlases, and private character and damage extensions. Every general upgrade is public, in M4A and M4B. | A24, 10.5, M4B.8 |
| What moves cloth and hair? | Chains of `@pixiv/three-vrm-springbone` 3.7.0, and an optional sheet as a compute pass on WebGPU, shipped as the first real extension. The heavy solver on the processor is dropped. It is presentation only. | A24, 8.6, 10.5 |
| How are 3D character animations sourced? | From a dataset first: motion capture under CC0, CC-BY 4.0 or MIT, fitted at build time onto a base figure template, as a deterministic GLB and `clip3D` metadata, by the framework's own MIT importer and retargeter (section 10.5). Clip data keeps the licence and the credit of its dataset, and all code stays MIT (section 9.5). Curated clips of 100STYLE are the starter set for walking and running. Procedural poses and IK stay for overlays while the game runs and for where no clean dataset is found. It is work of M4A.1, and nothing before Gate A changes. | A25, 9.5, 10.5, 12.4 |
| When do sprites and shading land? | Before Gate A: A-24e right after A-24d, A-25j and A-25k beside A-25b, and lit 2D in A-25c. | A17, 10.2 |
| May public documents name Automata Studio? | Yes | A11.4, 9.5 |
| Is one package allowed another licence? | No. All are MIT. | A11.5, 9.6 |
| What does 2D stand on? | Orthographic 3D with 2D sprites, drawn by the one `three` renderer | A11.6, A14, 3.11 |
| What draws 2D and 3D? | One `WebGPURenderer` of `three` 0.188.0, with TSL shaders and its own WebGL2 fallback. PixiJS and the framework's own GPU layer go. | A14, 3.11, 5.1 |
| May a state hash, a replay or a bake digest change for the swap? | No. Each stays equal, bit for bit, through Gate A. | A15, 1.3 |
| In which language is the light baker of M4B.2 written? | Rust, behind a boundary of plain files. A shipped game stays TypeScript and `three`. Blood was tried and dropped. | A16, 8.6 |
| Is a typography package added for text? | No. Words stay Canvas 2D pictures. `@pmndrs/glyph` was measured and turned down. | 3.1, 8.6 |
| Do the 3D browser tests run on CI? | Not until a GPU runner exists. They run locally with `pnpm test:browser:3d`, on each pull request that touches 3D rendering and at each gate. | 10.1 rule 4 |
| Where does the work stop for the owner? | On 2026-12-27 the owner removed the Gate A sign-off pause. The next stop is after M4B (see the [queue](../../queue.md)). Phase 3 also waits for the owner at three points, and phase 2 goes on at each: the dependency `three` and the answer to the `K16` question, both in A-21, and the signature of the 3D record of A-24d, before A-24e and A-24b merge. Gate 1 and Gate 2 are checks by machine and by an independent reviewer. | 1.3 rule P3, 10.1 rule 10, 10.2, 10.6 |
| Who looks at a new picture before its merge? | An independent visual reviewer. The owner's own look is at Gate A, at the latest, for A-01c, A-13a, A-25, A-25c, A-25i, A-25k, A-26b and A-31c and for each 2D picture that A-22 records again. The 3D pictures that A-24d records again are not part of that batch: the owner signs them before A-24e and A-24b merge. | 1.3 rule P3, 10.2 |
| May an approved golden picture change on the way? | Only for the renderer swap, in A-22 and A-24d, by rule P3: an independent visual review and then the owner's signature. Anywhere else the work pauses at once and asks. | A15, 1.3, 10.1 rule 10 |
| Is the change of the quantizer approved? | Yes, on 2026-12-22. It covers the quantizer alone, not the dependency or the runner setup. | 9.6, A-01c |
| May `playwright-core` leave `packages/art/package.json`, and may the runner setup compare two versions in place of three? | Yes. The owner approved it beforehand on 2026-12-22 with M0.4c, point A3 (`docs/owner-rules.md:252` at `65cf8ee4`). It stays a commit of its own in A-01c, and the unit is green before it and after it. | 9.6, A-01c |
| Where is it set which extension a build leaves out? | In `extensionTargets` of `automata.json`, and nowhere else | 4.3, 11.2 |
| When do the packages that are not on npm go out? | In M5.0, by the owner | 10.5, F-1 |
| Are Vintage and Modern two modes? | No. They are two starting presets on one graph, and a quality level is a starting preset too. | A12, 5.1, 5.2 |
| How long do the blocks `retro` and `physical` and the setting `hybridScreen` stay? | Through Gate A, as shims that a test lists. M4A.0 deletes them. | A12, 5.6 |
| Is the hybrid CRT and LCD screen public? | No. The generic `crt` and `lcd` filters are. The hybrid screen leaves the repository in M4A.0, before M5.0. | A12, 5.7, 9.5 |
| Is there a kind `rail3D`? | No. A camera rail is a `path3D`, and the mode keeps the name `rail`. | A13, 6.2 |
| Do the contracts of A13 change an approved picture, hash or digest? | No. Each is off, empty or absent by default. | A13, 1.4 |
| Where does a file get its `uid`? | In the upgrade of A-14a, from its kind and its id, so every machine writes the same one | A13, 4.2 |

---

## 11. Exports and the runtime `HostPort`

### 11.1 One command

```text
automata export <web|itch|ruken|wavedash|desktop|mobile> [--check] [--publish] [--out <folder>]
```

The same command object is the MCP tool `export_game` and the call behind the Export sheet in Spec B. `--check` validates and builds nothing. `--publish` runs only for a target that has `publish`, and only after a build passed validation. In this spec `ruken`, `wavedash`, `desktop` and `mobile` print "This target is not installed" with the package to add.

### 11.2 `ExportTarget`

```ts
export type ExportTargetId = 'web' | 'itch' | 'ruken' | 'wavedash' | 'desktop' | 'mobile' | (string & {})
export type ExportLimits = {
  readonly files?: number
  readonly totalMegabytes?: number
  readonly fileMegabytes?: number
  readonly pathCharacters?: number
  /** Asset budgets. Section 12.2 checks them. */
  readonly triangles?: number
  readonly splats?: number
  readonly gpuMegabytes?: number
  /** When the host's own limits were last read, and where. */
  readonly source?: { readonly url: string; readonly date: string }
}
export type ExportProject = ProjectView & {
  readonly folder: string
  readonly id: string
  readonly name: string
  readonly version: string
}
export type ExportFile = { readonly path: string; readonly bytes: number; readonly sha256: Sha256 }
export type ExportBuild = { readonly folder: string; readonly files: readonly ExportFile[]; readonly contentHash: string }
export type ExportPackage = { readonly path: string; readonly bytes: number; readonly sha256: Sha256 }
export type ExportTarget<Settings = unknown> = {
  readonly id: ExportTargetId
  readonly label: string
  readonly settings: z.ZodType<Settings>
  readonly limits: ExportLimits
  /** The tags that hold in a build for this target, in order. Its own id is the last one, so `itch` has `['web', 'itch']`. Section 4.3. */
  readonly tags: readonly string[]
  /** The host adapter to bundle, as a module name. */
  readonly host: string
  validate(project: ExportProject, settings: Settings): Promise<readonly ContentProblem[]>
  build(project: ExportProject, settings: Settings, io: ToolContext): Promise<ExportBuild>
  package(build: ExportBuild, settings: Settings, io: ToolContext): Promise<ExportPackage>
  publish?(made: ExportPackage, settings: Settings, io: ToolContext): Promise<{ url?: string }>
}

/** The kind `export`, stored as `config/export.json`. */
export type ExportSettings = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'export'
  targets: Readonly<Record<string, {
    enabled: boolean
    /** Checked by the target's own `settings` schema. */
    settings?: Json
    /** The game's own tags for a build of this target, such as `demo`. They come after the target's. */
    tags?: readonly string[]
  }>>
}
```

- Targets are registered through `ToolModule.targets`. `core` knows nothing about them.
- `export` is an ordinary annotated content kind with one block per target, so an editor shows it as a form. Credentials never go in it. A target reads them from the environment or from the host's own signed-in tool.
- **Extensions per target.** This file says nothing about them. Their one home is `extensionTargets` in `automata.json` (section 4.3), so two files can never disagree. The build starts from the extensions that are on. For each one it takes the stricter of the extension's own `targets` and `extensionTargets`. A stripped extension leaves no code, no kind and no file in the output. If content still names something from it, the export stops and lists each place (section 7.3).
- **The output gets its own `automata.json`.** An export never copies the author's file, because that names files which are not there. It works in this order:
  1. Run `automata check` on the project.
  2. Take the content hash of the source, with every extension. The report names the build by this hash, so two targets of one commit have the same one.
  3. Decide which extensions go, and check that nothing refers to them.
  4. Write `automata.json` without the names of those extensions, without their kinds, files and assets, and without `extensionTargets`. Files that only a tool reads leave the list too. `applyOverrides` puts the settings of this build's tags in place, and their blocks leave `overrides` with the block `debug`. The block `touch` stays, because only the device knows whether it holds. The file on the author's disk does not change.
  5. Build with `extensions/index.ts` made from the list that is left.
- **Left out of every build:** test states, editor code, `Remote`, `config/export.json`, `assetSettings`, the notes files of `messages`, `automata.sync.json`, and the whole folder `.automata/` with held work and journals. A test on the output looks for each. `config/pipelines.json` stays in, because the game reads it when it starts.
- **A project whose files were moved by hand does not export until it is mended.** Step 1 reports each stale row of section 4.11 and names `automata check --write`. An export itself repairs nothing.
- The report is the same for all targets: files, sizes, largest assets, budgets, content hash. Two builds of one commit have the same file digests.

### 11.3 `HostPort`

```ts
export type HostPort = {
  readonly id: ExportTargetId
  readonly can: HostAbilities
  readonly storage: HostStorage
  /** Gives a picture, clip or save file to the player. */
  deliver(file: Blob, name: string): Promise<DeliverResult>
  readonly screen: {
    readonly full: boolean
    setFull(full: boolean): Promise<boolean>
    readonly safeArea: { top: number; right: number; bottom: number; left: number }
    /** Resolves to false where the device refuses. The shell then shows its "Turn your device" card. */
    lockOrientation(way: 'landscape' | 'portrait' | 'any'): Promise<boolean>
    onChange(listener: () => void): () => void
  }
  readonly lifecycle: {
    onPause(listener: () => void): () => void
    onResume(listener: () => void): () => void
    /** Absent where a page cannot close itself. The menu then hides Quit. */
    quit?(): Promise<void>
  }
  /** `strength` is from 0 to 1. A device with only on and off shortens the pulse in its place. */
  haptic(pulse: { strength: number; milliseconds: number }): void
  readonly store?: HostStore
  ready(): Promise<void>
}
export type HostAbilities = {
  readonly fullscreen: boolean
  readonly saveFiles: 'device' | 'handoff' | 'none'
  readonly haptics: boolean
  readonly externalLinks: boolean
  readonly purchases: boolean
}
export type HostStorage = {
  /** Reads everything before the first frame. */
  open(gameId: string): Promise<ReadonlyMap<string, string>>
  write(key: string, value: string | null): void
  /** Resolves when every earlier write is safe. */
  flush(): Promise<void>
}
export type DeliverResult = { how: 'device' | 'handoff' } | { how: 'refused'; reason: string }
export type HostStore = {
  owned(): Promise<readonly string[]>
  buy(item: string): Promise<'bought' | 'cancelled' | 'failed'>
  onChange(listener: (owned: readonly string[]) => void): () => void
}

/**
 * The shell's options of today stay, with their types: `root`, `extensions` with `ui`, `messages`, `edition` and
 * `strip`. Two are new, `read` and `host`. Two go: `kinds` is part of `defineGame` from A-06 on, and `stage` goes in
 * A-10, because a module opens the stage.
 */
export type StartOptions = {
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  extensions?: readonly Extension[]
  /** The Svelte screens, tabs and HUD items of those extensions. */
  ui?: readonly ShellExtension[]
  /** The game's own words, compiled. Not needed with the framework's Vite plugin. */
  messages?: Record<string, unknown>
  /** Which edition this build is, by its id in the episodes file. The first one when left out. */
  edition?: string
  /** Where the controls strip goes. The bottom of `root` by default. */
  strip?: HTMLElement
  /** Added in A-10. Reads the game's files in place of `fetch`, for tests and tools that swap a file. The 3D stage takes it today. */
  read?: (path: string) => Promise<Blob>
  /** Added in A-31a. `browserHost()` by default. */
  host?: HostPort
}
export declare function startGame<GameState>(game: GameDefinition<GameState>, options?: StartOptions): Promise<void>
export declare function browserHost(): HostPort
/** In `@automataframework/tools/sync`. The files of one folder as a zip, in the order of their paths. */
export declare function packZip(files: FolderFiles, folder: string): Promise<Uint8Array>
/** For tests. */
export declare function memoryHost(options?: { owned?: readonly string[] }): HostPort
```

**The host comes first and stands outside the engine.** `startGame(game, { host })` receives it before a plan or a renderer exists. It has to, because the shell reads the saved settings before it opens the stage today (`start/start.ts:185-232`): the language, the quality and the access choices decide what is opened. The order is:

1. `host.storage.open(gameId)` reads settings and saves into memory.
2. The shell applies language, quality and access settings.
3. `engineFor(game).build()` makes the plan and the content set.
4. `openRenderer(plan, ...)` opens the stage with the chosen quality.
5. `createSimulation(plan, content, start)` starts the run. `start.owned` comes from `host.store`.
6. `host.ready()` tells the platform that the game can be shown.

The host is not a `RendererKey`, a module or a shared thing. A lost GPU device repeats step 4 only. Saves, the pause state and the platform connection are not touched. Effects such as a rumble leave the simulation through `emit`, and the shell passes them to the host.

**It replaces code that exists today.**

| Today | Becomes |
| --- | --- |
| `Files` in `host.ts` (`sandboxed`, `hostName`, `saveFile`) and `downloads()` | `deliver` and `can.saveFiles` |
| The save screen's own download link in `saves-screen/files.ts`, which bypasses `Files` | `deliver` |
| `browserStore()` in `start.ts`, a synchronous `KeyValue` | `storage`, with the same synchronous `KeyValue` in front |
| `page/fullscreen.ts`, `inFrame()`, and the orientation lock in `turn/turn.ts` | `screen` |
| `--automata-safe-*` CSS values | `safeArea`, written to the same CSS values by the shell |
| `page/buzz.ts` and `rumble/phone.ts` | `haptic`. The strength from the feel table and from `rumble` arrives unchanged. Today a phone gets only the length. |
| `visibilitychange` and `pagehide` listeners in three files | `lifecycle` |

`HostStore` is an interface and nothing more. It lets a game ask what the player owns on a platform that has a shop. This repository holds no implementation that takes money (section 9.5).

**S13. Saves stay synchronous for the game.** `storage.open` loads all keys at start. `KeyValue.get` then reads memory, and `set` writes memory and queues the host write. `lifecycle.onPause` calls `flush`. The save screen shows "Saved" after `flush` resolves and shows an error if it fails.

### 11.4 Determinism and the host

1. `Simulation` and `Renderer` have no way to reach the host. Only the shell holds it.
2. No game code asks which platform it runs on. It may ask the shell what the host can do, for a menu only. A lint rule fails `host.id` in game and template code.
3. What a player owns enters a run once, as `Start.owned`. A recorded `Play` keeps it in the optional key `owned?: readonly string[]`. The format number stays 1, and a play without the key replays as it does now. A purchase during play arrives as a recorded command. A replay therefore needs no host.
4. Pausing stops ticks. It never changes one.
5. One recorded play is replayed in the `web` and `itch` builds, and the end hash must equal the hash from Node. Each follow-up adapter runs the same test in its own wrapper.
6. `core` ships `memoryHost()` and `hostSuite(makeHost)`. Every adapter passes the suite.

### 11.5 Targets

| Target | Package | Saves | Files to the player | Fullscreen and quit | Ships in |
| --- | --- | --- | --- | --- | --- |
| `web` | Static Vite bundle. `--publish` runs today's `automata link` flow. | Browser storage | Download | Browser, no quit | A-31b |
| `itch` | `.zip` with `index.html` at the root and relative paths. `--publish` calls `butler` if it is installed. | Browser storage, with a warning if the frame blocks it | Download, or a clear message if the frame blocks it | Host button or browser, no quit | A-31b |
| `ruken` | Bundle plus manifest, with a bundle and policy check | Host bridge | Handed to the host | Host | X-1 |
| `wavedash` | Web bundle plus the platform's manifest file | Host bridge, or browser storage | Handed to the host or download | Host | X-2 |
| `desktop` | Tauri v2 wrapper around the web bundle | Files in the app's data folder | System save dialog | Native, with quit | X-3 |
| `mobile` | Capacitor wrapper around an offline bundle | App storage | Share sheet | Always full, safe areas, no quit | X-4 |

Details that shape `itch`:

- The two starters already set `base: './'`. The export checks every built file for an absolute path.
- **No cross-origin isolation.** The source has no `SharedArrayBuffer`, worker or service worker (measured by search), so the build works with the isolation option on or off. A test serves the zip both with and without those headers.
- The published host limits are 1,000 files, 500 MB in total, 200 MB in one file and paths under 240 characters. They were read second-hand and are data with a date.
- The zip writer is `zipSync` of `fflate` 0.8.4 behind `packZip` (A16, section 8.6). It adds about 4.7 KB to the tool and needs no Node. `packZip` gives it a fixed file order, a fixed compression level and one fixed `mtime` for every file. Without the fixed `mtime` the archive holds the time of the export, and its bytes change. **The fixed time is made from local date parts: `new Date(2000, 0, 1)`.** A zip holds a local time with no zone, and `zipSync` reads the local fields of the date. One instant in UTC is therefore another local time in another zone, and it gave other bytes there in the audit of this amendment. 1 January 1980 in UTC even threw west of Greenwich, where it is still 1979, a year that a zip cannot hold. Midnight on 1 January 2000 in local parts gave equal bytes in every zone. `fflate` is plain JavaScript, so one version gives equal bytes in Node, in Bun and in a page. A test exports one build in each engine and under two time zones, one east and one west of Greenwich, and compares the zips byte for byte. The report still lists the digest of each file inside. An earlier draft used the browser's `CompressionStream` with no dependency, and its bytes could differ between engines.
- **Packing needs no Node.** `packZip` works on a `FolderFiles` (section 4.8), so a tablet can pack a finished build. Making the build needs Vite, and Vite needs Node. So `web` and the first half of `itch` run on a computer only, and a tablet says so.
- `butler` is found on the path. It is never downloaded.

Rules for the follow-ups:

- Each is one package or one extension with its own dependency. None of them changes `core`, `shell` or `tools`.
- X-3 and X-4 add Tauri and Capacitor in their own unit, as `docs/owner-rules.md` asks. They use development signing and emulators. No store account is made.
- X-1 tests on a test game and never sends it live.

### 11.6 Acceptance

**A-31a, the host alone:**

1. The conformance suite `hostSuite` passes for the memory host and the browser host.
2. A test game starts with `memoryHost()`, loses its GPU device, gets a new one and goes on with the same tick, saves and settings.
3. A pulse of strength 0.2 and one of 0.9 reach the host as two different calls.
4. The shell's own storage, full-screen, buzz and visibility code is gone.

**A-31b, the exports:**

1. `automata export web` and `automata export itch` work in both starters from the packed tarballs.
2. CLI, MCP and direct function calls return the same report for the same project.
3. Both builds start in a frame of another origin, save, reload and replay to the recorded hash.
4. The `automata.json` in the output names no file that is missing there, and the author's own file is unchanged.
5. `.automata/` with a held batch in it, test states and author settings are not in the output.
6. No new runtime dependency in `core` or `shell`. `tools` gains one, `fflate` at an exact version, with the owner's approval and a line in the third-party notices (section 8.6).

**Two more points belong to later units,** because what they need is made there. That an extension set to `strip` for one target is missing from that build and present in the other is part of A-32a. That a target from an outside package appears in `automata export --help` is part of A-33.

---

## 12. Directors, characters and Studio parity contracts

Each contract below is data, a runtime function and a test. None contains interface code. Most of the machinery exists. The work is to name it, close gaps and make it editable.

### 12.1 Game Director and Scene Director

| | **Scene Director** | **Game Director** |
| --- | --- | --- |
| Answers | What happens in the next few seconds, here? | Where is the player in the whole game, and what should come next? |
| Scale | One setpiece, cutscene, mission beat or conversation | All scenes, the calendar, the story and the difficulty curve |
| Lives | From start to end of one run | From new game to credits, carried between episodes |
| Parts | `SequenceRunner`, `CameraDirector2D`, `CameraDirector3D`, local triggers | `RuleManager`, `StateMachine`, `GoalGraph`, `BrainScheduler`, `AudioDirector` |
| Content | `sequence`, `path3D` | `director`, `worldState`, `mission`, `schedule`, `rules`, `goals`, `brain`, `music`, `episodes` |
| Existing code | `createSequencer`, `sequenceHolds`, the camera step schemas, the camera modes | `createRuleManager`, `stateMachine`, `goalStatus`, `completeGoal`, `createBrainRunner`, `createDirector` in `audio` |

**One direction of control.** The Game Director may start or stop a sequence. A sequence reports back only through rule actions and events, such as `setFlag` or `goals.complete`. With the actions `phase` and `music` it can *ask* for a phase or a music state. The request is saved state. The Game Director reads it in its own turn and makes the change, so there is one place where a phase changes. A sequence cannot call the Game Director's functions, because they are not in its step context.

**One set of conditions and actions.** `core` has typed conditions and actions for rules today (`rules/schema.ts`). Every file in this section uses the same two types. No file has a condition of its own form, and nothing is raw JSON.

```ts
/** The first four exist today. `named`, `near` and `inside` are new. Every condition gets an id. */
export type RuleCondition = { id: string } & (
  | { type: 'quality'; name: string; is: '==' | '!=' | '>=' | '>' | '<=' | '<'; value: number | boolean }
  | { type: 'flag'; name: string; value: boolean }
  | { type: 'item'; name: string; atLeast?: number; atMost?: number }
  | { type: 'custom'; name: string; params?: Json }
  /** True while the quality is in the range with this name. The names are in the worldState file. */
  | { type: 'named'; name: string; is: string }
  /** True while `who` is at most `within` away from the middle of `target`. Pixels in 2D, metres in 3D. */
  | { type: 'near'; who: string; target: string; within: number }
  /** True while `who` is inside this effector (section 7.2). */
  | { type: 'inside'; who: string; effector: string }
)
/** All conditions in a list must hold, as today. A group inside the list can ask for any one of them. */
export type Condition = RuleCondition | { id: string; type: 'any' | 'all'; of: readonly Condition[] }

/** As today, with an id. `custom` names a `GameAction` (section 7.3). */
export type RuleAction = { id: string; order?: number } & (
  | { type: 'notice'; words: string; icon?: string; count?: number; fills?: Readonly<Record<string, string>> }
  | { type: 'rumble'; strength: number; milliseconds?: number }
  | { type: 'setQuality'; name: string; value: number | boolean }
  | { type: 'addQuality'; name: string; by: number }
  | { type: 'setFlag'; name: string; value: boolean }
  | { type: 'addItem' | 'removeItem'; name: string; count?: number }
  | { type: 'custom'; name: string; params?: Json }
)

/**
 * Lets a trigger through only when the event is about these things. Every field that is given must fit.
 * Names are those of section 2.6.
 */
export type TriggerFilter = {
  /** The effector of `effectorEntered` and `effectorLeft`. */
  effector?: string
  /** Who did it: who walked in, who used the thing. */
  who?: string
  /** What it was done to: the thing that was used, or that was hit. */
  target?: string
}

/** One row of a `rules` file. Everything but `filter`, `else` and the ids exists today. */
export type Rule = {
  id: string
  /** The name of an event. */
  trigger: string
  filter?: TriggerFilter
  when: readonly Condition[]
  then: readonly RuleAction[]
  /** What happens when the trigger comes and `when` does not hold. */
  else?: readonly RuleAction[]
  priority?: number
  /** `once` and `cooldown` count the runs of `then`. While a rule is used up or cooling down, `else` does not run either. */
  repeat?: 'once' | 'always' | 'cooldown'
  cooldownTicks?: number
}
```

**Where somebody is, and who did it.** The commonest questions in a level need no code and no `custom`:

- *Names.* `who` and `target` are names as in section 2.6, and `findSubject` finds them: `player`, `yard.guard`, `east-guard`, `lever`. `player` works the same when the player is an object in a shared thing and when it is an entity. In a sequence it means the player of the run, in a rule the player of the event.
- *`near`* measures from place to place. *`inside`* asks the effector's own shape. Both are tested in `onTick` with saved places, so a replay repeats them. In a trace, `found` is the distance.
- *`filter`* is tested before `when`. `who` is compared with the `subject` of the event, or with the thing of its `player` when the event names only that. `target` is compared with the `target` of the event, or with the entity it was triggered on. **When a zone is entered** is `effectorEntered` with `filter: { "who": "player", "effector": "bridge-start" }`. **When a thing is used** is `interacted` with `filter: { "target": "lever" }` (section 12.4). `automata check` knows which fields each built-in event carries, and reports a filter that can never fit.

```json
{ "id": "bridge-start", "trigger": "effectorEntered", "repeat": "once",
  "filter": { "who": "player", "effector": "bridge-start" },
  "when": [ { "id": "has-rope", "type": "item", "name": "rope", "atLeast": 1 } ],
  "then": [ { "id": "go", "type": "custom", "name": "sequences.start", "params": { "id": "bridge-falls" } } ] }
```

**Built-in actions.** Some things are asked for in nearly every scene. Each of these is an ordinary `GameAction` (section 7.3) that the framework registers, so it has a schema, a label and an end result for a skip. A rule names one with `custom`, and a sequence with `call`. The last column of the table names the unit that adds each one. An action comes with the thing it changes, and never before it.

| Name | `params` | Does | Registered by | Unit |
| --- | --- | --- | --- | --- |
| `sound` | `sound`, and optionally `at` (a thing) and `volume` | Plays a sound, here or at a thing | `core` | A-27 |
| `music` | `state`, and optionally `fadeSeconds` and `resume` | Asks for a music state. With `resume: true` the music goes on from where it stopped the last time. While a phase of the Game Director sets its own state, that one is heard. This one is heard when the phase ends. | `extensions` | A-27b |
| `light` | `light` (a thing, or a list of things), and optionally `on`, `strength` (a factor), `colour`, `ticks`, `flicker` | Changes one light or all in the list, at once or over some ticks. The type is `string \| readonly string[]`. `flicker` is a number of ticks. The light flickers for so long and then has its new value. The pattern comes from the tick and the light's name, so a replay repeats it. A player who wants less flashing sees it dim once. | `2d`, `3d` | A-27 |
| `weather` | `atmosphere`, and optionally `strength` and `ticks` | Goes to another `atmosphere3D` file, in a 3D scene and in a lit 2D one (section 3.6). `strength` from 0 to 1 says how far it goes, and 1 is all the way. In 3D the grade follows, because it is part of the file (section 5.6). | `2d`, `3d` | A-27 |
| `door` | `door` (a thing), `open`, and optionally `ticks` | Opens or closes a door area or a portal, with its collider and its way for walkers | `2d`, `worlds` | A-27 |
| `objective` | `goal`, `status`: `open`, `done` or `closed` | Changes one goal of a `goals` file | `extensions` | A-27 |
| `animation` | `who`, `name`, `value` | Sets a parameter of an animation file (section 12.4) | `2d`, `3d` | A-28 |
| `show` | `thing`, `shown` | Shows or hides a thing of the scene | `2d`, `3d` | A-27 |
| `effect` | `emitter`, `at` | Starts an emitter (section 12.7) | `2d`, `3d` | A-27 |
| `phase` | `phase` | Asks the Game Director for another phase, such as the next chapter. The Game Director makes the change in its own turn, by the rules below. | `extensions` | A-27a |
| `sequences.start` | `id` | Starts another sequence and does not wait for it. The `sequence` step waits. | `extensions` | Exists today |
| `sequences.skip` | None | Skips what the player may skip now | `extensions` | Exists today |

`sound` and `effect` go out as effects. All others change saved state. The state of the music is saved too, and only its sound is an effect. In 2D and 3D the `params` are the same.

**Scene Director.** A sequence is a list of steps from top to bottom, with branches and lanes inside it. A person can read it like a recipe, and an editor can show it as a flow of blocks.

```ts
export type Sequence = {
  format: 3
  id: string
  uid?: ResourceUID
  kind: 'sequence'
  /** true: a cutscene. false: a playable setpiece. Default true, as today. Each step may say otherwise. */
  holdControls: boolean
  skippable?: true
  paths?: string
  steps: readonly SequenceStep[]
  /** Active only while this sequence runs. */
  triggers?: readonly {
    id: string
    event: string
    filter?: TriggerFilter
    when?: readonly Condition[]
    then: readonly RuleAction[]
  }[]
}

export type SequenceStep = {
  id: string
  /** For this step and the steps inside it. */
  holdControls?: boolean
} & (
  /** These seven exist today and keep their meaning. */
  | { type: 'move'; who: string; to: string }
  /** One line over the picture. */
  | { type: 'say'; speaker?: string; words: string; ticks?: number }
  /** Opens a talk in its box: the dialogue file, and the card in it to begin with. Ends when the talk is closed. */
  | { type: 'say'; talk: string; card: string }
  | { type: 'wait'; ticks: number }
  | { type: 'waitFor'; when: readonly Condition[]; ticks?: number }
  | { type: 'give'; item: string; count?: number }
  | { type: 'run'; then: readonly RuleAction[] }
  /** A game step: the name of a `GameAction`. Its own schema checks `params`. */
  | { type: 'call'; name: string; params?: Json }
  /**
   * The shot stays until the next camera step or the end of the run. `ticks` is how long this step waits.
   * `{ release: true }` gives the camera back to the game.
   */
  | { type: 'camera2D'; shot: Omit<CameraRequest2D, 'target'> & { target?: string } | HandBack; ticks?: number }
  | { type: 'camera3D'; shot: Omit<CameraRequest3D, 'target'> & { target?: string } | HandBack; ticks?: number }
  /** Asks for a save, and is where a run resumes when its place is gone from the file. */
  | { type: 'checkpoint' }
  /** The conditions are tested once, when the step begins. */
  | { type: 'if'; when: readonly Condition[]; then: readonly SequenceStep[]; else?: readonly SequenceStep[] }
  /** Steps that belong together. It gives them one `holdControls` and one `skippable`, and an editor can fold them. */
  | { type: 'block'; label?: string; skippable?: boolean; steps: readonly SequenceStep[] }
  /** Runs the steps of another `sequence` file here, as if they were written here. Its own settings are not used. */
  | { type: 'sequence'; sequence: string }
  /**
   * All lanes start together. The step ends when the last lane ends. It ends earlier when every condition of `until`
   * holds, or after `maxTicks`, whichever comes first. With either of them, no step inside may say `skippable: false`.
   */
  | {
      type: 'parallel'
      skippable?: boolean
      until?: readonly Condition[]
      maxTicks?: number
      lanes: readonly { id: string; steps: readonly SequenceStep[] }[]
    }
)
```

A setpiece on a bridge. The player keeps the controls while the camera and the voice each run in a lane:

```json
{ "id": "bridge-falls", "type": "parallel", "holdControls": false, "lanes": [
  { "id": "camera", "steps": [
    { "id": "look-up", "type": "camera3D", "shot": { "rail": { "id": "ravine", "ticks": 90 } }, "ticks": 90 },
    { "id": "push-in", "type": "camera3D", "shot": { "target": "bridge", "blendTicks": 40 }, "ticks": 60 } ] },
  { "id": "voice", "steps": [
    { "id": "warn", "type": "say", "speaker": "captain", "words": "bridgeWarning" },
    { "id": "trusted", "type": "if",
      "when": [ { "id": "friend", "type": "named", "name": "trust", "is": "friend" } ],
      "then": [ { "id": "help", "type": "call", "name": "rope.throw", "params": { "to": "player" } } ],
      "else": [ { "id": "alone", "type": "wait", "ticks": 30 } ] } ] } ] }
```

- **`parallel` grows out of `together`.** Today `together` holds two to four single steps. A lane now holds a list of steps. Nesting stops at four levels and eight lanes, and `automata check` says so. A `block` and a `sequence` step count as a level. Two sequences that call each other in a circle are an error.
- **A `parallel` can end early.** "Until the player is near the gate, or for ten seconds at most" is `until` with a `near` condition and `maxTicks: 600`. Both are tested once per tick, after the lanes ran. The steps that are still open then end as in a skip: a door that was opening stands open, a flag that was still to be set is set, and a line that was not said yet is not said. So nothing is left half done. An empty `until` is an error in `automata check`.
- **No protected step inside a `parallel` that can end early.** A `block` or a `parallel` with `skippable: false` is a protected step. It promises to be played to its own end. An early end would break that promise. So a protected step may not stand anywhere inside a `parallel` that has `until` or `maxTicks`, also not inside an `if`, a `block`, an inner `parallel` or a `sequence` step there. `automata check` reports it as an error, and `build()` throws. The author puts the step after the `parallel`. The outer `parallel` itself may say `skippable: false`. Then the player cannot skip it, and its own end still counts.
- **`skippable` on a `block` or a `parallel`** lets a player skip that part and no more. The run goes on with the step after it. The value on the file is for the whole sequence. A skip takes the outermost part that may be skipped: the whole sequence, or else the first running step from the outside in that says `true`. If two lanes are each in such a step, both are skipped. While a protected step runs, nothing can be skipped. A skip that is pressed earlier stops right before it, as the rules for a skip below say.
- **`call` is typed.** Each action has a schema. `plan.schema` turns `call` into one branch for each registered action, so an unknown name or a wrong setting is an error in the file with its line. Today `params` accepts anything.
- **One kind of camera step.** Today six calls exist: `camera.cut`, `move`, `orbit`, `rail`, `blend` and `reset`. The upgrade turns each into a `camera3D` step with every field it has. The table in section 6.2 shows each one.
- **Every action a person can choose has one form in the file.** A tool may use other words on its buttons. This is the whole list:

| A person says | In the file |
| --- | --- |
| When somebody enters or leaves a zone | A row in `triggers` or in `rules` with `effectorEntered` or `effectorLeft`, and `filter` |
| When somebody uses a thing | `then` of an option in `interact2D` or `interact3D`. Or a row with `interacted` and `filter`. |
| Wait | `wait` |
| Wait until something is true | `waitFor` |
| Wait until somebody is near a thing, or inside a zone | `waitFor` with `near` or `inside` |
| If, and else | `if` |
| Do together, until something is true or for some seconds at most, that can be skipped or not | `parallel`, with `until`, `maxTicks` and `skippable` |
| Group, playable or with held controls, that can be skipped or not | `block` with `holdControls` and `skippable` |
| Play another flow and wait for it | `sequence` |
| Start another flow and go on | `call` with `sequences.start` |
| Go to another chapter | `call` with `phase` |
| Checkpoint | `checkpoint` |
| Camera: cut, move, turn, ride, use a camera, follow | `camera2D` or `camera3D` |
| Give the camera back | `camera2D` or `camera3D` with `{ release: true }` |
| Say a line, with the controls held or while the player goes on | `say` with `words`, and `holdControls` |
| Start a talk | `say` with `talk` and `card`: the dialogue file, and its first card |
| Show one card | `say` with `talk` and `card`: the dialogue file, and that card. Both are needed, as today. |
| Walk to a place | `move` |
| Give an item, take an item | `give`, and `run` with `removeItem` |
| Set a flag, set a number, add to a number | `run` with `setFlag`, `setQuality`, `addQuality` |
| Notice, rumble | `run` with `notice`, `rumble` |
| Sound, light, weather, door, objective | `call` with that name |
| Let a light flicker | `call` with `light` and `flicker` |
| Fade to other music, go on where it stopped | `call` with `music`, `fadeSeconds` and `resume` |
| Play an animation, show or hide a thing, start an effect | `call` with `animation`, `show`, `effect` |
| Anything of an extension | `call` with its name |

**Where a run is, saved as names.** Today the save holds one number, `at`. If an author adds a step in front, an old save resumes at the wrong one. The save now holds step ids.

```ts
/** Saved state. */
export type SequenceRun = {
  file: string
  player?: number
  /** One for each lane that is still running. Outside a `parallel` there is one. */
  places: SequencePlace[]
  /** The last checkpoint that was passed. Absent until then. */
  checkpoint?: readonly string[]
  /** The tick at which each open `parallel` with `maxTicks` ends. The key is its path, joined with `/`. */
  ends?: Record<string, number>
}
export type SequencePlace = {
  /** From the outside in: `['bridge-falls', 'camera', 'push-in']` or `['trusted', 'then', 'help']`. */
  path: readonly string[]
  /** What the running step remembers, such as the tick it ends. */
  own: Record<string, number | boolean | string>
}
export type SequenceRunner = {
  start(simulation: Simulation, id: string, who?: { player?: number }): boolean
  stop(simulation: Simulation, id: string): void
  skip(simulation: Simulation, id: string): boolean
  running(simulation: SimulationView | Simulation): readonly SequenceState[]
}
/** What a run does now. Worked out from the saved state when somebody asks. */
export type SequenceState = {
  readonly id: string
  readonly player?: number
  readonly lanes: readonly {
    readonly path: readonly string[]
    readonly holdControls: boolean
    /** Absent when the step is busy and waits for nothing. */
    readonly waitsFor?:
      | { readonly reason: 'ticks'; readonly left: number }
      /** Every condition with the value it found, so a tool can say which one is missing. */
      | { readonly reason: 'conditions'; readonly conditions: readonly ConditionTrace[]; readonly left?: number }
      | { readonly reason: 'words' | 'place' | 'lanes' | 'controls' | 'action' }
  }[]
  /** Each open `parallel` that can end early, with what it still waits for. */
  readonly early: readonly {
    readonly path: readonly string[]
    readonly until: readonly ConditionTrace[]
    readonly left?: number
  }[]
}
/** Uses the request stack of sections 3.5 and 6.2. Gives the camera back when the run ends. Not exported. */
type CameraDirector<Request> = {
  use(simulation: Simulation, run: string, request: Request): void
  release(simulation: Simulation, run: string, back?: Omit<HandBack, 'release'>): void
}
export type CameraDirector2D = CameraDirector<CameraRequest2D>
export type CameraDirector3D = CameraDirector<CameraRequest3D>
```

- **Resume.** After a load each path is looked up in the file as it is now. If the step is there, the run goes on from it. If it is gone, the run resumes at its checkpoint. If that is gone too, it starts the sequence again. Nothing resumes at a wrong step in silence. The log says which of the three happened.
- **Skip.** The remaining steps of the part that is skipped finish in order, up to the first protected step. An action puts its end result in place with `finish`. An `if` is tested after the steps before it, so the result is the one the player would have seen. A `waitFor` counts as passed.
- **A skip stops right before a protected step.** It does not begin that step, and it finishes nothing that comes after it. The runner begins the step in its next turn, and the run plays normally from there. When the step is over, the player may skip again. The same holds for a protected step inside a `block`, inside a `sequence` step or in the branch that an `if` takes. In a `parallel` each lane stops before its own first protected step, and a lane that has none finishes. So no skip ever passes over a protected choice.
- **The skip prompt asks the same question as the skip.** Today `skippableRun` in `packages/extensions/src/features/ui-skip-hold/hold.ts:63-75` asks only whether the file is `skippable`. In format 3 it looks at the steps that run now, through the same function as `SequenceRunner.skip`. So the prompt is offered when the whole sequence may be skipped, or a `block` or a `parallel` that runs now. It is hidden while a protected step runs, also when the file says `skippable`. A hold that is under way when such a step begins ends there and skips nothing.
- **A talk can be skipped, and always ends.** Today `sequences-check/schema.ts` refuses a card in a skippable sequence, for a good reason: the box would stay open, and the runner would go round the same step for ever (`sequencer.ts:146-147` and `214`). Format 3 allows it, because the runner now closes the talk itself. This holds for a skip and for a `parallel` that ends early:
  1. The lines that are left go to the talk log, and the `then` of each one runs, in order. An action in it that takes time puts its end result in place with `finish`. A `goto` is followed, and each card on the way counts as seen. A card that was already passed is not entered again, so cards that lead in a circle end too.
  2. At the first line with choices it stops. Nothing is chosen for the player, and no `then` of a choice runs.
  3. The box closes, the player's controls come back, and the step is done, all in the same tick. A talk that had not opened yet goes the same way and never opens. A talk that something else opened stays open.

  `automata check` warns about a talk with choices that a skip or an early end can reach. An author who needs the answer puts the talk into a `block` with `skippable: false`. Inside a `parallel` with `until` or `maxTicks` that is an error, so there the talk goes after the `parallel`.
- **One runner plays both kinds, step by step.** A setpiece can hold the controls for the shot that shows the bridge falling, give them back for the run across it, and hold them again at the end. `sequenceHolds` answers for the steps that run now. A `parallel` step with no value of its own holds the controls while any lane does.
- One controls-holding step runs per player, as now. A second sequence that reaches one waits for the first to let go. Any number of playable steps may run side by side. The camera request with the highest priority wins.
- When the controls come back, a key that was held down the whole time counts only after it is released. The existing `masked` input rule does this.

**Finding out why a sequence hangs.** `Remote` has five methods for it (section 6.6), and they need no code in the game.

- `sequence.state` returns `SequenceState` for every run. `director.state` returns the phase, the tension and the goals.
- `sequence.breakpoints` takes a list of step paths. The marks live in the tool and never in the file or the save. After each tick the tool compares the paths with those from before. When a marked step has begun, it goes back to the tick before, by the memento, and pauses there.
- `sequence.step` goes on until the next step begins in any lane, or in the lane that is named. `sequence.continue` goes on to the next mark.
- Pausing and going on are the same as in section 12.5, so a replay is not changed by it.

**Two format steps, in two units.** Format 2 adds an id to each step: `step-3` for the third one, by the rule in section 4.3. That is A-14a and changes no hash, because a run still saves `at`. Format 3 has the forms above. That is A-27. It changes the saved form of a run, so a save made in the middle of a sequence goes through a version step that turns `at: 2` into the path `['step-3']`. The recorded plays that stop inside a sequence get new hashes, and the unit lists them. The kind `rules` goes the same way: A-14a gives ids to its conditions and actions, and A-27a adds `filter`, `else`, `any`, `all` and `named`. `near` and the filter of a sequence come in A-27, and `inside` comes in A-28 with the effectors.

**Game Director.**

```ts
export type DirectorFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'director'
  /** In the order of the story. A new game starts in the first one. While a phase is active, its parents are too. */
  phases: readonly {
    id: string
    parent?: string
    /** Brings the game here when it begins to hold. Without it only the start or the action `phase` does. */
    when?: readonly Condition[]
    enter?: readonly RuleAction[]
    leave?: readonly RuleAction[]
    music?: string
  }[]
  /** Ticks in one game day. Brains and schedules read the same clock. */
  dayTicks?: number
  pacing?: {
    /** A quality from 0 to 1. */
    quality: string
    /** What raises it: an event, and how much at full strength. */
    raise: readonly { id: string; event: string; amount: number }[]
    fallPerSecond: number
    /** From calm to peak. `stayTicks` is the least time in a band, so it cannot flicker. */
    bands: readonly { id: string; label: string; from: number; stayTicks?: number; then?: readonly RuleAction[] }[]
    /** Rest after a peak, in ticks. Nothing raises the quality during it. */
    restTicks?: number
  }
}
/** Names and limits for the numbers that rules use. */
export type WorldStateFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'worldState'
  qualities: readonly ({ id: string; label: string } & (
    | { type: 'flag'; start: boolean }
    | {
        type: 'number'
        start: number
        least?: number
        most?: number
        /** From low to high. `trust` can read as stranger, friend or family. */
        names?: readonly { id: string; label: string; from: number }[]
      }
  ))[]
}
export type MissionFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'mission'
  label: string
  startWhen?: readonly Condition[]
  beats: readonly {
    id: string
    label: string
    /** A goal id, a sequence id, or both. */
    goal?: string
    sequence?: string
    doneWhen?: readonly Condition[]
    then?: readonly RuleAction[]
    checkpoint?: boolean
  }[]
  failWhen?: readonly Condition[]
  onFail?: 'checkpoint' | 'restart' | 'end'
}
export type ScheduleFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'schedule'
  /** The first row that fits the hour and its conditions is used. */
  rows: readonly { id: string; fromHour: number; when?: readonly Condition[]; want: string; place?: string }[]
}
export type MusicFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'music'
  /** Seconds to cross from one state to the next. Default 1.5, as today. */
  fadeSeconds?: number
  /** For changes that wait for a beat or a bar. A file with none changes at once, as today. */
  tempo?: MusicTempo
  states: readonly {
    id: string
    /** For entering this state only. */
    fadeSeconds?: number
    layers: readonly { id: string; sound: string; quality?: string; from?: number; to?: number }[]
  }[]
  /** How to go from one state to another. Where none fits, the crossfade above is used. */
  transitions?: readonly MusicTransition[]
}
export type MusicTempo = { beatsPerMinute: number; beatsPerBar: number }
export type MusicTransition = {
  id: string
  from: string | '*'
  to: string
  /** When the change begins: at once, on the next beat, on the next bar, or when the playing part ends. */
  at: 'now' | 'beat' | 'bar' | 'end'
  /** The length of the crossfade in beats. The `fadeSeconds` of the file when left out. */
  fadeBeats?: number
  /** A `sound` that plays once over the change. */
  stinger?: string
}
/** What a `sound` plays when it is made of other sounds. It is the field `source` of the kind `sound`. */
export type SoundSource =
  /** One of the pool for each play, never the same twice in a row. */
  | { type: 'randomizer'; pool: readonly { id: string; sound: string; weight?: number }[]; pitchSpread?: number; gainSpread?: number }
  /** All at once on one clock, sample for sample. A stem's gain may follow a quality, as a music layer does. */
  | { type: 'synchronized'; stems: readonly { id: string; sound: string; gain?: number; quality?: string; from?: number; to?: number }[] }
  /** Clips with a tempo, and how to go from one to the next. */
  | { type: 'interactive'; tempo: MusicTempo; start: string; clips: readonly { id: string; sound: string }[]; transitions: readonly MusicTransition[] }
  /** One after another, or shuffled, with a crossfade between two. */
  | { type: 'playlist'; order: 'sequence' | 'shuffle'; fadeSeconds?: number; loop?: boolean; sounds: readonly { id: string; sound: string }[] }
/** Where sound flows before it reaches the player. The kind `audioBusLayout`, stored as `config/audio.json`. */
export type AudioBusLayout = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'audioBusLayout'
  /** `master` is always there and names no `to`. Every other bus names the bus that it flows into. */
  buses: readonly {
    id: string
    label: string
    to?: string
    /** From 0 to 1. 1 when left out. */
    gain?: number
    /** The player setting that turns it, such as the music volume. */
    setting?: string
  }[]
}
export type GameDirector = {
  phase(simulation: SimulationView | Simulation): string
  tension(simulation: SimulationView | Simulation): number
  goals(simulation: SimulationView | Simulation): readonly {
    id: string
    status: 'locked' | 'open' | 'done' | 'closed'
  }[]
}
```

**How a phase starts and changes.** `stateMachine` holds the active phase and answers whether a parent is active (`isIn`). It chooses nothing. The Game Director chooses once per tick, in its place in the fixed order at the end of this section, and makes at most one change:

1. **A new game starts in `phases[0]`.** Its `when` is not tested. In the first tick `enter` runs for its parents, from the outermost in, and then for the phase itself. The lists of the others are only noted in that tick.
2. **An action comes first.** If the action `phase` asked for a phase since the last turn, that phase wins over every `when`. If it was asked for twice, the last request counts.
3. **Then the lists.** A `when` counts in the tick in which it *begins* to hold: it holds now, and it did not in the turn before. So a flag that stays set does not pull the game back into a chapter that is over.
4. **If several begin to hold in one tick, the last one in the file wins,** because phases are listed in the order of the story. The others count as seen. They come back only when they stop holding and begin again.
5. **The Game Director walks the parents itself.** `stateMachine.replace` runs `leave` and `enter` for the two phases alone and never for their parents (measured, `state-machine.ts:84-88`). It stays as it is, and it gets no `leave` or `enter` from the file. The Game Director looks for the nearest phase that contains both the old and the new one, where a phase contains itself. It runs `leave` from the old phase outwards and `enter` from there inwards to the new one. The shared phase itself runs neither. All of it happens in one tick.

With `storm` and `calm` inside `act-2`, and `bell` inside `act-3`:

| From | To | Runs, in this order |
| --- | --- | --- |
| A new game | `storm` | `enter` of `act-2`, `enter` of `storm` |
| `storm` | `calm` | `leave` of `storm`, `enter` of `calm` |
| `storm` | `bell` | `leave` of `storm`, `leave` of `act-2`, `enter` of `act-3`, `enter` of `bell` |
| `act-2` | `storm` | `enter` of `storm` |
| `storm` | `act-2` | `leave` of `storm` |
| `storm` | `storm` | Nothing |

The music is that of the active phase, or of its nearest parent that names one.

The save holds the active phase, the open request, and the ids of the lists that held in the last turn. So a load, a rollback and a replay choose the same phase. `automata check` reports an empty `when` and an unknown `parent`, and warns about a phase that no file can reach.

- Everything the Game Director decides is saved state. The decision *which* music state applies is made in `onTick` and emitted as an effect. *How* it fades stays in today's audio director, which runs on the page and never feeds back.
- **Named values.** Today a rule compares a quality with a bare number, such as `trust >= 40`. With a `worldState` file a condition can say `{ "type": "named", "name": "trust", "is": "friend" }`. It is true from that name's `from` up to the next one. The saved value stays a number, so saves and hashes do not change. `automata check` reports a name that does not exist. A list of names is what an editor shows as a menu.
- **Music crossfade.** `fadeSeconds` is a fixed 1.5 in `audio/director.ts` today. It becomes a setting on the file, on one state, and on the call: `playMusic(simulation, 'storm', { fadeSeconds: 4 })`. 0 is a cut. The default keeps today's sound. `resume` exists in `audio/director.ts` today, and the action `music` passes it on.
- **Music that keeps time (A13, unit A-27d).** A crossfade in the middle of a bar sounds wrong. With `tempo`, a `transitions` row says when a change of state begins, `at` a beat, a bar or the end of the part, and it may play a `stinger` over the change. A file with no `tempo` and no `transitions` behaves as above, and the default crossfade sounds as today.
- **Sounds made of sounds (A13, units A-27c and A-27d).** A `sound` is a file, a small voice, or a `source`:

  | `type` | What it does | Unit |
  | --- | --- | --- |
  | `randomizer` | Plays one sound of its pool, by weight, with a spread of pitch and gain. With more than one in the pool it never plays the same one twice in a row. So ten footsteps need one `sound` and no code. | A-27c |
  | `playlist` | Plays its sounds in order or shuffled, with a crossfade between two | A-27c |
  | `synchronized` | Starts all stems at one time of the audio clock, so they stay together sample for sample. A stem comes in and goes out with a quality, as a music layer does. | A-27d |
  | `interactive` | Clips with a tempo and the same `MusicTransition` rows as `music`. A second `playSound` of a sound that is playing, with another `clip`, asks for that clip, and the row decides when it comes. | A-27d |

  A source names other `sound`s, and those may have sources too. `automata check` reports a circle and a pool with no entry. **One player runs all of it.** The audio director plays a `music` file as an interactive source whose clips are the states and whose stems are the layers of a state. So the kind `music` adds the director's states, qualities and pacing, and no second way to keep time.
- **None of this enters the simulation.** A tick still emits the same effects: play this sound, go to this music state. Which sound of a pool is heard is worked out on the page from the id and the tick of that effect with a seed of its own, and never with the game's `random`. On which beat a change lands is read from the audio clock. So no state hash changes, a replay sounds the same, and `sound.heard` names the sound that really plays (section 6.6).
- **Buses are a file (A13, unit A-27c).** Today four names are written in code: `master`, `music`, `effects` and `background` (*measured*, `audio/audio.ts`). The kind `audioBusLayout` makes the list content, and a `sound` names its bus by id. A game with no file gets those four, each flowing into `master`, and sounds as before. The layout that a tool offers for a new game is `master` with `music`, `effects`, `voice` and `ambience` below it. The check reports a bus that does not exist, a `to` that leads in a circle, and a second `master`. A bus says in `setting` which player setting turns it, so saved volumes keep their keys. A-27c makes the routing and the gain. What else a bus does to its sound, such as an equalizer, a reverb, a low pass or ducking, comes in M4B.7, which adds a list of effects to a bus. Sound round the head and walls come there too.
- **A mission has no engine of its own.** It puts goals and sequences in order. The rule manager tests its conditions, `completeGoal` marks its goals, and the sequence runner plays its beats. Its only saved state is the id of the current beat.
- **A schedule moves out of the brain file** so ten villagers can share one. `brain` names it. Rows written inside a `brain` file still work, and both use today's `scheduleScore`.
- Pacing changes numbers that rules read. It never changes damage or input timing in secret. A game must name the quality in its own rules to use it.
- Phases, goals, brains and rules keep their current functions. `directorModule()` in `extensions` runs them in one fixed order: clock, rules, phases, missions, goals, brains, pacing, music.

### 12.2 Asset settings that survive a re-import

Today `asset prepare` writes `public/models/<id>/manifest.json` with the options from the command line. Running it again with other options replaces them. An author's choices have no home.

```ts
export type AssetSettings = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'assetSettings'
  class?: string
  /** This is pixel art, and section 9.6 applies to it. */
  pixelArt?: PixelArtSettings
  /** The same for pictures inside a `.glb`, by their name or their number in the file. */
  images?: Record<string, { pixelArt?: PixelArtSettings }>
  up?: 'y' | 'z'
  scale?: number
  pivot3D?: Vector3D
  camera?: 'world' | 'props'
  /** By the name in the source file. */
  materials?: Record<string, { material: string }>
  meshes?: Record<string, { hidden?: boolean; collider?: 'none' | 'box' | 'hull' | 'mesh'; tags?: readonly string[] }>
  clips?: Record<string, { clip: string }>
  /** Which joint of the source plays which part of a body, so that its clips fit another skeleton. Section 12.4. */
  boneMap?: BoneMap3D
  levels?: { near?: number; middle?: number }
  budget?: { triangles?: number; splats?: number; textureMegabytes?: number }
}
export type PixelArtSettings = {
  maxColours: number
  /** A `palette` id. */
  palette?: string
  /** The size that one drawn pixel had in the raw picture. 1 means that the file is right as it is. */
  cell?: number
  /** Who made the picture, as the author says. */
  origin: 'hand' | 'ai' | 'photo' | 'unknown'
  /** The digest of the picture before cleaning, so the same raw picture is known again. */
  rawSha256?: string
  /** What in the raw file spoke for `origin`, such as the name of a text field that an image model writes. */
  originSign?: string
}
```

- **No result is stored.** The file holds what the author wants and where the picture comes from. It never holds "checked" or a report, because anybody could write that. Each check looks at the pixels again.
- The file is `content/assets/<id>.meta.json`. It is content: annotated, versioned, edited with ops and in the reference graph. It is not beside the model, because `checkModels3D` refuses unknown files in a prepared folder and `intake/` is not in Git.
- `asset prepare` reads it, applies it and never writes it, except to make a first one. Command-line options that differ from it are an error that shows both values.
- **After a re-import,** a setting whose mesh, material or clip name is gone stays in the file and is reported as unused. A new name is listed. Nothing is dropped in silence.
- `manifest.json` stays the generated record of source digest, outputs and measured sizes.
- **An asset and its settings file share one `uid` (A13).** A model or a picture cannot hold a line of its own, so its settings file does (section 4.2), and the row of the asset in the manifest holds the same value. An asset with no settings file has its `uid` in that row alone. A moved asset is found by its digest, and its settings by the id (section 4.11). `asset prepare` never changes a `uid`, and it is in no `optionsHash`.
- **`boneMap`** says how the skeleton of an imported model lines up with a human body. `asset prepare` writes a first one when the joint names of the source are ones it knows, and the author corrects it. Until M4A.1 nothing moves by it. `automata check` tests it now, by the rules of section 12.4.

**A picture with no mark (A-32).** Until this unit only a picture with a sidecar is checked (section 9.6). From here on `automata check` and `asset prepare` also look at pictures that nobody marked:

1. *Which ones.* In 2D: each picture that a sprite, a clip or a tilemap uses in a game with `pixelArt` on. In 3D: each texture of a material that is drawn without smoothing. In both: every picture inside a `.glb` that such a material uses.
2. *What it says.* A picture with no `pixelArt` in its settings is a problem: `hero.png is drawn as pixel art and has no settings. Run automata asset prepare hero.png, or say in content/assets/hero.meta.json where it comes from.` `asset prepare` writes the first settings with `origin: 'unknown'` and what it found.
3. *Then the four rules apply,* also to a picture with `origin: 'hand'`. Its author chooses `maxColours`.
4. *Inside a `.glb`* the check reads the embedded PNG. A JPEG there is always a problem, because it cannot hold exact colours. `asset prepare` cleans the picture and writes the `.glb` again.

**Budgets.** `asset-budget` already checks triangles and texture bytes by class and by Modern tier. The unit adds splat count, GPU memory and bundle size, and reads limits from three places. The strictest wins: the class table, the asset's own `budget`, and the `limits` of each `ExportTarget` enabled in `config/export.json`. `automata check --target itch` reports each excess with the asset, the number, the limit and where the limit came from.

### 12.3 Prefabs, instance overrides and links between sectors

The rules here hold for `scene2D` too. Prefabs exist in `scene3D`: `prefabs`, `prefab` on an object, and `overrides` keyed by the path inside the prefab. Portals exist in `environment3D` with `from`, `to`, `oneWay`, `cost` and `door`. `resolveScene3D` already expands nested prefabs and rejects a loop. The contract closes four gaps.

1. **Per-field overrides.** An override today is merged one level deep, so it replaces the whole `components` value. It becomes a deep patch by field, so changing one lamp's strength keeps the other fields linked to the prefab. `resolveScene3D` returns, for each field, whether it is inherited or overridden.
2. **Prefabs in their own file.** A new kind `prefab3D` can be used by many scenes. A prefab inside a scene stays legal. Nesting and the loop error work as they do now.
3. **Ops on instances.** A `set` on an instance path writes the override. A `set` with no `to` removes it, which is "revert to prefab". "Apply to prefab" is one transaction that sets the prefab field and removes the override. An override is written down even when it equals the default, because leaving it out would mean "follow the prefab".
4. **Links between scenes.** A door area (`area3D` of kind `door`) already names a level and the door to arrive at, and `areaLinks3D` checks it. A portal gains the same power: `to` may be `{ environment, sector, portal }`. The reference graph checks both ends. Crossing either one uses the load boundary in rule S8.

**Code and JSON parity.** `prefab3D({...})` and `scene3D({...})` in TypeScript parse with the same schema, and `writeContent` turns the value into the same file. A test builds one scene both ways and compares bytes and hashes.

### 12.4 Animation states, frame markers and gameplay tags

```ts
/** One machine of states. In `core`, and the same for 2D and 3D. */
export type AnimationLayer = {
  id: string
  start: string
  states: readonly { id: string; clip: string; speed?: number; speedFrom?: string; loop?: boolean }[]
  transitions: readonly {
    id: string
    from: string | '*'
    to: string
    when: readonly { parameter: string; is: '==' | '!=' | '>' | '>=' | '<' | '<='; value: number | boolean }[]
    afterEnd?: boolean
    /** 0 or absent in 2D, because two drawn frames cannot be mixed. The 2D schema has no such field. */
    blendTicks?: number
  }[]
}
export type AnimationParameters = Readonly<Record<string, 'number' | 'boolean' | 'trigger'>>
export type AnimationFile3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'animation3D'
  parameters: AnimationParameters
  /** `joints` are those that the layer moves. The whole body when absent. */
  layers: readonly (AnimationLayer & { joints?: readonly string[] })[]
  /** A state of a layer may name one of these ids as its `clip`. */
  blendSpaces?: readonly BlendSpace3D[]
  /** Corrections to the pose, applied in this order after the layers. */
  modifiers?: readonly SkeletonModifier3D[]
}
export type AnimationFile2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'animation2D'
  parameters: AnimationParameters
  /** Each state names a `clip2D`. A later layer is drawn over an earlier one, such as a weapon over a body. */
  layers: readonly AnimationLayer[]
}
export type ClipFile3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'clip3D'
  source: { model: string; clip: string }
  framesPerSecond: number
  loop: boolean
  markers: readonly { id: string; frame: number; name: string; data?: Json }[]
  /** Values that the clip moves beside its joints. */
  propertyTracks?: readonly PropertyTrack[]
}
/** The same payload in 2D and 3D. Two events, so a game with both can tell them apart. */
export type ClipMarker = { entity: Entity; clip: string; marker: string; name: string; data?: Json }
export declare const clipMarker3D: EventKey<ClipMarker>
export declare const clipMarker2D: EventKey<ClipMarker>
export declare function setAnimation3D(simulation: Simulation, entity: Entity, name: string, value: number | boolean): void
export declare function setAnimation2D(simulation: Simulation, entity: Entity, name: string, value: number | boolean): void

/** Clips laid out along one parameter or two, and mixed by how near each one is. */
export type BlendSpace3D = {
  id: string
  /** The name of a number parameter. */
  x: string
  /** A second one makes the line a field. */
  y?: string
  points: readonly { id: string; clip: string; x: number; y?: number }[]
  /** Plays every clip at the same share of its length, so the feet stay in step. */
  sync?: boolean
}
/** The share of each point for these values, by the id of the point. Pure. The shares add up to 1. */
export declare function blendWeights3D(space: DeepReadonly<BlendSpace3D>, x: number, y?: number): Readonly<Record<string, number>>

/** Where a modifier points or reaches. */
export type ModifierTarget3D = { subject: string } | { socket: string } | { position3D: Vector3D }
/** One correction to a pose. `weight` is 1 when left out, and a parameter name fades it in and out. */
export type SkeletonModifier3D = { id: string; weight?: number | string } & (
  | { type: 'lookAt'; joint: string; target: ModifierTarget3D; maxDegrees?: number }
  | { type: 'aim'; joint: string; target: ModifierTarget3D; axis3D?: Vector3D }
  | { type: 'twoBoneIK'; root: string; middle: string; tip: string; target: ModifierTarget3D; pole?: ModifierTarget3D }
  | { type: 'fabrikIK'; root: string; tip: string; target: ModifierTarget3D; iterations?: number }
  /** Lays a chain of joints along a `path3D`. */
  | { type: 'splineIK'; root: string; tip: string; path: string }
  | { type: 'springBone'; joints: readonly string[]; stiffness: number; damping: number; gravity?: number }
  | { type: 'boneConstraint'; joint: string; source: string; copy: readonly ('position' | 'rotation' | 'scale')[] }
  /** Plays the clips of another skeleton through the two bone maps. `from` is a base figure template or a model asset. */
  | { type: 'retarget'; from: string }
  /** Hands joints to the physics. `blend` 0 follows the clip and 1 is a rag doll. A parameter name fades between them. */
  | { type: 'physicalBone'; joints: readonly string[]; blend: number | string }
)

/** The parts of a human body that a clip can be moved between. */
export type HumanBone3D =
  | 'hips' | 'spine' | 'chest' | 'neck' | 'head'
  | 'leftShoulder' | 'leftUpperArm' | 'leftLowerArm' | 'leftHand'
  | 'rightShoulder' | 'rightUpperArm' | 'rightLowerArm' | 'rightHand'
  | 'leftUpperLeg' | 'leftLowerLeg' | 'leftFoot' | 'leftToes'
  | 'rightUpperLeg' | 'rightLowerLeg' | 'rightFoot' | 'rightToes'
/** Which joint of one skeleton plays which part. The value is the name of a joint. */
export type BoneMap3D = Readonly<Partial<Record<HumanBone3D, string>>>

/** A value that a clip moves beside its joints or pictures: the strength of a light, the tint of a thing, a number of the game. */
export type PropertyTrack = {
  id: string
  target:
    /** A field of a trait of the entity that plays the clip. */
    | { trait: string; field: string }
    /** A field of a thing in the scene, by its path, as `changeObject3D` and `changeObject2D` write it. */
    | { object: string; field: string }
  /** In the order of `at`, which counts frames in a `clip3D` and ticks from the start in a `clip2D`. */
  keys: readonly { id: string; at: number; value: number; ease?: EaseName | 'step' }[]
}

/** A component. A way between two places that the walkable ground does not join. */
export type NavigationLink3D = {
  /** The other end. This end is the place of the thing itself. */
  to3D: Vector3D
  bothWays?: boolean
  /** How an agent crosses. A game may add a name, and its own code plays the move. */
  type: 'jump' | 'climb' | 'ladder' | 'portal' | (string & {})
  /** Added to the length of a route that uses it. 0 when left out. */
  cost?: number
  /** Open only while these hold. */
  when?: readonly Condition[]
}
/** A component. A thing that agents steer round while they walk, with no new bake: a crate, a cart, a crowd. */
export type NavigationObstacle3D = {
  /** Metres. */
  radius: number
  height?: number
}
```

- **One runner for both.** Choosing the next state is a pure function in `core`. It reads the parameters and the tick and knows nothing of joints or pictures. `animation3D` gives its answer to the clip layers below. `animation2D` gives it to `playClip2D` (section 3.9), whose clip a `sprite2D` on the stage and a `sprite3D` in the world both show (A17). One test runs the same file, apart from its clips, through both and compares the states tick by tick.
- In 3D the runner drives today's clip layers (`playClip3D`, `clips3D`, `pose3D`), which already count ticks in saved state. A character's walk code can still add layers after it.
- **Marker rule, for `clip3D` and `clip2D`.** A clip layer has a position before and after each tick, in clip ticks. A marker fires when `before < marker <= after`. A marker at frame 0 fires on the tick the clip starts. A loop is split at its end, so a marker at the last frame and one at the first both fire. A fast clip that passes three markers in one tick fires all three, in frame order and then by id.
- Entities are visited in serialized order. A layer that is blending out fires no markers.
- Markers fire in `onTick`, in the phase `late`, never from the renderer. They count game ticks, so a freeze holds them. A dropped frame cannot skip a footstep or a hitbox.
- A marker is only an event. Rules, observers and sequences decide what it means. `sound`, `effect` and `hitbox` are documented names with a standard `data` shape. A game can use any other name.

**Blends, corrections and tracks (A13, unit A-28a).** Three things are data here that are code in a game today. Each is optional, and a file with none of them runs as above.

- **`blendSpaces`.** A walk that becomes a run needs more than two states. A blend space lays clips along a parameter, such as `speed`, and `blendWeights3D` gives each its share. On a line the two neighbours of the value share by distance. In a field the points are cut into triangles once, when the file is read, and the triangle that holds the value shares by area. A value outside the points takes the nearest edge. The shares drive today's clip layers, which already mix. In 2D two drawn frames cannot be mixed, so `animation2D` has no blend space.
- **`modifiers`.** After the layers have made a pose, a figure needs corrections: the head turns to a thing, a hand reaches a handle, a tail swings. Today each is a call in a game's own code, and two of them can fight over one joint. The list puts them in one order, in the file. The runner applies it from first to last, once per tick, after the layers. So the order is saved, and a replay repeats it. A game's walk code can still add layers before it.

  | `type` | What it does | Moves a joint from |
  | --- | --- | --- |
  | `twoBoneIK` | Bends a limb so that its tip reaches the target. It is today's two-bone solver, called from the list. | A-28a |
  | `lookAt`, `aim` | Turns a joint to a target, the second along an axis of its own | M4A.1 |
  | `fabrikIK`, `splineIK` | Reaches with a chain of any length, or lays the chain along a `path3D` | M4A.1 |
  | `springBone`, `boneConstraint` | Lets joints swing after the body, or copies the place or the turn of another joint | M4A.1 |
  | `retarget` | Plays the clips of another skeleton through the bone maps | M4A.1 |
  | `physicalBone` | Hands joints to the physics, up to a rag doll | M4B.7 |

  A-28a makes the list, its order, its place in the tick and the first row. The other rows are read, checked, saved and shown from A-28a on, and they move nothing before their unit. `automata check` says so for each one in a file, as a note with the milestone, so nobody waits for a result that cannot come. The check also reports a joint that the figure does not have, as a problem. Two modifiers that write one joint are no problem, because the list is their order and the later one has the last word. For them the check writes a note that names the joint and both modifiers in the order in which they run, so an author sees that the order was meant.
- **`propertyTracks`.** A clip often moves more than joints: a torch brightens while the arm rises, and a door's lamp turns green on the last frame. A track holds keys for one number. It is written in `onTick`, in the phase in which markers fire, from the position of the clip alone, so a seek, a rollback and a replay give the same value. Between two keys the value is mixed with `ease`, or held with `step`. A track names a field of a trait or of a thing in the scene. `automata check` reports a target that does not exist and a field that is not a number. Two clips that write one field in one tick are an error with both names.
- **`boneMap`.** `HumanBone3D` names 21 parts of a body. A base figure template (section 12.8) and an imported model (section 12.2) each say which of their joints plays which part. A map needs `hips`, `spine`, `head` and the three parts of each arm and leg. `automata check` and `validate-template` report a part that is missing, a joint that does not exist and a joint that is named twice. Moving a clip from one skeleton to another by two maps is the modifier `retarget`, in M4A.1. That modifier works while the game runs, and it is not the build step of A25 (section 10.5), which fits an openly licensed BVH dataset onto the `boneMap` of a base figure template, writes a deterministic GLB and `clip3D` files, and so needs no `retarget` modifier while the game runs.

**Mouth shapes.** `viseme3D(cues, tick)` exists today. It mixes a list of cues, each with a tick and three numbers: `mouth`, `jawDrop` and `round`. Nothing makes that list yet. A-28 adds names for the shapes and two pure functions that make the list, so a preview and the game always agree.

```ts
export type MouthShape3D = 'rest' | 'closed' | 'narrow' | 'open' | 'wide' | 'round' | 'teeth' | 'tongue'
/** What each shape sets on the face. */
export declare const mouthShapes3D: Readonly<Record<MouthShape3D, Omit<SpeechCue3D, 'tick'>>>
/** From the letters of a line and the speed it is read at. The same speed that the subtitle uses. */
export declare function textCues3D(text: string, startTick: number, ticksPerLetter: number): readonly SpeechCue3D[]
/** From a list that somebody made for a voice file. It is the field `mouth` of the `sound` kind. */
export declare function markerCues3D(
  markers: readonly { readonly tick: number; readonly shape: MouthShape3D }[],
  startTick: number,
): readonly SpeechCue3D[]
```

A letter that has no shape of its own, as in Chinese, opens and closes the mouth once. The text is read as Unicode characters in form NFC, so the result does not depend on the machine. Making the markers from the loudness of a voice file is optional and belongs to M4A.1.

**Gameplay tags.** One documented set of components works on objects in scenes, sectors and environments. The existing ones keep their names. Each new one has a 2D form with the same fields.

| Component | State | Data |
| --- | --- | --- |
| `body3D`, `region3D`, colliders | Exists | Shape, friction, `layer`, `mask`, `sensor` |
| `area3D` | Exists with kinds `gravity`, `danger`, `death`, `checkpoint`, `door`, `win` and `final` | No new kind. A general trigger is an effector, so there is one way to make one. |
| `fadeable` | Exists for built bodies | The camera may fade it |
| `aimTarget3D` | Exists | Aim help radius |
| `navigation3D` | New | `walkable`, `blocked` or a travel cost. The build step reads it. |
| `navigationLink3D` | New, unit A-28b | Two ends, a type and a cost, for a jump, a climb, a ladder or a portal. The build step writes it beside the walkable ground. |
| `navigationObstacle3D` | New, unit A-28b | A radius that agents steer round with no new bake |
| `interact3D`, `interact2D` | New | A list of options, below |
| `area2D` | New | The 2D form of `area3D`, with the kinds `danger`, `death`, `checkpoint`, `door` and `win` |
| `effector3D`, `effector2D` | New | Wind, force, drag, trigger or an extension's effect. Section 7.2. |

```ts
export type Interact = {
  /** Metres in 3D, pixels in 2D. */
  reach: number
  options: readonly {
    id: string
    /** A words key. */
    label: string
    when?: readonly Condition[]
    holdTicks?: number
    then: readonly RuleAction[]
  }[]
}
export type Interact3D = Interact
export type Interact2D = Interact
/** Fires when an option is chosen, after its `then` ran. `target` was used, and `subject` used it. */
export declare const interacted: EventKey<{ target: string; option: string; subject: Subject; player?: number }>
```

`reach` is measured from the thing of the player to the thing with the options, both found as in section 2.6. Both feed today's `hint` list, whose `nextLit` already moves between several options for one or several things. It adds data and no new prompt. What an option does stands in its own `then`. The event `interacted` is for others that want to know: a rule or a running sequence that waits for the lever, with `filter: { "target": "lever" }`.

**Links and obstacles for walking (A13, unit A-28b).** The walkable ground of a built environment is one sheet. A gap that a character jumps, a ledge it climbs and a ladder are not on it. `navigationLink3D` says that two places are joined all the same, and how. `navigationObstacle3D` marks a thing that stands in the way now and may be gone in a minute. A-28b adds the two components with their fields, and three checks: each end of a link lies within half a metre of walkable ground, a link does not join a place to itself, and an obstacle has a radius above zero. The build step writes the links beside the walkable ground. **An environment with no link is built to equal bytes,** so no bake digest changes. Finding a route across a link, playing the move, and steering round obstacles and other agents are runtime work for M4A and M4B.7 (section 10.5). Until then the check notes for each one that agents do not use it yet.

**A navigation mesh beside the walkable sheet (A16, unit A-28b).** The one sheet cannot hold a second floor. An environment may ask for a navigation mesh, and then the build step also writes one, in a file of its own beside the built environment. `navcat` 0.5.0 makes it (section 8.6). The file is in no existing output, so an environment that does not ask is built to equal bytes. Four rules come with it:

1. *The mesh is baked on one machine and shipped.* Making it calls the engine's own `Math.cos` for the slope limit, so a second machine may give other bytes. Finding a path over a finished mesh gave equal results in V8 and JavaScriptCore.
2. *A crowd of `navcat` is never game state.* It holds functions and shared references, and a crowd restored from JSON took another course in the audit. Position and steering stay in framework state. No crowd enters a hash, a memento, a replay or a rollback.
3. *A path is read with its flags.* A goal that cannot be reached comes back as a success with the flag `PARTIAL_PATH`. The framework's function returns a partial path under that name and never as a whole one.
4. *`worlds/agents` and `extensions/paths` stay.* They use whole-number costs with fixed tie-breaking, and they feed the state hash.

A-28b writes the mesh and its file format. Agents that walk it come in M4B.7.

### 12.5 Time travel, inspection and test states

`recordRound` keeps a memento every 300 ticks and up to 36,000 ticks of input. `seekRound` returns to any tick in that range. This becomes one development tool.

**Going back a little is fast.** For the last 600 ticks, which is ten seconds, the tool keeps a memento every 30 ticks. A slider that a person drags there replays at most 29 ticks for each step. When a memento leaves that window it stays only if its tick is a multiple of 300. So there are at most 20 more than today. A game whose memento is large can choose a wider step, and the tool shows the memory they use.

```ts
export type WorldSnapshot = { readonly tick: number; readonly hash: string; readonly saved: Json }
/** One condition as it was tested. A group holds the conditions inside it. */
export type ConditionTrace = {
  readonly id: string
  readonly passed: boolean
  /** The value that was found, and the one that was asked for. Absent for a group. */
  readonly found?: Json
  readonly needed?: Json
  readonly of?: readonly ConditionTrace[]
}
export type RuleTrace = {
  readonly tick: number
  readonly rule: string
  readonly trigger: string
  readonly passed: boolean
  /** All of them, also those after the first one that failed. */
  readonly conditions: readonly ConditionTrace[]
  /** Which list of actions ran. */
  readonly ran: 'then' | 'else' | 'nothing'
}
export type TimeTravel = {
  readonly first: number
  readonly last: number
  readonly tick: number
  readonly paused: boolean
  pause(): void
  resume(): void
  /** Plays recorded input if there is any, otherwise empty input. */
  step(ticks?: number): void
  seek(tick: number): void
  snapshot(): WorldSnapshot
  restore(snapshot: WorldSnapshot): void
  /** Everything recorded so far as an ordinary Play file. */
  play(): Json
  inspect: {
    entities(query?: { trait?: string }): readonly { entity: number; traits: Readonly<Record<string, Json>> }[]
    rules(since?: number): readonly RuleTrace[]
    changes(since?: number): readonly { tick: number; key: string; before: Json; after: Json }[]
  }
}
/** On a page. Added by `developModule()`. */
export declare const timeTravel: RendererKey<TimeTravel>
/** In Node, from a recorded play. */
export declare function createTimeTravel(plan: EnginePlan, content: ContentSet, play: Json): TimeTravel & Disposable

export type TestStateFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'testState'
  label: string
  from:
    | { play: string; tick: number }
    | { save: string; version: number }
    | { start: Start; commands?: readonly { tick: number; command: Command }[] }
  expect?: { hash?: string; phase?: string; scene?: string }
}
```

- **What changed, tick by tick.** `changes` compares the state before and after each tick, as rule S14 describes. When three ticks run in one frame, it still reports three.
- Seeking replays from the nearest memento. It equals a fresh replay to that tick. Sounds and rumble asked for on the way are dropped, as `seekRound` documents now.
- Playing on from an earlier tick starts a new branch. The recording after that tick is offered as a file before it is dropped.
- `rules` shows rules that were tested and failed as well as those that fired. Today `firedRules` lists only those that fired. The trace is an effect and is not in the hash. It has one entry for each condition, with the value found and the value needed, so "why did it not fire" has an answer. To collect them all, the trace tests also the conditions after the first failure. That happens only while a tool listens, and only for conditions that change nothing, which is a rule for `custom` ones too.
- On a page it exists only with `developModule()`, which A-30a makes for it. A-30b adds the bridge and the three commands to that module. A production build does not contain it. Each extra simulation it opens is made with `using`, so its Koota world is freed (rule S25).
- **Test states** live in `tests/states/`. `automata play --state <id>` opens one. A state whose commands or play hold one of the three development commands of section 6.6 needs `developModule()`, and the tools add it. `Remote` lists the states, and tests and screenshots start from them.
- **Migrations are tested by them.** `automata check` loads every state with a `save` through the version steps and compares `expect`. A pull request that raises the game's version must add one save from the version before it.
- **Two players on one machine.** `previewRoom({ players: 2, delayTicks, lossShare })` opens two clients through the existing `RoomPort`, using the `sameBrowser` host in `rooms`. Closing it destroys both. Delay and loss use a seed, so a bad case can be run again. It adds no server.

### 12.6 References, canonical files, groups and Git

These are in section 4: canonical JSON in 4.5, the machine-readable graph and safe rename in 4.11, transaction groups in 4.4 and Git reconciliation in 4.10.

An agent's work is one group. A person sees one label and accepts or reverts it whole. Reverting later still works if nobody has touched the same paths since. If somebody has, the conflicts are listed and nothing is changed.

### 12.7 Shared material, and seeded emitters for 2D and 3D

`Material3D` is in section 5.6 and serves both looks from one file. Since A17 it also serves a sprite, on a 2D stage and in a 3D scene, and its `shading` says how each thing takes light (rule S30). There is no material for 2D alone.

The schema for emitters exists in `effects3D` as `particles`, with a `seed`, a count, a life, a speed range and a `lessMotion` choice. A search finds no runtime code that draws them. Today's only burst is `drawPuff3D`. The contract moves the schema into its own kind `emitter` in `core`, fixes the evaluation rule and adds the runtime in A-25f. One field is renamed: `colors` becomes `colours`. The feel table names an emitter by id, in 2D and in 3D.

```ts
export type Emitter = {
  format: 1
  readonly id: string
  kind: 'emitter'
  seed: number
  count: number
  life: number
  size: number
  speed: { least: number; most: number }
  spread: number
  /** In 2D the third number is 0 and lengths are pixels. In 3D lengths are metres. */
  direction: readonly [number, number, number]
  gravity: number
  colours: readonly string[]
  /** A material id in 3D. A picture id in 2D. */
  material: string
  fade: 'shrink' | 'none'
  repeat?: number
  lessMotion: 'still' | 'none'
}
/**
 * `tick` is a plain number that the caller chooses. A-25f passes `state.tick`. A-25a changes the callers to `gameTick`,
 * so particles stand still in a hitstop. `tickProgress` is the renderer's, so they move smoothly on a fast screen.
 */
export type EmitterTime = { startTick: number; tick: number; tickProgress: number }
export type ParticleLook = { size: number; colour: string; age: number }
/** Pure. The same emitter and time give the same particles on every machine. Both use one private function. */
export declare function particlesAt2D(emitter: Emitter, time: EmitterTime): readonly (ParticleLook & { position2D: Vector2D })[]
export declare function particlesAt3D(emitter: Emitter, time: EmitterTime): readonly (ParticleLook & { position3D: Vector3D })[]
```

- A particle is a function of the seed, its index, the start tick and the current time. Nothing is accumulated, so a seek, a replay and a second client show the same burst.
- Emitters are presentation. The simulation stores only that an effect started, with its tick and place. A particle can never hit something.
- Effectors with `particles` in `affects` are applied as a closed-form offset for `wind` and `drag`. `attract` and `repel` on particles need accumulation and are left out of this spec.

### 12.8 Base figure templates

**A character starts from a base figure, and a base figure is a file.** Today there are two, `automata-boy` and `automata-girl`, and their names are written into the code. *Measured:* eight lines in six files choose by name.

| Place | What it decides by name |
| --- | --- |
| `base-3d/src/index.ts:11` | Which figures exist |
| `face-shape/face.ts:12-13` | Six face landmarks for each |
| `appearance-schema/controls.ts:46` | A height of 176 or 164 cm. Line 4 also limits the schema to the two names. |
| `author/author.ts:35` | The error text. The loader also asks for the model's digest in `SOURCE.md`. |
| `skin-paint/skin.ts:35,87` | Eleven numbers for brows, lids and lips, and a correction for light skin |
| `commands/commands.ts:13` | The default and the help text |

Four more places outside the packages' own code do the same:

| Place | What it does | After A-17c |
| --- | --- | --- |
| `examples-3d/figure/src/main.ts:99` | Picks its subject by name | Reads the template from the file |
| `create-automata/template-3d/public/automata.json` | Lists a figure and its model | Keeps both ids. That is content. The two paths now start with `base-figures/`. |
| `packages/create-automata/template-3d/figure.js` | Copies `figures/automata-boy.json` and `models/automata-boy.glb` out of the package | Reads which template the project's `appearance3D` files name, and copies the files of those |
| `packages/create-automata/template-3d/gitignore:11-12` | Leaves the two copied files out of Git by name | Leaves out `public/base-figures/`, where `figure.js` now puts all copies |

All of them become one content kind. A project or an extension adds its own figure with a `.glb` and one file.

```ts
export type BaseFigureTemplate3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'baseFigureTemplate3D'
  label: string
  archetype: 'female' | 'male' | 'neutral' | 'custom'
  /** The id of a model asset. A `.glb` with the skeleton of the humanoid rig. */
  model: string
  /** Which joint plays which part of a body. Left out, the joints have the names of the humanoid rig, as both default figures do. Section 12.4. */
  boneMap?: BoneMap3D
  defaultHeightCentimetres: number
  /** Measured from the model when absent. */
  faceLandmarks?: FaceLandmarks3D
  /** The neutral profile when absent. */
  skinPaint?: SkinPaintProfile3D
  /** Where the model came from and what its licence allows. */
  source: { origin: 'made' | 'generated' | 'licensed'; licence: string; note?: string }
}
/** Millimetres on the model before any change of size. The last three are measured from the nose. */
export type FaceLandmarks3D = { centre: number; nose: number; front: number; eye: number; mouth: number; chin: number }
/** Millimetres on the neutral face, unless a line says otherwise. */
export type SkinPaintProfile3D = {
  brow: { height: number; centre: number; curve: number; reach: number; thickness: number }
  /** How red a pixel must be to count as skin and not as brow hair, and how soft the limit is. From 0 to 255. */
  browHair: { redness: number; softness: number }
  lid: { opening: number; curve: number }
  lip: { offset: number; strength: number }
  /** From 0 to 1. Keeps light skin from turning yellow. */
  lightSkinCorrection: number
}
export type TemplateReport = {
  readonly ok: boolean
  readonly problems: readonly ContentProblem[]
  readonly measured: { heightCentimetres: number; faceLandmarks: FaceLandmarks3D; triangles: number }
}
export declare function validateTemplate3D(template: BaseFigureTemplate3D, model: Uint8Array): Promise<TemplateReport>
```

- **`appearance3D.base` is a reference** to a template id. It is not a list of two names any more. The rename command, the reference graph and an editor's picker work on it.
- **What is measured is not written by hand.** The landmarks come from the model: the nose is the foremost point of the head, and the eyes, mouth and chin follow from the shape below and above it. A file may overrule a measured value. The garment mannequin always comes from the body, by today's `mannequin3D(body, hang)`. It is kept in the bake cache by the model's digest and never stored in the file.
- **Everything else refits by itself.** Garments, hair, joint flexion and splat baking read the body, the landmarks and the mannequin. None of them reads an id. So an outfit made for one template can be worn on another, and an appearance keeps its settings when its base changes.
- **`automata validate-template <id>`** checks a new figure before anybody dresses it: the joint names and rest pose, the height, the triangle budget, closed skin under clothes, landmarks inside the head, and the licence line. From A-17c it also checks a `boneMap` by the rules of section 12.4. It then dresses the figure in one test outfit and one hairstyle and checks that every garment is bound to joints that exist. That is A-17c. A-17d adds the leak check of section 12.9 to the same command. The report names each problem with a fix.
- **The two figures become the two default templates.** Their files hold today's numbers, also the landmarks, so every bake of them is equal bit for bit. A test searches all code for both names. It allows them in `base-3d`, in content files and in fixtures, and finds none elsewhere. `figure.js` and `gitignore` of the starter are in the search.
- **A figure may be bare, or wear part of an outfit (M4A.1, A24).** `outfit3D`, its validators and its bakers ask for no slot, so a figure with no garment and a figure with some bake as any other does. `skinPaint` paints only where the template brings no texture region of its own, so a base body with painted regions keeps them. Both come after Gate A, with the other work that may change a bake.

**Proof.** A third template in the tests is a figure with other proportions, made by code. The existing garments, a hairstyle, the walk and a splat bake run on it with no change to any package.

### 12.9 Garments and splats with no rule for each outfit

A new coat must not need new code. This section is one contract in two parts. **In this spec** come the layer number and the leak report, which change no bake (A-17d). **In M4, after Gate A,** come the new sampling, size and colour rules, because they change bakes and the owner approves each new picture. Until then every bake keeps the digest that A-01 recorded.

*Measured at the baseline,* these places decide by the name of a clothing slot:

| Place | Rule today |
| --- | --- |
| `bake-sample/sample.ts:77` | `shirt` and `strap` get 1.8 times the samples |
| `bake-sample/sample.ts:182` | Only `shirt` is tested for being hidden under another layer |
| `bake-splats/splats.ts:114-147` | `coat`, `shirt` and `legs` each have their own size and overlap numbers, and the top 5 cm of a coat has another |

No rule at the baseline looks at one direction only, such as "faces backwards". If RF-11 merges one, it goes with the rest. Four general rules replace all of them.

**1. A layer number says what lies over what.** Each garment in `outfit3D` has `layer`, from 0 next to the skin up to any number. The builder already writes such an order (`automataLayer`), and the baker does not read it. The format upgrade fills in today's order in A-17d. In M4 the baker reads it: a sample is hidden when a layer with a higher number covers it, for every layer.

**2. Samples follow the stretch (M4).** A fixed set of check poses bends every joint of the rig to its limits, in every direction. For each triangle the baker takes the largest growth of its area over those poses. The number of samples grows with it, up to a limit. This holds for each garment that is bound to two or more joints, so an elbow, a knee, a hood and a cape are all treated alike.

**3. Seam colours stay inside the atlas margin (M4).** Where two layers meet, a splat takes its colour from the layer it belongs to. The filter that blends across a seam never reaches further than the empty margin round each piece in the atlas. It can then never pick up the colour of the piece beside it. It runs for every layer.

**4. A leak is found by the machine, from layer numbers and never from colours.** A white shirt that shows through a white coat is a leak too, and no comparison of colours can see it. So the check draws no colours. It poses the figure in every check pose, looks from 14 directions, and draws two kinds of picture:

1. **What should be seen.** The mesh, with the number of its layer written into each pixel, and one depth picture for each layer. At each pixel the outermost garment is the highest layer whose surface lies there, facing the camera, within 4 centimetres of the nearest one.
2. **What is seen.** For the mesh alone it is the layer of the nearest surface. For splats it is the layer that gives the pixel most of its cover, front to back. Each splat carries the number of its garment, written by the baker into `regions`, which the splat file has today.

A pixel is a leak when the layer that is seen is lower than the one that should be seen. Pixels at the outer edge of the figure do not count, and a leak needs at least four joined pixels.

```ts
export type LayerLeak3D = {
  readonly pose: string
  readonly direction: string
  readonly inner: string
  readonly outer: string
  /** Where on the figure, in metres. */
  readonly position3D: Vector3D
  readonly pixels: number
  /** In the mesh itself, or only in its splats. */
  readonly source: 'mesh' | 'splats'
}
/** `mesh` is a dressed `.glb`. Without `splats` only the mesh is checked. In `3d/bake`. */
export declare function findLayerLeaks3D(
  mesh: Uint8Array,
  splats?: Uint8Array,
  options?: { poses?: readonly string[]; width?: number; height?: number },
): readonly LayerLeak3D[]
```

- **It needs no GPU.** A small rasterizer in `3d/bake` draws the triangles and the splats on the CPU, at 256 by 512 pixels. It works with whole numbers at the edges, so Node and a page give the same report on every machine. A test draws a cube, a sphere and one splat and compares the numbers with a table.
- **The attack test.** A body and a coat have exactly the same colour, and a hole is cut in the coat. The check finds it. The same figure with no hole has no leak. A second pair does this for splats, by taking some splats of the coat away.
- **Its time is limited (planned).** A-17d writes down the time for each figure of the repository. The limit is a quarter of that figure's bake time in A-01. If it takes longer, the pictures get smaller first. Poses and directions are never left out. M4A.1 keeps the limit when it makes the check a gate.

`authorFigure3D` runs it on the mesh, `bakeSplats` runs it on the mesh and the splats, and `automata validate-template` runs it on the test outfit. In this spec it writes a report and fails nothing. In M4 a leak above the limit fails the bake and names the pose, both garments and the place. The limit is a number in the check, equal for all outfits.

**Rules 1 to 3 change pictures.** They give other sizes and counts than the numbers they replace. The M4 unit shows the owner every outfit of the repository in the check poses, before and after, and records the approved frames as new baselines. The bake time and the splat count of each figure must stay inside today's budget.

**Proof in M4.** Three outfits that no code names, one with four layers, one with a cape and one with a hood, bake with no leak on all three templates of section 12.8.

**Seams for extensions from outside (M4A.1, A24).** The four rules are general, and so are the seams that a character or a damage extension from outside uses. `updateFigure3D` resizes and swaps the buffers of a figure while the game runs, and takes a mask of what is shown, for each region and for each point, on a mesh and on splats. Deformers run before the skin and after it, and a figure may hand in a cloud or a mesh that is posed already. A surface takes layered overlays that change while the game runs, and a garment takes a wear and tear mask that shows the layer beneath it by the layer numbers of rule 1. The public M4A.1 builds no custom cosmetic layer and no layer of surface detail on a figure: an extension from outside adds them through the seam of surface overlays. All of it is presentation unless a rule of the game reads it. Section 10.5 lists each seam, and M4B.8 proves outside this repository that they are enough.

### 12.10 What Spec B must supply

Panels, selection, handles, timelines, graphs, accounts, permissions, review screens, hosting, billing and the merge policy. None of it is in this repository (section 9.5). If Spec B needs a change to a contract in this spec, that is a finding against this spec.

### 12.11 What Spec B asked for, and where it is

Spec B asked the Framework for 21 things, F-1 to F-21. The owner's decisions of 2026-12-22 (A12 and A13) add eight, F-22 to F-29, the decision of 2026-12-24 (A17) adds one, F-30, and A23 of that day adds one more, F-31. Automata Studio shows and edits each of them, so they stand in the same list. This table is the only list of them. A row is done when its unit is merged, or when its milestone is reached.

| Id | Asked for | Section | Unit or milestone |
| --- | --- | --- | --- |
| F-1 | Every public package on npm. After A-09 seven have never been published: `3d`, `base-3d`, `build-3d`, `characters-3d`, `extensions`, `physics` and `worlds`. `art` is there with its old licence and needs its first MIT version. | 10.5 | M5.0. The owner publishes them. No unit from M1 to M3b waits for it. |
| F-2 | `extensionTargets` in `automata.json` as its only home, a trimmed `automata.json` in an export, and one key for each file | 4.2, 4.3, 7.3, 11.2 | A-14a, A-31b, A-32a |
| F-3 | `folderSync` over `FolderFiles` with no Node, and a journal for several files | 4.8 | A-19 |
| F-4 | `data` in `presence`, and `present` | 4.7 | A-19, A-20 |
| F-5 | Panes, marks, shapes, uncovered area, cut height, and a pick and a capture for each pane, with pictures as bytes. The two methods are `render.pick` and `render.capture`, and both take a pane. A capture comes through `callForBytes`. Own targets and history for each pane. | 5.3, 5.8, 6.6 | A-25, A-25b, A-26, A-29, A-30b |
| F-6 | A rule trace with one entry for each condition | 12.5 | A-27a, A-30a. As `simulation.rules`: A-30b. |
| F-7 | One place for held work, that Git, the watcher and exports leave alone | 4.4, 4.8, 11.2 | A-13a, A-15, A-19, A-31b |
| F-8 | What is heard now, and why. Walls that dampen sound are a feature of their own. | 6.6 | A-30c. Walls: M4B.7. |
| F-9 | Making a character with no Node. `characters-3d` and the parts of `build-3d` that it uses import `node:` modules today. | 10.5 | M4A.1, before M5 |
| F-10 | `animation2D` with the runner of `animation3D` | 12.4 | A-28 |
| F-11 | Named mouth shapes, from text and from markers | 12.4 | A-28. From the loudness of a voice: M4A.1, optional. |
| F-12 | `checkProject`, `extensions/index.ts` and the `itch` zip with no Node. Making a `web` build needs a computer. | 4.11, 7.3, 11.5 | A-16, A-32a, A-31b |
| F-13 | `files` in `rebase` is the state after the remote work. The row limit of the store. `'tooOld'`. `openBaseFiles`. | 4.4, 4.7, 4.8, 4.10 | A-15, A-19, A-20 |
| F-14 | Three recorded development commands | 6.6 | A-30b |
| F-15 | The pixel-art check for marked files, then for unmarked ones and pictures inside a `.glb` | 9.6, 12.2 | A-01c, A-32 |
| F-16 | Editing while paused and at tick 0, and what Stop does | 4.9, 6.6 | A-15, A-30b |
| F-17 | `else` and `filter` on a rule, `sequence` and `block` steps, built-in actions with `phase` and `music`, `near` and `inside`, and stepping with marks and reasons | 12.1, 6.6 | A-27, A-27a, A-27b, A-28, A-30b |
| F-18 | Where a pixel-art picture comes from, with no stored result | 12.2 | A-32 |
| F-19 | The kind `messages`, and one form of every value | 4.3, 4.4 | A-14a, A-17, A-15 |
| F-20 | The other `Remote` methods, and closer mementos | 6.6, 12.5 | A-30b, A-30c. Mementos: A-15 keeps the format, A-30a the window. |
| F-21 | Leaks found by layer number, for mesh and splats, with no GPU | 12.9 | A-17d. As a gate: M4A.1. |
| F-22 | Presets and no modes. One flat `look3D` with `preset`, `lighting` and `passes` for each quality level, each pass changed alone, and `lowered` with the reason for what a device turned down, which a tool reads in `render.look`. A lit 2D scene reads the same `passes` (A17). `cameraPresets3D`. No setting is refused because of another one. | 3.4, 3.6, 5.1, 5.2, 5.6, 5.9, 6.2, 6.6 | A-24, A-24a, A-24d, A-24b, A-25c, A-26, A-30b. The four shims, the two texture generators and the hybrid screen leave in M4A.0, before M5.0. |
| F-23 | Render seams: `warmPipelines` with the kind `pipelines`, `stencil` on a material and on a node, `globalUniforms` with its declared names in `render.look`, `instanceUniforms`, and `deband` in the grade filter | 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 6.6 | A-21a, A-24c, A-30b. The passes that use them: M4B.1, M4B.2, M4B.4 and M4B.6. |
| F-24 | Skeleton and animation data: the ordered `modifiers`, `blendSpaces`, `propertyTracks`, and `boneMap` on a base figure template and on asset settings | 3.9, 12.2, 12.4, 12.8 | A-17c, A-28a, A-32. The solvers after `twoBoneIK`, retargeting and the rag doll: M4A.1 and M4B.7. |
| F-25 | Adaptive audio: the kind `audioBusLayout`, the sources `randomizer`, `synchronized`, `interactive` and `playlist` in `sound`, `tempo`, `transitions` and stingers in `music`, and `sound.preview` on `Remote` | 4.3, 6.6, 12.1 | A-27c, A-27d, A-30c. Effects on a bus, sound round the head and walls: M4B.7. |
| F-26 | 2D depth and level data: `terrains`, `path2D`, `group2D`, `backBuffer2D`, `occluder2D`, `path3D`, `navigationLink3D` and `navigationObstacle3D` | 3.5, 3.6, 3.9, 6.2, 12.4 | A-25h, A-25i, A-26, A-28b. Walking a link and steering round others: M4A and M4B.7. Compute particles: M4B.7. |
| F-27 | `ResourceUID`: a `uid` in every content file, in asset settings and in each manifest row, a check for one that is there twice, and the repair of a move, a rename or a copy made outside a tool | 4.2, 4.6, 4.11, 12.2 | A-14a, A-16, A-18a, A-32 |
| F-28 | Tool contracts: `overrides` by tag in `automata.json`, `actions` on a field and `inspectorActions` of an extension, and `monitors` with the topic `develop.monitors` and the declared channels in `plan.order` | 4.2, 4.3, 6.6, 7.3, 11.2 | A-14, A-14a, A-14c, A-30b, A-31b, A-32b |
| F-29 | Screens and words: `nineSlice` skins in `theme`, and `context`, `plurals` and `direction` for `messages` | 4.3 | A-14a, A-14c, A-17, A-31c. Mirroring every screen for a language written from right to left: the shell sweep of M3b, before Gate A. |
| F-30 | One sprite for 2D and 3D: `QuadOptions`, `sprite2D` and `sprite3D` with the three ways to face, the shading modes `lit`, `unlit` and `raw` on every material and every drawn thing, and lit 2D through a look with `light3D` | 3.6, 3.9, 5.1, 5.6, 5.7, 6.4 | A-24e, A-25j, A-25k, A-25c, A-25g, A-26, A-28, A-29 |
| F-31 | Bodies and a character in a 2D scene as in a 3D one: `body2D` and `characterController2D` beside `body3D` and `characterController3D`, the kinds `physics2D` and `movement2D` with annotated fields, one `BodyType` for both, and schemas that load with no WebAssembly from `@automataframework/physics/kinds` | 3.8, 3.9, 4.3 | A-25d, A-25l |

---

## 13. References

Internal, at `925c44fb`: `AGENTS.md`, `docs/owner-rules.md`, `docs/queue.md`, `docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md`, `docs/superpowers/specs/2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md`.

External. *Search extract* means a search result quoted the page and the page itself was not opened. *Second-hand* means the fact came from a summary or another site. The unit that depends on a row reads the page first.

| Topic | Source | Status |
| --- | --- | --- |
| Durable Object storage limits | https://developers.cloudflare.com/durable-objects/platform/limits/ | Search extract of 2026-12-22: 10 GB for each object, 8 MB for a row, string or blob. Older copies of the page say 2 MB. |
| R2 checksums and conditional writes | https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ | Search extract |
| Agent skill discovery draft | https://github.com/cloudflare/agent-skills-discovery-rfc | Search extract, draft |
| Zod metadata and JSON Schema | https://zod.dev/metadata, https://zod.dev/json-schema | Search extract. The round trip of `x-automata` was run with Zod 4.6.6 and works. |
| `@pixi/3d` 0.2.1 | https://www.npmjs.com/package/@pixi/3d, MIT, copyright 2026 PixiJS | Package read. A-01b tested it, and it threw without the WebGPU feature `indirect-first-instance`. Not used (section 3.11). |
| `three` 0.188.0 | https://www.npmjs.com/package/three, MIT | Package installed and run by the spike of 2026-12-23. The report is `docs/superpowers/audits/three-renderer-spike/README.md`. It ran on Windows only. A-21 repeats its checks on the reference setups first. |
| Outside packages of section 8.6 | `docs/superpowers/audits/dependency-replacement-audit/README.md` at `7a391194` | Each package was installed and measured in a throwaway folder. Versions are those of 2026-12-23. The unit that adds a package installs that exact version and reads its licence file again. |
| `unfake.js` | https://github.com/jenissimo/unfake.js at commit `6636868`, MIT | Source read. Already in the repository. Its compiled core includes `imagequant` 4.4.1, GPL-3.0-or-later. |
| Fixed tick with smooth drawing | https://gafferongames.com/post/fix_your_timestep/ | Named by roadmap row `8-i` |
| Game API follow-ups | `docs/superpowers/specs/2026-12-19-step-14-game-api-follow-ups-design.md` | Read in full where section 3.4 depends on it |
| HTML5 uploads | https://itch.io/docs/creators/html5 | Second-hand limits |
| Wavedash command and manifest | https://docs.wavedash.com/cli/configuration | Search extract |
| CRT method | Timothy Lottes, CRT-styled scan-line shader | Not used as a source, because its licence is not clear. Section 5.7 starts from the signal. |
| Feel table, 2D planes, light and platformer feel | https://github.com/xikhar/pixelcore at `8c77ab403d5a7bcc9e23e34b65d0e24f82d043ac`, MIT, copyright 2026 Shikhar | Source read. Ideas only so far. No code is copied into this spec. |
| Game programming patterns | https://gameprogrammingpatterns.com/contents.html | Named by the owner's rules. Not opened for this spec. |
| Presets in place of modes, feature tags, stable file ids, skeleton modifiers, audio streams, terrains and the other contracts of A13 | The owner's comparison of 2026-12-22 with Godot 4.4 to 4.6 | Second-hand. Ideas only. No code and no text is copied. The unit that makes a contract reads the engine's own page first. |
| Compiling a pipeline without stopping the page | `compileAsync` of `three` 0.188.0. Under it sit `createRenderPipelineAsync` of WebGPU and, on WebGL2, `KHR_parallel_shader_compile`, which the library asks for when it starts (`RST-85` and `K16` leave that extension off in the framework's own code, and section 5.3 holds the owner's question) | Not tested by the spike. The audit of the amendment found that its promise resolves for a broken shader. A-21a reads the pinned source first and measures what it does on each backend. |
| Plural categories | The plural rules of Unicode CLDR, through `Intl.PluralRules` | Not opened for this spec. A-14c reads it first. |

---

## Appendix: facts that differ from earlier planning notes

1. There are 530 feature folders, not about 480.
2. The three render packages have five public entry points today. Two of them become subpaths.
3. Prefabs with overrides, portals, door links, collider switches, a same-browser room and tick seeking already exist. Seeded particles exist as a schema with no runtime. Section 12 extends them.
4. `renderGraph3D` is a list of names and does not run anything.
5. Six content kinds hide their structure from tools.
6. The 2D package has no tilemap, camera or physics today. The roadmap rows for them are archived, and `docs/queue.md` calls the 2D roadmap historical. A-25b updates both files, because A8.2 and A11.6 bring part of that work back.
7. The shell already exports a `createFeel`. It is a different thing and is renamed (section 2.14).
8. `movement3D` already has a late jump, an early press, a short hop, a light top of the jump and corner nudging.
9. `fadeSeconds` is a constant in the audio director, and one test expects 1.5.
10. `@automataframework/art` is GPL-3.0-or-later today because of one compiled file. The JavaScript library around it is MIT. A-01c removes the file.
11. Tier 3, vertex-painted lighting and Low/High Pixel have no rows in the repository's roadmap documents yet. A-01 adds them after this spec, so the order in Q1 is on record.
12. Gate RF depends on RF-12 and RF-13 as well as RF-11.
13. Row `14-api` is finished in the framework, and its mockups are approved. The roadmap table still lists several parts as waiting. A-01 corrects it. What is left is in the examples.
14. The code that chooses by base figure is eight lines in six files, not five places.
15. The bakers choose by clothing slot in `3d` and not in `characters-3d`. No density rule at the baseline depends on one direction.
16. `shell.css` has 39 `@source` lines that name folders.
17. `LookSettings3D` is one of two types today, and a setting of the other one throws a `RangeError`. Quality is a tier table that also says which pass may run. A12 makes both flat.
18. Audio has four buses, and their names are written in code. Vintage and Modern each make their own textures in code, in one file each.
19. Drafts R1 to R13 of this spec kept PixiJS under 2D and planned the framework's own GPU layer, named `RenderCore`, with every shader written twice as a `.wgsl` file and a `.glsl` file. The owner changed that on 2026-12-23 (A14). One `three` renderer now draws 2D and 3D. Section 3.11 holds the record of both spikes.
20. The `three` spike ran on Windows only and compared no approved picture. Section 3.11 names the unit that first proves each thing it left open.
21. No package in the repository depends on `three` at `0b58ac94`. `packages/2d` depends on `pixi.js` 8.23.0. `packages/3d/src` holds the GPU layer in `gpu.ts`, `gpu/`, `gpu-webgl2/` and `gpu-webgpu/`.
22. The roadmap of section 10.5 had no step for cached sun shadows, planar reflections and sun shafts. `M4B.5` is that step now.
23. A unit of this spec said that the zip writer needs no new dependency and that `tools` gains no runtime dependency. The audit of 2026-12-23 measured `fflate` and found one fixed writer better than the browser's own stream, whose bytes differ between engines. A-31b now adds it (section 8.6).
24. The first form of the amendment of 2026-12-23 marked a sprite atlas as sRGB, ended a canvas with `loseContext()` and opened it again, asked the `K16` question in A-21a, split the grade out of its passes in A-25, built scene passes on the bare `pass` of `three`, and gave `zipSync` one fixed instant. An audit that ran the pinned packages showed each of these to be wrong, and section 3.11 lists what it measured. The same audit found A-21 and A-24a larger than L. They are five units now, and the spec has 84.
