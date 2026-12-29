# M4B: Tier 3, Vintage pixel and painted light, Modern phases 2 to 8, and the outside bridge

Status: **Revision 2**, audited. Base: `origin/main` at `148a04d9eb193238f3d89bd6b4ad0d0c28ac805a`.
Parent specs: Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, sections 5, 7, 8.6, 10.5, 10.6 and 12.7 to 12.11) and the step-23 spec (`docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md`, units `R5-10` to `R5-16`).
Stacks on: [M4A.0](2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md) Revision 2 (21 units) and [M4A.1 and M4A.4](2026-12-27-m4a1-m4a4-characters-clips-cloth-seams-photo-compass-design.md) Revision 2 (30 and 4 units). "Gate M4A" below means all 55 have merged. This revision was read against sections 1.3, 1.4, 3.6 and 10.5 of M4A.0 and sections 10.1 to 10.3 and decision D9 of M4A.1.

Every fact is labelled. *Measured* was read in a file at the base commit or run on 2026-12-27. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove. *From M4A* is a thing the M4A specs plan and that does not exist at the base commit. For Revision 2 every line count was measured again by running `bun scripts/check-line-budgets.ts` in an export of the base commit (`git archive 148a04d9`), and each code claim of the audit was read there before it was taken.

**Names.** Spec A and the brief write `RenderNode3D`, `LookDefinition3D`, `Material3D`, `PassSettings3D`, `registerFigure3D` and `nativeGrid3D`. The code at the base commit calls them `RenderNode`, `LookDefinition`, `Material`, `PassSettings`, `registerFigure` and `nativeGrid`, because unit `A-33b` kept `3D` only on the 3D half of a real pair (*measured*, `tests/characterization/api.snap`). This spec uses the code names. Content kinds and components keep their suffix (`material3D`, `atmosphere3D`, `navigationLink3D`). New names take `3D` where a 2D form exists or Spec A fixed the name (`SecondView3D`, `renderView3D`, `createRenderTexture3D`).

**Process note.** `AGENTS.md` asks for design questions before a spec. Revision 1 was written in one unattended pass and held the questions as its section 15.2. An independent audit then returned 22 findings (`H1` to `H7`, `M1` to `M10`, `L1` to `L5`) and an answer for each question. Revision 2 resolves the 22 and locks decisions `D1` to `D20` on those answers, under the owner's directive of 2026-12-27 as the process note of M4A.0 Revision 2 records it: the work runs to the end of M4B and stops there for the owner. No unit waits for the owner. A unit merges after its independent review, its pictures are tagged provisional, and the owner sees every locked decision and every provisional picture in one batch at the stop (M4A.0 section 1.3, its `D12`, and `D9` of M4A.1). A row that still owes the owner something there says *owed at the stop*, and section 15.3 lists them all. Section 15.2 keeps the other answer of each decision and what it costs to take it later.

**Three hard limits of this revision.** M4B adds no external dependency, changes no workflow file and moves no existing bake digest. Every change to a bake is opt-in and proved by the test `absent means equal bytes` (section 1.6).

**Stopping point.** `M4B.8` is the last milestone of this work. After unit `M4B.8c` merges, work stops (`Stop after M4B`). `M5.0`, the first npm publish of the unpublished packages and of the first MIT `art`, does not start without a new instruction from the owner. No unit of this spec publishes, tags or changes a package's `private` field.

---

## What Revision 2 changed

One row for each finding of the audit. "Where" names the sections that hold the change.

| # | Finding | Resolution | Where |
| --- | --- | --- | --- |
| H1 | The draft made every unit wait for the owner, where M4A.0 `D12` and M4A.1 `D9` lock the opposite. | The provisional review model of M4A.0 section 1.3 holds for M4B. `D1` to `D20` are locked with the cost of the other answer. Each rendering unit gets an independent review, records its pictures in `frames-m4b-<n>.snap` with `"status": "provisional"`, and merges. What the owner is owed is marked *owed at the stop*. No open mark is left. | Process note, 1.4, 1.7, 13.5, 14.1, 15.2, 15.3 |
| H2 | A path from `navcat` would feed a state hash and put `navcat` in a browser package. | `D4` is no. `worlds/navigation` holds a search of our own, A* and a funnel over the baked polygons, with `core/numbers` and `Math.sqrt` alone. `navcat` stays in `world-builder`. No test is weakened, no dependency moves, and the baked mesh file keeps its bytes. | 12.4, 12.5, `D4`, K5, K6 |
| H3 | The baker's name and version in `lightHash` would move every `lightHash3D` stamp and every `light.bin`. | `lightHash` is not edited in M4B. The rule for a later baker is fixed: its name and version enter the hash only when the baker is not `typescript`, so absent means equal. `report.json` always names the baker. | 7.6 |
| H4 | The corner occlusion stream had no opt-in and would move every digest and frame. | It is written only for a plan that sets `bake.cornerOcclusion`. Left out, the bytes and the frames are those of today, and the test `absent means equal bytes` holds it. | 1.6, 12.6, `D9` |
| H5 | No new module had a place in `modules.json`. | Section 14.5 gives every new module its package, its unit, its exact position and the modules it imports and is imported by. A subfolder that is not listed is named as counting toward its parent. | 14.1, 14.5 |
| H6 | The filter `pixel` stood on a constant that M4A.0 dropped, and the line count had two sources. | `M4B.0d` lifts the reservation of M4A.0 section 3.6. A list keeps its order, and the two presets write `grade`, `pixel`, `paletteSnap` in their own lists. `pixelFilter3D` has no `lines`. Low Pixel sets the look's `gridLines` to 240 and High Pixel to 480. The default of 360 does not move. | 5.4, `D15` |
| H7 | Two digest moves had no owner decision before the stop. | Tinted baked shadows and the coplanar cull are plan settings that are off when left out. Each has a new example of its own and the test `absent means equal bytes`. No existing digest moves. The owner may change a default at the stop. | 1.6, 7.4, 8, `D8` |
| M1 | Budgets were those of the base, with no ceiling for each unit. | Section 14.4 starts every module from its count after M4A and gives each unit its most and each module a ceiling, in the form of M4A.0 section 10.5. `3d/scene` is split in the first commit of `M4B.0c`. `worlds/play`, `world-builder/light`, `3d/module`, `shaders/surface`, `layer-leaks`, `vintage/look` and `modern/look` each have a row. The pass lines live in `appearance/later` and section 4.1 says so. | 4.1, 14.3, 14.4 |
| M2 | Gates did not need every unit of their phase. | Each gate needs every unit of its phase, directly or through another unit, and each phase opens on the gate before it. `2g`, `3a` and `7g` are ordered so. | 14.2 |
| M3 | The rollback column missed edges. | It is the exact reverse of the Needs column, and a script checks it. | 14.2, 14.6 |
| M4 | A ball joint of Rapier 0.21 has no limits. | A ball has none. A hinge takes `limits: { min, max }`. The ragdoll registry is saved with the world. | 12.2, `D3` |
| M5 | With `views` at 0 the plan pane would draw nothing. | `views` counts the views of a game alone. The panes of the editor and of the plan use an internal entry that is not counted. | 4.1, 4.2 |
| M6 | No column said which units move frames that exist. | Section 14.2 has it. `2g` and `5a` move frames. `2f`, `3e` and `7g` do not. | 1.7, 14.2 |
| M7 | The counts of Gate M4A and of M4B were stale. | Gate M4A is 55 units. M4B is 54: `M4B.2j` is dropped and `M4B.2i` is the gate of phase 3. | Header, 1.4, 14 |
| M8 | Dependencies and a workflow change sat behind open questions. | `D5`, `D6` and `D7` are no. Nothing from Cargo, no xatlas, no `@pmndrs/upscaler`, no workflow change. | 7.5, 7.6, 11.5, 15.2 |
| M9 | The baker cannot import `three`. | The loaders of `three` run in `packages/3d` at run time alone. A bake keeps the gradient sky. Probes and sky light baked from a float map are *owed at the stop*. | 7.1, `D11` |
| M10 | The private run cannot happen unattended. | `M4B.8c` ships the tarballs, a checklist script and an empty audit template. The private run is *owed at the stop*. | 13.5, `D17` |
| L1 | Levels of detail would have doubled the simplifier. | `M4B.3a` extends `world-builder/src/asset-shape/levels.ts`, which M4A.0p moves to `meshoptimizer`. The module `detail` is gone. | 8 |
| L2 | 1,024 decals do not fit a uniform block of 16,384 B. | The decal rows are a float data texture, or a storage buffer on WebGPU. | 9.4 |
| L3 | A custom density shader had no second public user. | Dropped from `fogVolume3D`. *Owed at the stop* as a question. | 6.4, `D13` |
| L4 | Five small faults. | `skeleton.ts:100`. `nativeGrid` defaults to 360 alone. "No module passes 700 lines." The `Vector3D` import in the `SecondView3D` text. `walkerFor(actor, map, blockers, speed)`. | 2, 4.2, 12.4, 14.1, 15.2 |
| L5 | `setBox` had no class and no rule for a load. | Its state is derived presentation state. It is rebuilt from the saved facts on a load, and no simulation code calls it. | 1.5, 12.6, 12.7 |

**Found while resolving them,** and fixed here too. Each is *measured* at the base commit.

| | What | Where it is fixed |
| --- | --- | --- |
| R1 | `packages/3d` may not import `@automataframework/physics` (`tests/package-boundaries.test.ts:22`). The solver row of `physicalBone` cannot call `readRagdoll3D`. | 12.2 |
| R2 | `packages/worlds` depends on `packages/3d`, so no file of `3d` can import the occlusion index. | 12.6, 12.8 |
| R3 | The two spare floats of a lamp row belong to `RL-5` (M4A.0, contract C5), and a fifth row for 240 lamps would be 19,200 B. | 10.1 |
| R4 | `packages/3d/src/layer-leaks` is the leak report of garments, not a test of GPU bytes. | 4.2 |
| R5 | `lightHash` hashes `JSON.stringify(settings.parse(options))` (`light-bake/bake.ts:22-26`). A bake setting with a default would enter that string and move every stamp. | 1.6 |
| R6 | The navigation mesh is a baked output (`environment/build.ts:230`). Writing links into it would move its digest. | 12.4 |
| R7 | A second view builds its graph from the nodes of a look, and `look-definition` and `stage` stand after `render-graph` in `packages/3d/modules.json`. The module cannot be `render-graph/views`. | 4.2, 14.5 |
| R8 | Revision 1 opened `frames-m4b-0.snap` as a copy of the M4A records. Under M4A.0 section 1.3 a unit records only the pictures that its own change moves. | 5.1 |
| R9 | The nodes of `modern` are listed in two places: `render-graph/modern/nodes.ts`, and `modern/look/nodes.ts`, which stands after `module`. One position cannot serve every new node. | 14.5 |

---

## 1. Outcome, scope and the private bridge boundary

### 1.1 Outcome

After M4B:

1. A game can draw a second view of the world into a texture through one public call (Tier 3). A mirror, a monitor and a map pane use it. There is still one pipeline type.
2. Vintage can light a world from vertex colour that an author paints, and can draw at a low or a high native pixel grid through the reserved `pixel` filter slot.
3. Modern has its phases 2 to 8. Each is a set of render nodes, content kinds and `PassSettings` lines. Each line is off in every preset through all of M4B. Raising one is the owner's, at the stop (decision `D1`).
4. Fog can fill a box, a sphere or a cone. Float environment maps load through `AssetServer`. A material can be drawn again with another material and pushed out along its normals. The sun shadow of static things is drawn once and kept. A flat mirror is a second view. Shafts are one screen pass. A camera can carry its own atmosphere. Particles can run on the GPU while the seeded CPU emitter stays the only thing a game reads.
5. A ragdoll, a walker that crosses a link, and steering round other walkers run in the tick with deterministic maths. A walker finds its path over the baked mesh by a search of the framework's own. Sound behind a wall is quieter and `sound.heard` says `wall`.
6. The light baker sits behind a file boundary. The TypeScript baker is the one baker. A Rust baker is deferred (decision `D5`).
7. One test installs the packed public packages outside the workspace and plugs in a synthetic look, a synthetic palette and atlas, and a synthetic character with damage. It edits no file of this repository. The same checklist is a script that the owner can run in the private repository, from which only counts come back. That run is *owed at the stop*.

### 1.2 What stays untouched

| Stays | Why |
| --- | --- |
| The state hash, replay and saves of every game that uses none of the three simulation additions of section 1.5 | Every other addition is presentation or build tooling. `tests/characterization/states.snap` and `journeys.snap` do not move. `digests.snap` and `stamps.snap` gain entries for new examples and change none (section 1.6). |
| The format numbers of `look3D`, `material3D`, `atmosphere3D`, `scene3D`, `emitter` and `audioBusLayout` | Every new field is optional or has a default that draws today's picture. |
| One `WebGPURenderer` with the WebGL2 fallback, and TSL as the only shader language | No `.wgsl` or `.glsl` file, no `wgslFn`, no `glslFn`. `tests/architecture` already refuses them. |
| One render graph, one material type, one light table, one emitter kind, one bus list, one modifier list, one baked-light file format | Spec A section 10.5 names each of these as a thing M4B must not double. |
| The A-25f emitter (`packages/core/src/emitters`, 176 lines) | `particlesAt2D` and `particlesAt3D` stay pure and seeded. No unit changes their output for a file without the new `gpu` block. |
| The TypeScript light baker (`packages/world-builder/src/light-bake`) | It stays the one baker. `lightHash` is not edited, and no byte of a scene that exists moves (sections 1.6 and 7.6). |
| `plainLook()` | It stays until `R5-8`. It ignores every new `PassSettings` line and its trace says so. |
| Impostors and distant billboards | The owner removed them on 2026-12-22. `ImpostorUtils.js` ships in `three` 0.188.0 (*measured*) and no file may import it. |
| The dependency lists and the workflow files | No package joins, no `package.json` gains a dependency, and no file under `.github/workflows` changes (decisions `D4` to `D7`). |
| `navcat` in `world-builder` alone | `tests/package-boundaries.test.ts` and `packages/world-builder/tests/architecture.test.ts` pass with no edit (section 12.4). |
| Every digest and stamp of a bake that exists | Section 1.6. |
| `M5.0` | See the stopping point above. |

### 1.3 The private bridge boundary

Three things stay outside this repository, as A24 says: private render looks, private palettes and atlases, and private character and damage extensions. Everything general goes upstream in M4A and M4B. `M4B.8` proves that the three plug in through public seams alone.

Rules that hold in every unit of this spec:

1. No private name, private file, private palette value, private atlas or private look parameter enters this repository. The fixture of `M4B.8` uses made-up ids that start with `sample`.
2. No seam is added for one private thing. A seam is added only when a second, public user exists in this repository (a preset, an example or the fixture).
3. A general upgrade is never kept outside. If the outside proof needs a change to a public package, that change lands here as its own unit with a public test, and the outside side waits for it.
4. The `private-names` check and the `commit-authors` check stay green on every commit.
5. The result of the outside proof comes back as counts only (section 13.5).

### 1.4 Phases, budget notes and gate units

Step 23 maps the milestones one to one (*measured*, step-23 spec):

| Milestone | Step-23 unit | Modern phase | Units | Theme |
| --- | --- | --- | ---: | --- |
| `M4B.0` | Phase 1 close | 1 | 4 | Baseline measurement. This spec adds Tier 3, painted light and the pixel grid here. |
| `M4B.1` | `R5-10` | 2 | 6 | Sky, fog, fog volumes, clouds, weather |
| `M4B.2` | `R5-11` | 3 | 9 | Reflections, global light, float environment maps, baked light, the baker seam |
| `M4B.3` | `R5-12` | 4 | 5 | Geometry at scale and foliage. No impostors. |
| `M4B.4` | `R5-13` | 5 | 5 | Materials, `nextPass`, `grow`, decals |
| `M4B.5` | `R5-14` | 6 | 5 | Lights, shadows, the flat mirror, shafts |
| `M4B.6` | `R5-15` | 7 | 5 | Camera, per-view atmosphere, motion blur |
| `M4B.7` | `R5-16` | 8 | 12 | GPU particles, ragdoll, navigation, sound, fracture, volumes |
| `M4B.8` | none | none | 3 | The outside bridge. Then stop. |

That is 54 units.

Step 23 asks that a phase open on a budget note the owner approved and end at an owner gate (*measured*, K17 and K20 of that spec). The owner's directive of 2026-12-27 moves both owner steps to the stop. Decision `D1` locks how the rules hold until then:

- **Budget notes are ceilings.** `M4B.0a` drafts the seven notes. Each gives milliseconds per tier, GPU bytes, and the count of passes, smaller passes and compute groups. Every phase adopts its note as a ceiling and never as leave to spend: **no preset raises a line in M4B**, so no existing frame costs more.
- **The caps hold.** Low 3 passes, 0 smaller passes, 0 compute groups. Medium 6, 8 and 2. High 10, 12 and 6. Ultra has the cap its note gives. `tests/pass-caps.test.ts` fails over a cap.
- **A phase ends at a gate unit.** The last unit of a phase takes the measurements again, adds one station to the `/modern/` walkthrough, and needs every other unit of its phase (section 14.2). The next phase opens on that gate. No gate waits for the owner.
- **What a machine without the devices cannot measure is not claimed.** The notes hold times from the Mac of the Mac gate, at phone, tablet and desktop sizes in both orientations, and say so. `AGENTS.md` asks for a frame-time budget measured on real target hardware. Those times, and the owner's approval of each note, are *owed at the stop*.
- No dependency joins. `D4` to `D7` lock that.
- The fallback order when a frame is too slow is a lower resolution scale, then Medium, then Low, then Vintage (Spec A section 5.9).

### 1.5 Determinism classes

Every addition belongs to exactly one class. A unit that moves a thing to another class needs a new owner decision.

| Class | Rule | Members |
| --- | --- | --- |
| **Presentation** | Never read by the tick. Never in a hash, a replay or a save. May use GPU maths. Any CPU maths that reaches a recorded frame uses `core/numbers` so both engines draw the same picture. | Tier 3 views, painted light, the pixel grid, sky, fog, fog volumes, clouds, weather visuals, reflections, global light, levels of detail, culling, grass, `nextPass`, `grow`, decals, lights and shadows, mirrors, shafts, per-view atmosphere, the physical camera, depth of field, motion blur, GPU particles, trails, shards, debris, loose chunks, beams, cones, halos, bus effects, head panning, Doppler, sound behind walls, the occlusion index and the state of its boxes |
| **Simulation** | Runs in the tick. Uses `core/numbers` trigonometry and `Math.sqrt` only. Clocks and seeds are injected. In the hash, the replay and the save. Proved equal on `node` (V8), on `bun` (JavaScriptCore) and on a WebKit page. | The ragdoll of `physicalBone` (decision `D3`), the path search over the baked mesh, link crossing and steering of walkers, and the facts "door open", "piece broken" and "part gone" |
| **Build** | Runs in `packages/tools` or `packages/world-builder`. Equal input gives equal bytes on both engines and on every platform. Every member is opt-in (section 1.6). | Painted-light stream, reflection probe cubes, tinted baked shadows, corner occlusion, light portals, mesh levels, coplanar cull, Voronoi shards, the baker seam |

`sound.heard` is a preview port (*measured*, `packages/core/src/previews/methods.ts:42`). It is presentation. An agent that hears uses `hears()` in `packages/worlds/src/agents/senses.ts`, which casts through `WorldQuery3D.sight` of the physics. That path is simulation and this spec does not change it.

The occlusion index is presentation for the same reason: its readers are sound, shards and volumes of light. The state of a box is derived from a saved fact and is never a fact itself (section 12.6).

### 1.6 Bake bytes: nothing that exists moves

M4A.0p is the single bake-encoding refresh, and after it no unit changes a bake encoding without a new owner decision (M4A.0 section 1.4). M4B takes none. **No digest of `tests/characterization/digests.snap` and no stamp of `stamps.snap` that exists at Gate M4A moves in any unit of M4B.** New examples add entries, and nothing else changes in either file.

Every bake addition is opt-in, in one of two ways.

**Opt-in by content.** A record is written only for a scene that holds the content it serves. A bake with none of it writes the bytes of today.

| Record | Written only when | Unit |
| --- | --- | --- |
| Painted-light stream | The scene has `paintedLight` strokes | `M4B.0c` |
| Reflection probe cubes | The scene has a `reflectionProbe3D` | `M4B.2c` |
| Mesh levels | The import settings of a model ask for `levels` above 0 | `M4B.3a` |
| Portal sampling | The scene has a `lightPortal3D` | `M4B.5b` |
| Shards | The scene has a `fracture3D` | `M4B.7j` |

**Opt-in by a plan setting.** Three changes would alter content that exists, so each waits for a setting that is off when left out. The settings are one optional block of the plan file `sectors3D`, beside `navigationMesh`, which is the same kind of switch today (*measured*, `packages/3d/src/scene/sectors.ts:142`).

```ts
// packages/3d/src/scene/sectors/sectors.ts, after the split of M4B.0c
bake: z.strictObject({
  tintedShadows: field(z.boolean().optional(), { label: 'Glass tints baked shadows' }),    // M4B.2f
  coplanarCull: field(z.boolean().optional(), { label: 'Remove hidden coplanar faces' }),  // M4B.3e
  cornerOcclusion: field(z.boolean().optional(), { label: 'Bake corner occlusion' }),      // M4B.7g
}).optional()
```

- **No default, on purpose.** `lightHash` hashes `world.revision` and `JSON.stringify(settings.parse(options))` (*measured*, `packages/world-builder/src/light-bake/bake.ts:21-27`). The first 32 bytes of every `light.bin` are that hash (`environment/build.ts:147-151`), and `stamps.snap` holds 12 of them as `lightHash3D`. A setting with a default would be written into the parsed settings of every scene and move every stamp. So the three switches are optional keys of the plan and never keys of `settings`: a plan without the block has the revision of today, and the hash of today.
- A plan that sets a switch has a new revision and new bytes, because `revision` digests every key of the plan except `navigationMesh` (*measured*, `packages/world-builder/src/plan-compile/compile.ts:200-201`). No unit strips `bake` out of that digest the way `navigationMesh` is, or a stale `light.bin` would pass its check. That is the opt-in, and it touches that plan alone.
- Each of the three units adds one new example that sets its switch and shows the one thing (`AGENTS.md` asks for separate examples): `packages/examples-3d/tinted-glass`, `coplanar` and `corners`.

**The test.** Each of the eight units carries `absent means equal bytes`: it bakes every example of the repository that lacks the content or the switch and compares each output with the digest recorded before the unit. The test names the first file that differs. `tests/characterization/digests.snap` and `stamps.snap` may gain entries in these units and may not change or lose one.

**At the stop.** Whether `tintedShadows`, `coplanarCull` or `cornerOcclusion` becomes the default is the owner's (`D8`, `D9`). Making one the default is the digest move that M4A.0 section 1.4 reserves for an owner decision, and a later unit would do it with a table of every digest it moves.

### 1.7 Pictures, their review and the one batch for the owner

The rule is section 1.3 of M4A.0, which its `D12` and `D9` of M4A.1 lock. It holds for M4B without change.

1. **Every rendering unit gets an independent visual review before it merges.** An independent visual reviewer compares the old picture, the new one and their difference for every picture that the unit moves, sees every new picture, and writes its verdict into the unit. A unit does not merge on a failed review. The author of a unit never reviews its own pictures.
2. **Every picture that a unit records is tagged provisional.** The record lives in `docs/superpowers/audits/m4b-<n>-frames/<unit>/` and in `tests/characterization/frames-m4b-<n>.snap`, with `<n>` from 0 to 8. Each entry carries `"status": "provisional"`, the unit that recorded it and, where it replaces a picture, the hash of that picture. A unit records only the pictures that its own change moves or adds. New programs go into `tests/characterization/shaders-m4b-<n>.snap`.
3. **The owner reviews once, in one batch, at the stop.** The batch is every provisional entry of M4A and M4B, grouped by unit. On approval one commit turns each `provisional` into `approved`. A picture that the owner rejects gets a fix unit, and that unit's pictures go through steps 1 and 2 again.
4. **Until then nothing calls a provisional picture approved.** A test fails when an entry of a `frames-m4b-<n>.snap` file has no status. `M4B.0a` extends the test of M4A.0 to these files.

Because every new `PassSettings` line is off in every preset, and every bake change is opt-in, **two units alone move a picture that exists at Gate M4A**: `M4B.2g` and `M4B.5a`. The column "Moves existing frames" of section 14.2 has every unit. Each of the two lists the frames it moves in its first commit, and a frame that moves outside that list is a failure of the unit.

---

## 2. What exists at the base commit

All rows are *measured* at `148a04d9` unless marked. Line counts come from the commit's own `scripts/check-line-budgets.ts`, which leaves out doc comments, fails over 700 and warns over 500.

| Area | What exists | What is missing |
| --- | --- | --- |
| Render graph | `createRenderGraph3D(owner, nodes, now)` at `packages/3d/src/render-graph/graph.ts:180`. `RenderNode` has `stencil`, `name`, `reads`, `writes`, `after`, `before`, `when`, `compute: 'optional' \| 'required'`, `build`, `update`, `resize`, `shutdown`, `destroy`. `ScenePass.into` takes a `RenderTexture`. `owner.renderTexture(name, description)` exists in `packages/core/src/render/contract/types.ts:57`. | `renderView3D(owner, into, { frame, pass })` at `graph.ts:273` is internal, builds a one-node graph on every call, and nothing calls it. `SecondView3D` and `createRenderTexture3D` exist nowhere. No history per view. |
| `cutAt` | A near-plane clamp for the plan pane, `packages/3d/src/module/overlay.ts:12`. | It is not a shader feature. |
| Module seam | `ModuleOptions3D { looks; filters?; nodes?; globalUniforms?; shaders?; beforeDraw3D? }`. `Module.offers { nodes?; shaders?; components2D? }`. | Nothing. |
| Pass settings | 21 fields in `packages/3d/src/appearance/passes.ts`, from `shadowCascades` to `minimumScale`. | The strings `reflections` and `motionBlur` appear in no source file. |
| Atmosphere | `Atmosphere` has `time`, `sky { top; horizon; ground }`, `fog { colour; density; height; falloff }`, `rain`, `wind`, `sun?`, `meter`, `gains`, `figureRim`, `grade` and six optional A-24a fields. 11 preset files. | No sky model, no froxel grid, no clouds, no fog volume. `fog.height` has no reader. |
| Vintage | `nativeGrid(width, height, lines = 360)` in `packages/3d/src/vintage/settings/settings.ts:12`. `COLOR_0` is read in `packages/3d/src/models/model.ts:92` and written in `packages/world-builder/src/asset-shape/read.ts:120`. | No painted light. M4A.0k reserves the name `pixel` (*from M4A*). It has no filter. |
| Materials | `material3D` is a strict schema with `stencil`, `shading`, `maps`, `shader`, `params`. `materialComponent { material; shading; instanceUniforms }`. `warmPipelines` exists. | No `nextPass`, no `grow`. No decal ring buffer. Static `decal-` materials only. |
| Baked light | `bakeLight`, `lightHash`, `buildLight3D` in `packages/world-builder/src/light-bake` (460 lines). `lightOcclusion` (a BVH ray cast), `bakeSky` (per-vertex `sky: Uint8Array` and `bentNormals: Int8Array`) and `probeTracer` in `packages/world-builder/src/light` (503 lines). `lightHash` is the first 32 bytes of every `light.bin`, and `stamps.snap` holds 12 of them. `world-builder` may import `core`, `3d`, one entry of `art` and `zod`, so not `three`. Modern reads `lightmap`, `regionLightmaps`, `irradianceVolume`, `windowedIrradiance`. | No `.hdr` or `.exr` use. No Rust file, no `Cargo.toml`, no `rust-toolchain.toml`. |
| `three` 0.188.0 | Ships `HDRLoader.js`, `EXRLoader.js`, `RGBELoader.js` in `examples/jsm/loaders`. Ships `SSRNode`, `SSGINode`, `GodraysNode`, `DepthOfFieldNode`, `MotionBlur`, `ChromaticAberrationNode`, `LensflareNode`, `SMAANode`, `TAAUNode`, `FSR1Node`, `PixelationPassNode`, `DenoiseNode` in `examples/jsm/tsl/display`. Ships `LightProbeGridNode`, `unwrapUVs.js`, and `PMREMGenerator` in `src/renderers/common/extras`. The code imports five add-ons today: `ClusteredLighting`, `BloomNode`, `GTAONode`, `GaussianBlurNode`, `TRAANode`. | Nothing. No new package is needed for these. |
| Emitters | `emitter` kind with `seed`, `count` (1 to 256), `life`, `size`, `speed`, `spread`, `direction`, `gravity`, `colours`, `material`, `fade`, `repeat`, `lessMotion`. `particlesAt3D(file, time)` is pure. | The module draws one `drawBox` per particle (`packages/3d/src/module/module.ts`, about lines 138 to 146). No GPU path. |
| Physics | `startWorld`, `stepWorld`, `saveWorld`, `stopWorld`, bodies, shapes, a floating capsule, touches. `@dimforge/rapier3d-deterministic-compat` 0.21.0. | No joint code at all. `physicalBone` is a schema in `packages/core/src/clips/skeleton.ts:100`, which names joints and a blend, and a check note in `packages/tools/src/check-game/animation.ts:63`. |
| Clips | `packages/core/src/clips` calls no engine trigonometry (zero matches for `Math.sin`, `cos`, `tan`, `atan2`, `acos`, `asin`). | Nothing. A clip pose sampled in the tick is safe to feed a hash. |
| Navigation | `navigationLink` (`from3D`, `to3D`, `type` of `jump`, `climb`, `ladder`, `portal`, `cost`) and `navigationObstacle` (`radius`) in `packages/3d/src/scene/sectors.ts:21`. `bakeNavigationMesh3D` and `navigationPath` in `packages/world-builder/src/navigation/mesh.ts` (68 lines) over `navcat` 0.5.0. The mesh is a baked output (`environment/build.ts:230`). | `Walker3D` walks a `PathMap3D` graph through `@automataframework/extensions/paths`. It does not read the mesh, cross a link or steer. `navigationPath` lives in a Node package. No package but `world-builder` may import `navcat` (`tests/package-boundaries.test.ts:20`). |
| Sound | `HeardSound.why[].what` is `'file' \| 'row' \| 'distance' \| 'bus' \| 'quieter' \| 'player'` in `packages/core/src/preview-ports/types.ts:5`. `listenFrom3D` exists. A bus has `id`, `label`, `to`, `gain`, `setting`. | No `wall`. No effect on a bus. |
| Environment | Sector loops, static decals in `plan-compile/decals.ts`. | No `SectorOcclusionIndex`, no fracture, no beam, cone or halo. |
| Outside fixture | `tests/fixtures/external-extension/` (11 files) proves a node, a shader, a filter, a saved store, a flag, a monitor and a build step from packed tarballs. | No look, no figure, no deformer, no overlay, no palette, no atlas. |
| Figures | `registerFigure(owner, id, parts, rig)`, `updateFigure(owner, id, changes)`, `releaseFigure(owner, id)` in `packages/3d/src/figure-draw/api.ts`. The kind `baseFigureTemplate3D` is in `packages/characters/src/recipe/template.ts` and two templates ship in `packages/base-figures/templates`. | `FigureDeformer`, `SurfaceOverlay`, `FigureMask` and morphs are *from M4A*. |

Modules with almost no room (*measured*): `tools/extensions` 700, `core/remote` 692, `3d/stage/pipelines` 684, `3d/draw` 680, `3d/scene` 677, `core/render/programs` 677, `3d/stage` 676, `3d/render-graph` 674, `world-builder/plan-compile` 671, `3d/render-graph/modern` 667, `3d/module` 665, `tools/check-game` 665. M4A changes several before M4B starts: M4A.0s takes `3d/render-graph` to at most 396 and `3d/render-graph/modern` to at most 417, and M4A.1d takes `tools/extensions` to about 430 (*from M4A*). Section 14.4 starts from the counts after M4A and gives every unit its number.

---

## 3. The public seam inventory

This is the list that `M4B.8` proves. A private thing may use these and nothing else. Each row names the package entry, the exact shape, and the unit that makes it complete.

| # | Seam (brief name) | Code name and entry | Shape | Complete at |
| --- | --- | --- | --- | --- |
| S1 | `ScreenFilter` | `ScreenFilter`, `FilterAccess`, `FilterEntry` from `@automataframework/core` | `{ name; space: 'scene' \| 'display'; settings: ContentKind; shader: ScreenShader; open?(manifest, read); safe?(settings, access): Json; uniforms(settings, frame): Float32Array }` | Base. The name `pixel` is reserved *from M4A* and gets its filter in `M4B.0d`. |
| S2 | `RenderNode3D` | `RenderNode`, `NodeContext`, `ScenePass`, `FrameView3D`, `NodeTrace` from `@automataframework/3d` | Section 2, first row. Passed in `module3D({ nodes })` or `Module.offers.nodes`. | Base |
| S3 | `LookDefinition3D` | `LookDefinition`, `LoweredPass`, `MaterialBinding` from `@automataframework/3d` | `{ fit(gpu, passes): { passes; lowered }; name; lighting; start: LookSettings; nodes(owner, settings, passes, orthographic?): readonly RenderNode[]; material(material, owner): MaterialBinding }`. Passed in `module3D({ looks })`. | Base. `M4B.8a` adds a public way to start from the nodes of `vintage` or `modern` if the fixture shows one is missing. |
| S4 | `baseFigureTemplate3D` | Content kind `baseFigureTemplate3D` of the `characters` package, with templates in `base-figures` | A JSON file and a GLB. Listed in the manifest of the game. | Base |
| S5 | `registerFigure3D` | `registerFigure`, `updateFigure`, `releaseFigure`, `FigureUpdate`, `FigureMask` from `@automataframework/3d` | `registerFigure(owner, id, parts, rig)`, `updateFigure(owner, id, { replace?; mask?; posed? })` | Base, with `FigureUpdate.mask` *from M4A* |
| S6 | `FigureDeformer` | `FigureDeformer`, `addFigureDeformer(engine, deformer)` | `{ id; stage: 'beforeSkin' \| 'afterSkin'; order; update?(frame: DeformFrame); node?(point: DeformPoint) }` | *From M4A* (M4A.1) |
| S7 | `SurfaceOverlay` | `SurfaceOverlay`, `setFigureOverlay(owner, figure, layer, overlay \| null)`, `paintFigureOverlay` | `{ id; picture; regions? }`, layers 0 to 3 | *From M4A* (M4A.1) |
| S8 | `BuildStep` | `BuildStep`, `ToolModule` from `@automataframework/tools` | `{ name; watch; outputs; run(changed, context) }` in `ToolModule.builds` | Base |
| S9 | Saved state stores | `sharedAtom`, `sharedMap`, `sharedDeepMap` from `@automataframework/core`, named `<id>:<name>`, listed in `offers.state` | Spec A section 7.3 | Base |
| S10 | Presentation flags | `presentationFlag`, `presentationFlagOn`, manifest `flags` | Spec A section 7.3 | Base |
| S11 | `ExtensionManifest` | `extension.json`, with `offers { kinds; components; actions; effects; nodes; shaders; commands; state }`, `flags`, `monitors`, `inspectorActions`, `targets` | `packages/tools/src/extensions/manifest.ts` | Base |
| S12 | Second views | `renderView3D`, `SecondView3D`, `createRenderTexture3D`, `releaseView3D` from `@automataframework/3d` | Section 4.2 | `M4B.0b` |
| S13 | Material data | `material3D` with `maps`, `shader`, `params`, `stencil`, `instanceUniforms`, and the new `nextPass` and `grow` | Section 9.1 | `M4B.4a` |
| S14 | Palette and atlas data | `PassSettings.paletteTable` and the `paletteSnap` slot (*from M4A*, M4A.0l), and `material3D.maps` | A picture file that a `BuildStep` writes | *From M4A* |
| S15 | Global and instance uniforms | `setGlobalUniform`, `ModuleOptions3D.globalUniforms`, `instanceUniforms` (16 numbers a block) | Base | Base |
| S16 | Emitter data | `emitter` kind with the new `gpu` block | Section 12.1 | `M4B.7a` |
| S17 | Sound port | `SoundOcclusion` and `setSoundOcclusion` | Section 12.6 | `M4B.7i` |

How each private category uses them:

| Private category | Seams it uses | What it must not need |
| --- | --- | --- |
| A render look, such as a private screen look | S1 for its screen passes, S2 for its nodes, S3 for the look itself, S15 for its numbers, S10 to switch parts off, S12 if it shows a view inside a view | A new stage, an edit of a preset, a deep import |
| Palettes and atlases | S14 for the files, S8 to pack them, S13 to bind them | A palette or an atlas inside a public package |
| Character and damage extensions | S4 and S5 for the figure, S6 for dents, S7 for marks, S9 for the damage state, S10 for sparks, S11 to register, S16 for bursts, section 12.3 for a part that comes off | A second figure path, a private field on a public kind |

---

## 4. Shared API and schema delta

### 4.1 `PassSettings`

Every line below is added by the unit named, in the new module `packages/3d/src/appearance/later` (section 14.4). `appearance/types.ts` and `passes.ts` each gain one seam to that module in `M4B.0b` and no line after it: `appearance` stands at up to 490 lines after M4A.0 (*from M4A*), and 26 more lines would take it past 600. **The value of a line in all four presets is the off value, through all of M4B.** The ceiling is the most that a look or a game may ask for at a tier. `fit` lowers a line that the device cannot draw and names it in `lowered`. Each line gets one row per light in the `passNotes3D` table (*from M4A*), in the new module `look/later`, so the trace says what `plain`, `vintage` and `modern` left out.

| Line | Type | Off | Ceiling at low, medium, high, ultra | Unit |
| --- | --- | --- | --- | --- |
| `sky` | `'gradient' \| 'scattering'` | `'gradient'` | gradient, scattering, scattering, scattering | `M4B.1a` |
| `volumetricFog` | `'off' \| 'froxel'` | `'off'` | off, froxel, froxel, froxel | `M4B.1c` |
| `fogVolumes` | count | 0 | 2, 4, 8, 16 | `M4B.1d` |
| `clouds` | `'off' \| 'layer' \| 'volume'` | `'off'` | off, layer, volume, volume | `M4B.1e` |
| `reflections` | `'off' \| 'probes' \| 'screen' \| 'planar'` | `'off'` | off, probes, screen or planar, screen or planar | `M4B.2b` |
| `specularAntiAliasing` | boolean | false | false, true, true, true | `M4B.2d` |
| `globalLight` | `'baked' \| 'probes' \| 'screen'` | `'baked'` | baked, baked, probes, screen | `M4B.2e` |
| `lightmapFilter` | `'bilinear' \| 'bicubic'` | `'bilinear'` | bilinear, bicubic, bicubic, bicubic | `M4B.2f` |
| `detailLevels` | boolean | false | true at every tier | `M4B.3a` |
| `gpuCulling` | boolean | false | false, true, true, true | `M4B.3b` |
| `grassBlades` | count | 0 | 2,000, 10,000, 40,000, 200,000 | `M4B.3d` |
| `materialPasses` | count | 0 | 1, 2, 3, 3 | `M4B.4a` |
| `parallax` | `'off' \| 'offset' \| 'steps'` | `'off'` | off, offset, steps, steps | `M4B.4c` |
| `materialLobes` | boolean | false | false, false, true, true | `M4B.4d` |
| `decals` | count | 0 | 16, 64, 256, 1,024 | `M4B.4e` |
| `lightCookies` | boolean | false | false, true, true, true | `M4B.5a` |
| `areaLights` | count | 0 | 0, 0, 2, 8 | `M4B.5b` |
| `staticSunShadow` | boolean | false | true at every tier | `M4B.5c` |
| `softShadows` | boolean | false | false, false, true, true | `M4B.5c` |
| `capsuleShadows` | count | 0 | 0, 8, 16, 32 | `M4B.5c` |
| `lightShafts` | `'off' \| 'screen'` | `'off'` | off, screen, screen, screen | `M4B.5e` |
| `depthOfField` | `'off' \| 'photo' \| 'always'` | `'off'` | off, photo, photo, always | `M4B.6b` |
| `motionBlur` | `'off' \| 'photo' \| 'always'` | `'off'` | off, off, photo, always | `M4B.6c` |
| `upscale` | `'off' \| 'spatial' \| 'temporal'` | `'off'` | spatial, spatial, temporal, temporal | `M4B.6e` |
| `gpuParticles` | count | 0 | 0, 4,096, 16,384, 65,536 | `M4B.7a` |
| `views` | count | 0 | 1, 1, 2, 4 | `M4B.0b` |

`reflections` and `motionBlur` are the two kept pass names of Spec A section 5.2 point 4. Until `M4B.2b` and `M4B.6c` no file may use them, and `tests/architecture` gets a test that fails if they appear earlier.

`reflections` is one choice, not a set of switches. A scene picks `screen` or `planar`. Both read probes where they miss. High never runs both (step 23).

`views` counts the second views that a game draws in one frame. The panes of the editor and of the plan are not counted (section 4.2, rule 4), so the 0 of every preset leaves the plan pane as it is today.

There are 26 lines. Revision 1 had a twenty-seventh, `meshlets`. `M4B.3c` is a report only, so that line is not added (decisions `D2` and `D14`).

### 4.2 Tier 3: second views

```ts
// packages/3d/src/views/types.ts (new module `views`, section 14.5)
import type { Vector3D } from '@automataframework/core'
import type { FilterEntry, QualityLevel, RenderOwner, RenderTexture, RenderTextureDescription } from '@automataframework/core/render'
import type { FrameView3D } from '../render-graph/types.ts'

/** One more view of the same world, drawn into a texture. */
export type SecondView3D = {
  readonly camera: FrameView3D['camera']
  /** Name of a look given to `module3D`. Left out, the view uses the look of the main view. */
  readonly look?: string
  /** Scene-space filters only. Display filters belong to the screen. */
  readonly filters?: readonly FilterEntry[]
  /** Height in metres above which nothing is drawn. It clamps the near plane, as the plan pane does today. */
  readonly cutAt?: number
  /** Never above the quality of the main view. Left out, one level below it. */
  readonly quality?: QualityLevel
  /** Id of an `atmosphere3D`. Added by M4B.6a. */
  readonly atmosphere?: string
  /** A plane in world space that clips what lies behind it. Used by the mirror of M4B.5d. */
  readonly clip?: { readonly normal3D: Vector3D; readonly distance: number }
}

export function createRenderTexture3D(owner: RenderOwner, name: string, description: RenderTextureDescription): RenderTexture
export function renderView3D(owner: RenderOwner, into: RenderTexture, view: SecondView3D): void
export function releaseView3D(owner: RenderOwner, into: RenderTexture): void
```

Rules (*planned*):

1. Each `into` texture owns a view record that is kept between frames. The record holds a graph built once from the nodes of the view's look, its own `TargetSet`, the camera of the last frame, and its own exposure. Temporal passes of the view read that history and never the history of the main view.
2. `renderView3D` may be called from `beforeDraw3D` or from a `RenderNode.update`. It is refused inside a `build`, with a message that names the node.
3. A view may show a texture that another view made. It then shows the picture of the last frame. A view never waits for another view in the same frame. This removes cycles without a sort.
4. `PassSettings.views` caps the views that a game draws in one frame through `renderView3D`. A call over the cap draws nothing, keeps the last picture, and adds a `NodeTrace` row with `skipped: true` and the reason `views`. **The panes of the editor and of the plan are not counted.** They go through `renderPane3D`, an entry of the same module over the same view records, which the package does not export. An architecture test names `module/overlay.ts` as its only caller. So with `views` at 0, the value of every preset, the plan pane draws as it does today.
5. A view counts its passes against the pass cap of its own quality. The trace lists each view under its texture name.
6. `releaseView3D` destroys the record. A page that opens and closes a view 100 times ends with flat GPU bytes and flat listener counts. The flat-bytes check of the 3D browser specs gets a case for it. No file of `packages/3d/src/layer-leaks` changes: that module is the leak report of garments (617 lines, *measured*) and not a test of GPU bytes.
7. The internal `renderView3D(owner, into, { frame, pass })` of the base commit is deleted in the same unit. It has no caller (*measured*).
8. The module is `views`, and it stands after `stage` in `packages/3d/modules.json`. A view record builds its graph from the nodes of a look, and `look-definition` and `stage` both stand after `render-graph` (*measured*), so the module cannot be a part of `render-graph`.

The first argument is `owner`, as every other 3D call has it. Spec A wrote `renderer`. Decision D12 records it.

### 4.3 Capability fallbacks

One table says what `fit` does when a capability is missing. A unit that adds a line adds its row to the fit table of `appearance/later`, which `LookDefinition.fit` of `modern` and of `vintage` both call, and to the test `tests/pass-fit.test.ts`.

| Missing | Lines lowered | What draws instead |
| --- | --- | --- |
| Compute (the WebGL2 fallback) | `volumetricFog`, `gpuCulling`, `gpuParticles`, `clouds: 'volume'`, `globalLight: 'screen'` | Analytic height fog and analytic volumes. CPU frustum and sector culling. Instanced CPU particles. The cloud layer. Probe light. |
| Float render targets | `sky: 'scattering'`, `reflections: 'screen'` | The gradient sky. Probes. |
| Float texture filtering | The environment map keeps its size but is read with nearest and a manual blend | Section 7.1 |
| Indirect draws | `gpuCulling` | Direct draws, culled on the CPU |
| More than 8 texture units to spare | `lightCookies`, `areaLights` | Plain cones. No area light. |
| The user's "less motion" setting | `motionBlur`, the chromatic aberration filter, cloud drift, camera shake of weather | The same frame without them, through `safe` and the `lessMotion` field |

Whether `modern` may draw more than `low` on WebGL2 is the report of M4A.0r (*from M4A*). This spec takes its answer and does not ask again.

### 4.4 Compute groups

Step 23 lets fog, clouds and the sky tables share one compute group, and particles use one. M4B makes these groups, each a set of steps that one `RenderNode` with `compute: 'optional'` submits together.

| Group | Steps | Owner unit |
| --- | --- | --- |
| `atmosphere` | sky tables, froxel inject, froxel integrate, cloud march | `M4B.1a`, then `1c`, `1d`, `1e` |
| `visibility` | depth pyramid, instance cull, indirect argument write | `M4B.2b`, then `3b` |
| `particles` | spawn, move, collide, trail write | `M4B.7a`, then `7b` |

A node whose group cannot run is skipped and its trace row says `compute`. No group is `required`.

### 4.5 Sequences that look random

A jitter, a dither or a scatter never calls `Math.random`. It uses one of two sources. On the CPU it is the Halton sequence of bases 2 and 3, indexed by the frame counter of the view and computed with integers. On the GPU it is an integer hash of the pixel and the frame counter, written once in `packages/3d/src/shaders/shared/hash.ts` if M4A has not already put one there. Tests fix the frame counter, so a captured frame is the same on every run.

---

## 5. `M4B.0`: baseline, Tier 3, painted light and the pixel grid

### 5.1 The baseline (`M4B.0a`)

The unit measures and writes. It changes no picture.

- It runs the `/modern/` walkthrough at four tiers on the Mac of the Mac gate, at phone, tablet and desktop sizes in both orientations, and records CPU and GPU milliseconds per node from `NodeTrace`, GPU bytes, draw calls, and the count of passes, smaller passes and compute groups. The report says that these are not device times. Times from the reference phone and tablet are *owed at the stop* (decision `D1`).
- It writes `docs/superpowers/audits/m4b-0-baseline.md` and the seven budget notes as drafts (`docs/superpowers/audits/m4b-<n>-budget.md`, `<n>` from 1 to 7). Each note gives the room that a phase may spend, and each phase adopts its note as a ceiling. No unit raises a line in a preset on the strength of a note.
- It adds `tests/pass-caps.test.ts`. The test builds each preset look at each tier and fails when the count of passes, smaller passes or compute groups is over the cap of section 1.4. No such test was found at the base commit (*inferred* from a search for the cap words in `packages/3d/src` and `tests`).
- It adds `tests/pass-fit.test.ts` with the rows of section 4.3 that exist so far (none), and the architecture test that keeps `reflections` and `motionBlur` out of source until their units.
- It opens `frames-m4b-0.snap` and `shaders-m4b-0.snap` empty, and extends the status test of M4A.0 to every `frames-m4b-<n>.snap`. A unit records only the pictures that its own change moves or adds (section 1.7). The known start of every later difference is the record that Gate M4A left.

### 5.2 Tier 3 (`M4B.0b`)

Section 4.2 is the whole API. The unit also adds a station to the walkthrough with a monitor that shows a second camera, and a plan pane that moves from `overlay.ts` onto the view records through `renderPane3D`, with equal pixels and with `views` at 0. Spec A row: it gets "Graph, tiers, trace, `RenderTexture`" and must not make "another pipeline type".

### 5.3 Vintage painted light (`M4B.0c`)

Spec A row: "A node in `/vintage`, vertex colour as a material input, light edits as ops", and not "a second light model".

**Data.** A scene may carry strokes. A stroke is content, so it is edited with ops and saved with the scene.

```ts
// packages/3d/src/scene/paint/strokes.ts (new module `scene/paint`, which stands before `scene`)
export const paintedLightStroke = z.strictObject({
  position3D: field(position, { label: 'Centre', unit: 'metre', control: 'vector3D' }),
  radius: field(z.number().positive().max(64), { label: 'Radius', unit: 'metre' }),
  colour: field(linearColour, { label: 'Light' }),
  strength: field(z.number().min(0).max(1), { label: 'Strength', unit: 'share' }),
  mode: field(z.enum(['add', 'multiply', 'replace']), { label: 'Mode' }),
  sector: field(id.optional(), { label: 'Only in sector' }),
})
// scene3D gains: paintedLight: z.array(paintedLightStroke).max(4096).optional()
```

Two ops join the edit list through the scene kind, declared in `scene/paint`: `addPaintedLight` and `removePaintedLight`. `core/edits` (638 lines) gains no line. Undo and redo come from the edit system. There is no brush state outside the file.

**Build.** `world-builder` applies the strokes in file order to every vertex and writes one stream of three bytes a vertex beside the `sky` stream that `bakeSky` already writes. A value of 128 means 1.0, so a vertex can be lit up to about twice the neutral value. The weight of a stroke at a vertex is `strength * max(0, 1 - distance / radius)`, with `Math.sqrt` only. A scene without strokes writes no stream, and its bytes equal today's (section 1.6).

**Material input.** `material3D` gains one optional field.

```ts
vertexColour: field(z.enum(['off', 'tint', 'light']).default('off'), { label: 'Vertex colour' })
```

`tint` multiplies the base colour by `COLOR_0`. `light` reads `COLOR_0` of an imported model as painted light with the same 128 rule. Both lights honour `tint`. Only `vintage` honours `light`, and the trace of `modern` and `plain` says `vertexColour: light omitted`.

**The node.** `LookSettings` gains `vertexLight: 'off' | 'lamps' | 'painted' | 'both'`, default `'off'`, in `appearance/later`.

- `lamps` moves the lamp sum of the look to the vertex stage. It is the same `lampRows` table and the same TSL function, called inside `vertexStage()` in place of the fragment stage. That is why it is not a second light model. Contract C1 to C11 of M4A.0 holds without change.
- `painted` multiplies the light by the painted stream.
- `both` does both.

The TSL lives in `packages/3d/src/shaders/vintage/painted/` (new module, about 140 lines): `paintedLight(stream)`, `vertexLamps(rows)` and `applyVertexLight(lit, settings)`. No file of `shaders/vintage/light` (at most 415 lines after M4A.0) grows by more than the one call.

### 5.4 Vintage Low Pixel and High Pixel (`M4B.0d`)

Spec A row: "The reserved `pixel` filter slot, render-resolution target, `nativeGrid3D`", and not "a new stage".

**What M4A.0 left.** Section 3.6 of M4A.0 Revision 2 reserves the name alone (*from M4A*). There is no fixed order of scene filters: `sceneFilterOrder` was dropped, and a list keeps its own order. `reservedFilterNames` is `['pixel']`. `filterSteps` skips an entry named `pixel` where it stands, `automata check` notes that the filter draws nothing yet, and registering a `ScreenFilter` named `pixel` throws. The frame carries `FrameView3D.lines`, the count of render lines of this frame.

**What this unit lifts.** `M4B.0d` removes `pixel` from `reservedFilterNames`, the skip in `filterSteps`, the note of `automata check` and the throw, in the same commit that registers the filter. `reservedFilterNames` is then empty and is deleted with its test. The change of `tests/characterization/api.snap` is that one name. A look of today that lists `pixel` draws nothing for it before this unit and the filter after it. No look of the base commit lists a filter of that name (*measured* by a search of `packages` and `examples`).

```ts
// packages/3d/src/vintage/pixel/filter.ts (new module, about 150 lines)
export const pixelSettings = contentKind({
  name: 'pixelFilter3D',
  format: 1,
  schema: z.strictObject({
    fit: field(z.enum(['whole', 'sharp']), { label: 'Scale' }),
    snap: field(z.boolean().default(false), { label: 'Snap vertices to the grid' }),
    warp: field(z.number().min(0).max(1).default(0), { label: 'Texture warp', unit: 'share' }),
  }),
})
/** The filter that takes the name `pixel`. */
export function pixelFilter(): ScreenFilter

// packages/3d/src/vintage/pixel/presets.ts
/** Look settings of Vintage Low Pixel: 240 lines, whole pixels, snapped vertices. */
export const vintageLowPixel: Partial<LookSettings>   // { gridLines: 240, filters: [grade, pixel { fit: 'whole', snap: true }, paletteSnap] }
/** Look settings of Vintage High Pixel: 480 lines, sharp scaling. */
export const vintageHighPixel: Partial<LookSettings>  // { gridLines: 480, filters: [grade, pixel { fit: 'sharp', snap: false }, paletteSnap] }
```

- **One knob for resolution.** The count of lines is `gridLines` of the look, times `lineScale` of the pass settings, clamped to the height of the output (M4A.0 section 7.1). `pixelFilter3D` has no `lines` of its own, so no two numbers can disagree. Low Pixel is a look with `gridLines: 240`, and High Pixel one with `gridLines: 480`. A look that sets neither keeps today's default: `gridLines` is optional (*measured*, `packages/3d/src/appearance/schema.ts:95`), and `nativeGrid(width, height, lines = 360)` draws 360 lines (`packages/3d/src/vintage/settings/settings.ts:12`). That default does not move.
- The filter reads `FrameView3D.lines` and the size of the output, and nothing else about resolution. It adds no pass before the scene: the scene is already drawn at the size of the grid.
- `whole` scales by the largest whole number that fits and letterboxes the rest. `sharp` scales by that whole number with nearest and then by the rest with linear, so a pan does not shimmer.
- `snap` rounds the clip position of a vertex to the grid in the vertex stage of the Vintage material. `warp` blends from perspective-correct to affine texture coordinates. Both are functions of the new module `shaders/vintage/pixel` and are off unless the filter is in the list.
- **Where `pixel` stands.** A list keeps its order, as M4A.0 fixes. The two presets write `grade`, `pixel`, `paletteSnap` in their own lists, so the palette snaps the low picture, which is what a palette is for. An author may put `pixel` anywhere among the scene filters. `automata check` notes a list in which `paletteSnap` stands before a `pixel` with `fit: 'sharp'`, because the linear step would then blend colours of the palette. It is a note and not a failure.
- "Less motion" changes nothing here. The picture holds still by design.
- Decision `D15` locks 240 and 480 lines, written as `gridLines`.

---

## 6. `M4B.1`: sky, fog, fog volumes, clouds and weather (`R5-10`, phase 2)

Spec A row: "Nodes, `atmosphere3D` and `globalUniforms`. Fog inside a box, a ball or a cone is a component and a node", and not a second atmosphere type.

### 6.1 `atmosphere3D` additions

All optional. A file without them draws today's picture. The schema of the additions lives in the new module `atmospheres/later`, because `atmospheres` holds 503 lines (*measured*).

```ts
scattering: z.strictObject({
  rayleigh: linearColour,                                   // per kilometre
  mie: z.number().min(0).max(1),                            // per kilometre
  mieDirection: z.number().min(0).max(0.99),                // forward share
  ozone: z.number().min(0).max(1),
  ground: linearColour,
}).optional(),
clock: z.strictObject({
  latitude: z.number().min(-90).max(90),                    // degree
  day: z.int().min(1).max(365),
  north: z.number().min(0).max(360),                        // degree, from +Z
}).optional(),
fog: fog.extend({
  scatter: z.number().min(0).max(1).default(0),             // share of light a froxel sends on
  forward: z.number().min(0).max(0.99).default(0),
  reach: z.number().positive().max(2000).default(160),      // metre
}),
clouds: z.strictObject({
  cover: share, base: metres, thickness: metres, density: share, shadow: share,
}).optional(),
snow: share.optional(),
wetness: share.optional(),                                  // left out, it follows `rain`
```

### 6.2 Sky and time of day (`M4B.1a`, `M4B.1b`)

- `sky: 'scattering'` builds two tables in the `atmosphere` group: transmittance (256 by 64) and sky view (192 by 108), after the method of Hillaire. Without compute they are two smaller passes. They are built again only when the atmosphere or the sun changes, never each frame. The existing sky cube (`skyCubeSize`) is filled from the sky-view table, so every reader of the cube works without change.
- `sunDirection3D(time, clock)` is a pure function in `packages/3d/src/sky/` (new module). It uses `core/numbers` trigonometry, because the direction reaches recorded frames and the baker's sun keys.
- `blendAtmospheres(from, to, share)` is pure and blends two files field by field. A game moves time by blending keyed files. Baked sun keys (`lightKey`, `sunKeys`) stay as baked. Live time moves the sky colour, the unbaked sun and, after `M4B.2g`, the baked sky light.

### 6.3 Froxel fog (`M4B.1c`)

- The grid is 80 by 45 by 32 cells at medium and 160 by 90 by 64 at high and ultra, with slices spaced by the exponent of depth out to `fog.reach`.
- Three steps in the `atmosphere` group. Inject writes density (height fog and volumes) and the light that scatters in (the sun through its shadow cascade, clustered lamps, and ambient from the light field). Blend mixes 0.9 of the reprojected last grid. Integrate sums front to back into a 3D texture.
- The forward and the composite read `fogAt(uv, depth)`, one sample. That function lives in `packages/3d/src/shaders/modern/fog/` (new module) and replaces the fog term of `shaders/modern/frame` and `forward` when the line is on.
- Without compute the analytic height fog draws, and it is the first reader of `fog.height`:
  `amount = density * exp(-falloff * (eyeY - height)) * (1 - exp(-falloff * rayY * distance)) / (falloff * rayY)`, with the limit taken when `rayY` nears 0.
- Vintage keeps its own fog. Its trace says `volumetricFog omitted`.

### 6.4 Fog volumes (`M4B.1d`)

```ts
// packages/3d/src/scene/volumes/fog.ts (new module `scene/volumes`, which stands before `scene`)
export const fogVolume = z.strictObject({
  shape: field(z.enum(['box', 'sphere', 'cone']), { label: 'Shape' }),
  size3D: field(position, { label: 'Size', unit: 'metre', control: 'vector3D' }),
  density: field(z.number().min(0).max(8), { label: 'Density', unitless: 'Per metre' }),
  colour: field(linearColour.optional(), { label: 'Colour' }),
  edge: field(z.number().min(0).max(1).default(0.25), { label: 'Soft edge', unit: 'share' }),
  blend: field(z.enum(['add', 'replace']).default('add'), { label: 'Blend' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority' }),
})
// scene component: fogVolume3D
```

- `size3D` holds half extents for a box. A sphere reads `x` as its radius. A cone reads `x` as the radius of its base and `y` as its height, with the tip at the origin of the object. `check-content` refuses a scale that is not uniform on a sphere or a cone, with the same fix text as `scaleFix` of the physics.
- `replace` lets a room be clear of the fog outside it.
- The node `fog-volumes` packs the visible volumes into one uniform block, sorted by priority and then by id, so the order is the same on every run. A row holds the inverse matrix (12 numbers), the shape, the density, the colour, the edge and the blend: 20 floats, 80 B a volume, and 1,280 B for the 16 of ultra, well inside a block of 16,384 B. The count is capped by `PassSettings.fogVolumes`. A volume over the cap is dropped farthest first and the trace names it.
- With froxels, the inject step loops over the rows and evaluates a signed distance for each cell.
- Without froxels, the composite does one ray test per volume and pixel: slabs for a box, a quadratic for a sphere, a quadratic with a cap for a cone. The fog is `density * chord * edge`. At most 4 volumes are drawn this way.
- A custom density shader is not built. It has no second public user in this repository, which rule 2 of section 1.3 asks of every seam (decision `D13`). It is *owed at the stop* as a question.

### 6.5 Clouds and weather (`M4B.1e`, `M4B.1f`)

- `clouds: 'layer'` samples a tiling noise on a plane at `clouds.base` and writes it into the sky cube. `volume` marches 32 steps (64 at ultra) at a quarter of the size in the `atmosphere` group and reprojects.
- The noise texture is built at load from an integer hash. It has no file and the same bytes on every device.
- Cloud shadow is one 2D mask that both lights multiply into the sun. Its matrix and texture are global uniforms (`cloudShadow`).
- Weather writes three global uniforms: `wetness`, `rainStrength`, `snowStrength`. The puddles and the wet surface of M4A.0g (*from M4A*) read `wetness`. Rain and snow sheets are emitter presets that draw in the late cards slot (*from M4A*) and move to the GPU path in `M4B.7a`.
- God rays are not built here. Section 10.5 says why, and decision D10 records it.

**Snow on the ground.** Follow the `snow` example in [dxu/wobble-fx](https://github.com/dxu/wobble-fx). Use `snowStrength` to build up a procedural heightfield on upward-facing surfaces. Snow crystals glint as the view changes. Backlit crystals form a halo round the sun, and the wind blows particles of spindrift close to the ground. Give the weather and atmosphere example a breakdown mode that lets the player switch each layer on and off independently.

---

## 7. `M4B.2`: reflections, global light, environment maps and the baker (`R5-11`, phase 3)

Spec A row: nodes, loaders in `AssetServer`, the kept pass name `reflections`. Not a second picture loader, not a pass setting outside `PassSettings`, not a baker inside a shipped game, not a second baked-light file format.

### 7.1 Float environment maps (`M4B.2a`)

```ts
// packages/3d/src/environment/loaders.ts (new module, about 160 lines)
/** Adds the `.hdr` and `.exr` loaders to the asset server of a game. */
export function addEnvironmentLoaders(assets: AssetServer): void
/** Filters a float map for image-based light. Runs on load and on a swap, never each frame. */
export function filterEnvironment(owner: RenderOwner, map: EnvironmentMap): FilteredEnvironment

// atmosphere3D gains:
environment: z.strictObject({
  map: assetPath,                       // a `.hdr` or `.exr` file
  strength: z.number().min(0).max(16).default(1),
  turn: z.number().min(0).max(360).default(0),   // degree about +Y
}).optional()
```

- The loaders wrap `HDRLoader` and `EXRLoader` of `three/addons/loaders` (*measured*: both ship in 0.188.0). No new package. This follows Spec A section 8.6, not the older "decoder of our own" of step 23 (decision `D11`). They run in `packages/3d` at run time alone.
- `module3D` calls `addEnvironmentLoaders` through `AssetServer.add(loader)`. The loader honours the `signal` it is given and releases its texture in `release`.
- `filterEnvironment` uses `PMREMGenerator` of the renderer (split sum). The filtered map takes the place of the sky cube for image-based light when `environment` is set.
- When float filtering is missing, the map is read with nearest and blended by hand in the TSL sampler. When float targets are missing, the map is tone-compressed to 8 bits at load and the trace says `environment lowered`.
- Architecture tests name `packages/3d/src/environment/loaders.ts` as the one importer of both add-ons.
- **A bake keeps the gradient sky.** `world-builder` may import `core`, `3d`, one entry of `art` and `zod`, and so not `three` (*measured*, `packages/world-builder/tests/architecture.test.ts:32`), and `environment/loaders.ts` is the one importer of the two add-ons. So the `environment` of an atmosphere lights the run-time picture alone. The baked probes and the baked sky light of a scene still come from `sky` and the sun keys. Probes and sky light baked from a float map are *owed at the stop*. The way there is a pure decode exported from `@automataframework/3d`, which `world-builder` may import, as a later unit (decision `D11`).

### 7.2 Reflections (`M4B.2b`, `M4B.2c`, `M4B.2d`)

- `M4B.2b` adds the `reflections` line, the depth pyramid (a step of the `visibility` group, or smaller passes without compute) and the node `screen-reflections`. The node starts from `SSRNode` of `three`, at half size, with a roughness cut at 0.6. Where a ray misses it reads a probe, then the filtered environment.
- `M4B.2c` adds probes.

```ts
export const reflectionProbe = z.strictObject({
  size3D: field(position, { label: 'Box', unit: 'metre', control: 'vector3D' }),
  faces: field(z.literal([32, 64, 128]).default(64), { label: 'Face size', unit: 'pixel' }),
  parallax: field(z.enum(['box', 'none']).default('box'), { label: 'Parallax' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority' }),
})
// scene component: reflectionProbe3D
```

  A probe is baked and only sampled, as step 23 says. The TypeScript baker traces it with `probeTracer`, which already exists. The faces are filtered offline and stored as an additive record in the one baked-light file (section 1.6). A game never bakes. Decision `D18` locks the baked path alone.
- `M4B.2d` adds specular anti-aliasing (roughness is widened by the screen derivative of the normal, capped at 0.18) and specular occlusion from the bent normals that `bakeSky` already writes.

### 7.3 Global light (`M4B.2e`)

- `probes` samples the existing irradiance volume per pixel and weighs each probe by the sky visibility stream so light does not leak through a wall. It adds no new probe format.
- `screen` starts from `SSGINode` with `DenoiseNode` of `three`. Ultra only.
- `baked` is today's picture.

### 7.4 Baked-light upgrades (`M4B.2f`, `M4B.2g`)

- `lightmapFilter: 'bicubic'` reads the lightmap through `textureBicubic` of TSL. It moves no bake byte.
- **Tinted baked shadows, as an opt-in.** A ray through a material with transmission keeps the colour it passes, so glass throws coloured light. It runs only for a plan that sets `bake.tintedShadows` (section 1.6). A plan without the switch bakes the bytes of today, tinted glass or not. The new example `packages/examples-3d/tinted-glass` sets it. No existing digest moves (decision `D8`). The tint lives in the new module `light/tint` of `world-builder`, and `light/trace.ts` gains one call.
- Baked sky light (A24). The per-vertex `sky` stream is a share of open sky. Both lights multiply it by the live sky colour of `atmosphere3D`, sampled along the bent normal. A change of time then changes the ambient of a baked room without a new bake. The stream exists (*measured*). `M4B.2g` makes both lights read it the same way and adds the test that a blended atmosphere changes the ambient. This unit moves frames that exist: the ambient of every baked room now follows the live sky colour. Its first commit lists them (section 1.7).

### 7.5 Unwrap comparison (`M4B.2h`)

An evaluation with a report and no shipped code. It unwraps one imported model with `unwrapUVs` of `three` (*measured*: ships in 0.188.0) and compares the result with the layout of today's baker. It records chart count, stretch, seam length, packed share, seconds and whether both engines give equal bytes. No package joins for it: xatlas is not tried (decision `D6`). `unwrapUVs` is called from a script under `scripts/` that the report names, because `world-builder` may not import `three` (*measured*, `packages/world-builder/tests/architecture.test.ts:32`). If the report favours `unwrapUVs`, making it the unwrap of the baker is a later unit that this spec does not plan.

### 7.6 The baker seam (`M4B.2i`)

```ts
// packages/world-builder/src/light-bake/seam/baker.ts (new module `light-bake/seam`)
export type LightBakeJob = {
  readonly scene: string       // path of scene.json
  readonly geometry: string    // path of geometry.bin
  readonly out: string         // folder for light.bin and report.json
  readonly threads: number
  readonly seed: number
}
export type LightBakeReport = {
  readonly baker: string       // `typescript` for the one baker of M4B
  readonly version: string
  readonly digest: string
  readonly seconds: number
  readonly rays: number
  readonly bounces: number
  readonly warnings: readonly string[]
}
export type LightBaker = {
  readonly name: string
  bake(job: LightBakeJob): Promise<LightBakeReport>
}
/** The baker of `light-bake`, behind the seam. */
export const typescriptBaker: LightBaker
```

**The file boundary.** `scene.json` has format 1 and holds the bake settings, the lights, the material table, the mesh ranges, the probe grid and the lightmap layout. `geometry.bin` is little-endian: the magic `AFLB`, a version, four counts, then positions (three 32-bit floats a vertex), normals (three), lightmap coordinates (two), indices (32-bit) and a material index (16-bit) for each triangle. `light.bin` holds 32-bit float lightmap values, probe values, the `sky` bytes and the bent normals. `report.json` is `LightBakeReport`. The existing encoder turns `light.bin` into the one baked-light file. There is no second format.

**Rules.**

1. `M4B.2i` moves the TypeScript baker behind this seam with equal bytes on every example. It runs in the same process. The bake command writes the boundary files only with `--keep`.
2. **`lightHash` is not edited.** It is the first 32 bytes of every `light.bin`, `environment/build.ts:147-151` compares them on every check, and `stamps.snap` holds 12 of them (*measured*). M4B ships one baker, so nothing about a baker enters the hash. The check of the unit is that every stamp of `stamps.snap` and every digest of `digests.snap` is equal through the seam.
3. **The rule for a later baker** is fixed here so that it cannot move a stamp either: the name and the version of a baker enter `lightHash` only when the baker is not `typescript`. Absent means equal. `report.json` always names the baker and its version, for every baker.
4. No file of `packages/3d`, `packages/core` or `packages/worlds` may import the seam, and an architecture test holds that. A shipped game holds no baker.
5. `M4B.2i` is the last unit of phase 3 and its gate.

**What is deferred (decision `D5`).** Revision 1 planned a unit `M4B.2j`, a Rust baker with a crate, a toolchain file and a change to the CI workflow. It is dropped. Nothing from Cargo and no workflow change lands on `main` in M4B. The seam is what a later baker would plug into, and the four conditions of A16 stand for it unchanged: equal bytes on one thread and on many, equal bytes on Windows, Linux and macOS or one named platform for every bake, a result that is clearly better or at least five times faster, and a build in CI that the owner approves. Many bounces and a 3D probe volume for splat characters were parts of that spike and wait with it. All of it is *owed at the stop* as one question.

---

## 8. `M4B.3`: geometry at scale and foliage (`R5-12`, phase 4)

Spec A section 10.5 has no row for `M4B.3`. Step 23 defines it. Decision `D2` locks it in scope. No other phase depends on it except through the depth pyramid, which `M4B.2b` makes.

- **Levels of detail (`M4B.3a`).** A model import may ask for up to three levels: `levels: z.int().min(0).max(3).optional()` on the import settings of `world-builder`. The build makes them in `packages/world-builder/src/asset-shape/levels.ts`, the one simplifier of the package, which M4A.0p moves to `meshoptimizer` 1.3.0 (*from M4A*). The unit extends that file to return the chain of levels and adds no second simplifier. They are an additive record, written only when `levels` is above 0 (section 1.6). The field has no default, so the settings of a model that does not ask stay the bytes of today. A two-engine test proves equal bytes. At draw, a level is picked by its error on screen and two levels are blended over 8 frames with the dither of section 4.5. There are no impostors.
- **GPU culling and indirect draws (`M4B.3b`).** A step of the `visibility` group tests each instance against the frustum and the depth pyramid of the last frame, and writes the arguments of indirect draws. Whether `three` 0.188.0 lets a mesh draw from an indirect buffer on both backends is the first thing the unit proves (*inferred*, not run). Without it the CPU frustum cull and the sector cull stay, which is today's path.
- **Meshlets (`M4B.3c`).** An evaluation with a report and no shipped code. On a branch it builds clusters with `meshoptimizer` in `world-builder`, culls them in the `visibility` group, and measures against `M4B.3b` on the ultra scene. The unit merges the report alone, and no `meshlets` line joins `PassSettings` (decisions `D2` and `D14`).
- **Grass, wind and foliage (`M4B.3d`).**

```ts
export const foliage = z.strictObject({
  model: field(assetId, { label: 'Model' }),
  density: field(z.number().min(0).max(64), { label: 'Density', unitless: 'Per square metre' }),
  seed: field(z.int().min(0).max(2147483647), { label: 'Seed' }),
  sway: field(z.number().min(0).max(1).default(0.5), { label: 'Sway', unit: 'share' }),
})
// sector component: foliage3D
```

  Places come from an integer hash of the seed and the cell, so a meadow is the same on every device. Blades and plants are instances. `grassBlades` caps the count. Wind is three global uniforms from `atmosphere3D.wind`, and one TSL function `windSway(position, phase)` that foliage and cloth cards share. It lives in the new module `packages/3d/src/shaders/surface/wind/`, because `shaders/surface` holds 430 lines after M4A.0 (*from M4A*). Foliage has no collider and is never read by the tick. "Less motion" sets sway to 0.
- **Coplanar cull (`M4B.3e`, A24).** `world-builder` finds triangles of two static pieces that lie in one plane and overlap. It removes the hidden one or recesses it by 1 millimetre, by the rule that the piece with the lower id wins. It uses `Math.sqrt` only. It lives in a new module `packages/world-builder/src/coplanar/`, because `plan-compile` holds 671 lines. **It is an opt-in.** It runs only for a plan that sets `bake.coplanarCull` (section 1.6), and a plan without the switch compiles to the bytes of today. The new example `packages/examples-3d/coplanar` sets it. No existing digest moves (decision `D8`).

---

## 9. `M4B.4`: materials, `nextPass`, `grow` and decals (`R5-13`, phase 5)

Spec A row: `Material3D`, `stencil`, `instanceUniforms`. Not a second material type.

### 9.1 `nextPass` and `grow` (`M4B.4a`)

```ts
// material3D gains
nextPass: field(id.optional(), { label: 'Draw again with', reference: 'material3D', control: 'reference' }),
grow: field(z.number().min(0).max(0.25).default(0), { label: 'Grow', unit: 'metre' }),
depth: field(z.strictObject({
  test: z.enum(['nearer', 'farther', 'always']).default('nearer'),
  write: z.boolean().default(true),
}).optional(), { label: 'Depth' }),
faces: field(z.enum(['front', 'back', 'both']).default('front'), { label: 'Faces' }),
```

If `material3D` already has depth or face fields under other names once Gate M4A has passed, the unit uses those and adds nothing. This spec did not find them at the base commit (*inferred* from the strict schema in `packages/3d/src/materials/material.ts`).

Rules:

1. `nextPass` names another `material3D`. A thing with that material is drawn once more with the named one, right after its own draw, in the same bucket of the same `ScenePass`. The chain order is the order of the links. `stencil.order` still sorts whole things.
2. `check-content` refuses a cycle and a chain longer than 3, and names the files.
3. `PassSettings.materialPasses` caps the links that are drawn. A link over the cap is left out and the trace says `materialPasses`.
4. Each pass is a draw call. `NodeTrace.draws` counts it and the draw cap of the tier holds it.
5. `grow` moves a vertex along its world normal in the vertex stage, by metres. It does not change the collider, the picking shape or the shadow.
6. Every pass of a thing reads the same `instanceUniforms` block of 16 numbers. That is how a hit flash is driven: the game writes one number and the second material reads it.
7. `warmPipelines` is handed one entry per pass of a chain, so the first hit does not stall a frame. The chain is expanded before the call, and `stage/pipelines` (at most 692 lines after M4A.0) gains no line.
8. The expansion lives in a new module `packages/3d/src/material-draw/passes/` (about 180 lines), because `material-draw` holds up to 455 after M4A.0. It stands before `material-draw`, which calls it.

### 9.2 Recipes (`M4B.4b`)

Five preset materials in `packages/3d/presets/materials/`, each data only, each with a station and a frame record:

| Preset | First pass | Second pass |
| --- | --- | --- |
| `outline-hull` | The thing itself | `grow` 0.02, `faces: 'back'`, unlit, one colour |
| `outline-through-wall` | Writes stencil bit 1 | `grow` 0.02, `depth.test: 'farther'`, where the stencil is not 1 |
| `hit-flash` | The thing itself | Unlit white, additive, strength from instance uniform 0 |
| `rim-highlight` | The thing itself | Fresnel term, additive, strength from instance uniform 1 |
| `x-ray` | The thing itself | `depth.test: 'farther'`, no depth write, one flat colour |

**Cloth.** Keep runtime cloth analytical and deterministic. Do not run a neural solver in the game. [Neural Deformable Optimizer (NeDO)](https://arxiv.org/abs/2612.31513) suggests two options for future garment tools. Drape the garment offline on the figure in its rest pose until the drape converges. Adapt the solver's iteration budget to the error that remains.

### 9.3 Surface detail and lobes (`M4B.4c`, `M4B.4d`)

Each is an optional field of `material3D` and a TSL function in world metres. The functions live in two new modules, `shaders/surface/detail` and `shaders/surface/layers`, beside `bandLimit` and `bumpNormal` of `shaders/surface` (*from M4A*), which gains no line.

| Field | Function | Notes |
| --- | --- | --- |
| `parallax: { scale, steps }` | `parallaxOffset`, `parallaxSteps` | Height from `maps.height`. `scale` in metres. |
| `maps.detail`, `detailSize` | `detailBlend` | Fades out by `bandLimit`. |
| `projection: 'uv' \| 'triplanar'` | `triplanar` | Three samples weighed by the normal. |
| `tiling: 'plain' \| 'broken'` | `brokenTiling` | A turn and a shift per tile from an integer hash. |
| `layers` (up to 3) | `layerBlend` | Each layer names a material and a mask of `vertex`, `height`, `slope` or a map. |
| `coat`, `sheen`, `anisotropy`, `iridescence`, `subsurface`, `transmission` | The lobes of the physical node material of `three` | `modern` only, under `materialLobes`. Vintage and `plain` omit them and the trace says so. |
| `weather: { wear, dirt, growth }` | `weathering` | Driven by baked occlusion, the sky stream and world noise. The `condition` of a sector surface picks a default. |

### 9.4 Decals (`M4B.4e`)

```ts
// packages/3d/src/decals/pool.ts (new module, about 220 lines)
export type Decal3D = {
  readonly position3D: Vector3D
  readonly normal3D: Vector3D
  readonly size: number          // metre
  readonly turn: number          // degree about the normal. The caller gives it. The pool never rolls one.
  readonly material: string
  readonly life?: number         // second
}
export function addDecal3D(owner: RenderOwner, decal: Decal3D): void
export function clearDecals3D(owner: RenderOwner): void
```

- The pool is a ring of fixed size, `PassSettings.decals`. A new decal overwrites the oldest. It allocates once.
- **The rows are a data texture, not a uniform block.** A decal is 16 floats: the inverse matrix (12), the material, the fade and two spare. 1,024 decals are 65,536 B, four times the 16,384 B that WebGL2 promises for a block. So the pool writes one float texture of four texels a decal, 64 by 64 for 1,024, and the shader reads it at the nearest texel, which WebGL2 does with no extension. On WebGPU the same accessor may read a storage buffer. Only the rows that changed are uploaded.
- `modern` projects each decal as a box that reads the scene depth. Vintage draws a biased quad, at most 16. Static `decal-` materials of the bake stay as they are. There is one decal path at run time.
- A decal is presentation. A game that must remember a mark keeps the fact in a saved store and adds the decal again on load.

---

## 10. `M4B.5`: lights, shadows, the flat mirror and shafts (`R5-14`, phase 6)

Spec A row: it pairs with the baked light of `M4B.2`. Nodes, `stencil`, `SecondView3D`, the pass name `reflections`. All of it is presentation. Not a second shadow path beside the cascades, and not a second way to draw a view.

### 10.1 Spot lights, profiles and cookies (`M4B.5a`)

`light3D` of type `spot` gains two optional fields: `profile` (a one-row picture of strength against angle) and `cookie` (a picture projected through the cone). Contract C7 of M4A.0 says the physical loop reads no cone yet. This unit makes it read `inner` and `outer` first, with a frame record, and then the two pictures under `lightCookies`. Reading the cone moves every recorded Modern frame with a `spot` lamp (section 1.7).

The lamp rows keep their layout, and the unit edits nothing of contract C1 to C11. The two spare floats of a row are not free: C5 reserves them for `RL-5`. A fifth row is not possible either, because 240 lamps of five rows are 19,200 B and a block holds 16,384 B. So the index of a cookie and of a profile travel in a second array, `lampPictures`: one row of four floats for each of at most 16 lamps that have a picture, 256 B, keyed by the place of the lamp after the ranked cut of C3. A seventeenth lamp with a picture draws as a plain cone, and the trace names it. `lampPictures` is a uniform block of its own and is never appended to `lights`: under `physical` that block already holds up to 16,208 B (M4A.0, C5), and 256 B more would pass 16,384 B.

### 10.2 Area lights and portals (`M4B.5b`)

- `light3D` gains the type `area` with `width` and `height`. `modern` draws it with the rectangle light of `three` and its two tables. `areaLights` caps the count. Vintage draws it as a point lamp at the centre and the trace says `area lowered`.
- `lightPortal3D` is a scene component with a `size2D`. The baker sends sky rays through portals first, so a window lights a room with fewer rays. It changes the bake of a scene only when that scene has a portal (section 1.6). The sampling lives in the new module `light/portals` of `world-builder`.

### 10.3 Sun shadow upgrades (`M4B.5c`)

- **Static shadow drawn once.** With `staticSunShadow`, each cascade keeps a depth picture of the static casters. It is drawn again only when the sun moves by more than 0.1 degree, when the cascade's bounds move by a texel, or when a static thing changes (a door, a broken piece). Each frame the kept picture is copied and the moving casters are drawn on top. It is the same cascade set and the same sampler. It is not a second shadow path.
- **Soft shadows.** A blocker search widens the filter by the distance to the blocker. It uses the taps of `shadowTaps`.
- **Capsule shadows.** A figure gives up to `capsuleShadows` capsules from its bones. The ground under it is darkened by the closed form for a capsule and a sun direction. It writes the green channel of `occlusion` beside the contact shadow of M4A.0 (*from M4A*).

### 10.4 The flat mirror and still water (`M4B.5d`)

```ts
export const mirror = z.strictObject({
  size2D: field(point, { label: 'Size', unit: 'metre', control: 'vector2D' }),
  strength: field(z.number().min(0).max(1).default(1), { label: 'Strength', unit: 'share' }),
  roughness: field(z.number().min(0).max(1).default(0), { label: 'Roughness', unit: 'share' }),
})
// scene component: mirror3D. The plane is the object's local XY plane.
```

- A mirror is a second view (section 4.2) from the camera reflected in the plane, with `clip` set to the plane, drawn into a `RenderTexture` at half size. The mirror's own material samples it by screen position. `stencil` marks the mirror so nothing else pays for it.
- It runs when `reflections` is `planar`. At high, one mirror is drawn each frame, the one that covers most of the screen. At ultra, two. The others show a probe.
- Still water is the same component with a water material. Waves stay the `waves` line of today.
- A mirror counts against `PassSettings.views`.

### 10.5 Shafts (`M4B.5e`)

One node, `light-shafts`, one screen pass at half size. For each pixel it marches 16 steps (32 at ultra) toward the sun on screen, reads the sun shadow cascade at each step, and adds the lit share. The start is `GodraysNode` of `three`. The march is jittered by the hash of section 4.5 and smoothed by the temporal pass that exists.

Step 23 puts "god rays" in phase 2 and Spec A puts shafts in `M4B.5`. This spec builds one node, here, because it reads the upgraded sun shadow. When froxel fog is on, the froxels already hold the same light and the node is skipped with the reason `froxel`. There are never two shaft paths (decision D10).

---

## 11. `M4B.6`: camera, per-view atmosphere and motion blur (`R5-15`, phase 7)

Spec A row: `atmosphere3D`, `CameraRig3D`, `SecondView3D`, the pass name `motionBlur`. Not a second camera stack and not a second filter seam.

### 11.1 Atmosphere per camera and per volume (`M4B.6a`)

```ts
export const atmosphereVolume = z.strictObject({
  shape: field(z.enum(['box', 'sphere']), { label: 'Shape' }),
  size3D: field(position, { label: 'Size', unit: 'metre', control: 'vector3D' }),
  atmosphere: field(id, { label: 'Atmosphere', reference: 'atmosphere3D', control: 'reference' }),
  groups: field(z.array(z.enum(['sky', 'fog', 'clouds', 'gains', 'grade', 'environment'])).min(1), { label: 'Groups' }),
  weight: field(z.number().min(0).max(1).default(1), { label: 'Weight', unit: 'share' }),
  fade: field(z.number().min(0).max(64).default(2), { label: 'Fade', unit: 'metre' }),
  priority: field(z.int().min(0).max(255).default(0), { label: 'Priority' }),
})
// scene component: atmosphereVolume3D

/** Pure. Blends the named groups of each override into the base, in order of priority and then id. */
export function resolveAtmosphere(base: Atmosphere, overrides: readonly AtmosphereOverride[], eye3D: Vector3D): Atmosphere
```

- A camera rig may name an atmosphere (`atmosphere?: string` on the rig file), and so may a `SecondView3D`. Each is one more override with weight 1.
- Each view resolves its own atmosphere. A monitor that shows a foggy yard does not fog the room it hangs in.
- It is presentation. The baker reads the base atmosphere of the scene only.
- It lives in `packages/3d/src/atmosphere-views/` (new module), because `atmospheres` holds 503 lines and `camera-rig` 452.

### 11.2 The physical camera (`M4B.6a`)

A rig may carry `physical: { aperture, shutter, sensitivity }` (an f-number, seconds, ISO). Exposure is `log2(aperture * aperture / shutter * 100 / sensitivity)` and takes the place of the meter when set. The aperture sets the blur circle of section 11.3. The shutter sets the blur length of section 11.4. A rig without `physical` behaves as today.

### 11.3 Depth of field (`M4B.6b`)

The node `depth-of-field` starts from `DepthOfFieldNode` of `three`. `photo` runs it in photo mode and in cutscene shots only. `always` runs it in play, at ultra. The photo camera's `focusDistance` and `focusStrength` are kept by M4A.1 with the trace note "focus: omitted, depth of field arrives in M4B.6" (*from M4A*). This unit reads them and deletes the note.

### 11.4 Motion blur (`M4B.6c`)

The node `motion-blur` starts from `MotionBlur` of `three`. It is one gather pass over the velocity that the temporal pass already writes. `photo` means photo mode and cutscene shots, one at a time, not during play. With "less motion" the line is lowered to `off` and the trace says why. This unit is the first file that may write the string `motionBlur`.

### 11.5 Lens filters and edges (`M4B.6d`, `M4B.6e`)

- `chromaticAberrationFilter()` is a display `ScreenFilter` whose strength is 0 until a game raises it. Its `safe` returns strength 0 under "less motion". It starts from `ChromaticAberrationNode` of `three`.
- `lensFlareFilter()` is a scene filter from `LensflareNode`, off by default.
- `deband` gains a choice of presets (`off`, `light`, `strong`), as step 23 asks. The unit reads today's field first and keeps its default picture.
- `antiAliasing` gains `'edges'`, which is `SMAANode` of `three`.
- `M4B.6e` adds the `upscale` line with two wrapped nodes of `three`, `FSR1Node` for `spatial` and `TAAUNode` for `temporal`, and a report that compares them at each tier. No package joins: `@pmndrs/upscaler` is not tried (decision `D7`). The times are those of the Mac of the Mac gate. Times from a real phone are *owed at the stop*.

---

## 12. `M4B.7`: particles, ragdoll, navigation, sound and the environment (`R5-16`, phase 8)

Spec A row: the A-25f emitter stays pure and seeded. Not a second emitter kind, bus list or modifier list. Not a second occlusion index or decal path. No fracture at run time. No private palette or look.

### 12.1 GPU particles (`M4B.7a`, `M4B.7b`)

```ts
// `emitter` gains one optional block. Without it the file means what it means today.
gpu: z.strictObject({
  count: field(z.int().min(1).max(65536), { label: 'Count on the GPU', unit: 'count' }),
  trail: z.strictObject({ points: z.int().min(2).max(16), width: z.number().positive().max(1) }).optional(),
  collide: field(z.enum(['none', 'depth', 'height']).default('none'), { label: 'Collide with' }),
  bounce: field(z.number().min(0).max(1).default(0.3), { label: 'Bounce', unit: 'share' }),
  child: field(nameSchema.optional(), { label: 'Emitter started when one dies' }),
  pulls: z.array(z.strictObject({
    position3D: position, strength: z.number().min(-100).max(100), radius: z.number().positive().max(64),
  })).max(4).optional(),
}).optional()
```

Rules:

1. `particlesAt2D` and `particlesAt3D` do not read `gpu`. Their output for every existing file is byte-equal before and after. A test compares 1,000 sampled times on both engines.
2. The count of 1 to 256 stays the count of the particles a game may read. `gpu.count` is the count that is only drawn.
3. The GPU path has state (place, speed, age) in the `particles` compute group. It is seeded from the same `seed` through the integer hash of section 4.5. It is not promised to match the CPU path particle by particle. It is promised to be the same on every run of the same device and frame counter.
4. Spec A section 12.7 left `attract` and `repel` out of the CPU effectors because they need a running sum. `pulls` is that running sum, on the GPU, as presentation.
5. `depth` collides with the scene depth of the last frame. `height` collides with a top-down height picture that is drawn once per sector group at load.
6. A trail keeps a ring of past places per particle and draws a strip.
7. Without compute, or with `gpuParticles` at 0, the CPU particles draw. `M4B.7a` also turns their one `drawBox` per particle into one instanced draw, with equal pixels.
8. `lessMotion` holds for both paths.
9. The code lives in `packages/3d/src/particles/` (new module). `packages/3d/src/module` (665 lines) loses the particle loop to it.

### 12.2 The ragdoll of `physicalBone` (`M4B.7c`)

```ts
// packages/physics/src/joints/ (new module, about 320 lines)
const ends = { from: bodyId, to: bodyId, anchorFrom3D: position, anchorTo3D: position }
export const jointSchema3D = z.discriminatedUnion('type', [
  /** Turns freely about its anchor. It has no limits. */
  z.strictObject({ type: z.literal('ball'), ...ends }),
  /** Turns about one axis, between `min` and `max` when `limits` is given. */
  z.strictObject({
    type: z.literal('hinge'),
    ...ends,
    axis3D: position,
    limits: z.strictObject({ min: degrees, max: degrees }).optional(),
  }),
  z.strictObject({ type: z.literal('fixed'), ...ends }),
])
export type JointDescription3D = z.input<typeof jointSchema3D>
export function addJoint3D(world: LiveWorld, joint: JointDescription3D): JointHandle3D
export function removeJoint3D(world: LiveWorld, joint: JointHandle3D): void

export type RagdollJoint3D =
  | { readonly type: 'ball' }
  | { readonly type: 'hinge'; readonly axis3D: Vector3D; readonly limits?: { readonly min: number; readonly max: number } }
  | { readonly type: 'fixed' }
export type RagdollBone3D = {
  readonly bone: string
  readonly parent?: string
  readonly shape: ShapeDescription3D
  readonly mass: number
  readonly joint?: RagdollJoint3D
}
export function startRagdoll3D(world: LiveWorld, id: string, bones: readonly RagdollBone3D[], pose: readonly BonePose3D[], push3D?: Vector3D): void
export function readRagdoll3D(world: LiveWorld, id: string): readonly BonePose3D[]
export function stopRagdoll3D(world: LiveWorld, id: string): void

// packages/3d/src/animation/solvers/physical-bone.ts
export type BonePose3D = { readonly bone: string; readonly position3D: Vector3D; readonly rotation: Quaternion }
/** Hands the poses of a ragdoll to the solver row of `physicalBone`. `null` lets the figure blend back. */
export function setPhysicalPose3D(owner: RenderOwner, figure: string, pose: readonly BonePose3D[] | null): void
```

- **Limits, as Rapier has them.** In `@dimforge/rapier3d-deterministic-compat` 0.21.0 only `UnitImpulseJoint` has `setLimits(min, max)`, and `RevoluteImpulseJoint` extends it. `SphericalImpulseJoint` extends `ImpulseJoint` and has none (*measured*, `dist/dynamics/impulse_joint.d.ts:191` and `:212`). So a `ball` has no limits and its schema has no such key, and a `hinge` takes one pair, `min` and `max`, in degrees about its axis. The unit turns degrees into radians by one multiply. A knee and an elbow are hinges. A shoulder, a hip and a neck are balls, and the shapes of the two bones stop the poses that a limit would have stopped (*planned*, and the fixture's pictures show it). A swing and twist cone on a ball is not built.
- **The modifier names joints and nothing else.** `physicalBone` is `{ joints, blend }`, where `joints` is a list of joint names (*measured*, `packages/core/src/clips/skeleton.ts:100` and `:37`). The bones of a ragdoll, their shapes, masses and joint types come from `ragdollBones(rig, joints)`, a pure function of the module that makes one capsule for each named joint from the rest lengths of the rig, a hinge where the human bone map names a knee or an elbow, and a ball elsewhere. A game may pass its own list in its place.
- **Who reads the ragdoll.** `packages/3d` may not import `@automataframework/physics` (*measured*, `tests/package-boundaries.test.ts:22`). So the solver row of `physicalBone` in `packages/3d/src/animation/solvers/` (*from M4A*, where it says "None. M4B.7") does not call the physics. `packages/worlds/src/play`, which imports both packages, calls `readRagdoll3D` after each tick and hands the poses over with `setPhysicalPose3D`. The row blends them into the animated pose by the modifier's `blend`. When the ragdoll stops, `play` hands over `null` and the row blends back over the ticks the modifier names. `BonePose3D` lives in `3d` and is exported from `@automataframework/3d/scene`, the entry through which `physics` already imports types of `3d` (*measured*, `physics/src/world/check.ts:1`).
- **Class.** Decision `D3` locks simulation. The bodies and joints live in the game's `LiveWorld`, step in the tick, are saved by `saveWorld` and are in the hash. Step 23 says so. Rapier's deterministic build is the engine (0.21.0, *measured*). The blended pose on the screen is presentation.
- **The registry is saved.** A `LiveWorld` keeps `ragdolls`, a map from the id of a ragdoll to the handles of its bodies and joints and the names of its bones, in the order they were made. `saveWorld` writes the map beside the snapshot of the engine, and a load restores it, so `readRagdoll3D` answers the same after a load and `stopRagdoll3D` finds what to remove. Without it a loaded world would hold bodies that no id names.
- **The rule that keeps it safe.** The start pose comes from the clip that `core/clips` samples at that tick, before any modifier. `core/clips` calls no engine trigonometry (*measured*). The posed figure of the screen, after look-at and reach modifiers, is presentation and never starts a ragdoll. `startRagdoll3D` has one caller, in `worlds/play`, and an architecture test refuses any other (risk K4).
- **Proof.** A fixture drops a ragdoll of 12 bones, with hinges at their limits, for 600 ticks. The hash at every 60th tick is equal on `node`, on `bun` and on a WebKit page, and equal after a save and a load at tick 300. After that load `readRagdoll3D` returns the 12 poses under the same id.
- **Fallback.** If the proof fails on any of the three engines, the ragdoll moves to the presentation world of section 12.3, reads the game's colliders as fixed copies and writes nothing back. The API above does not change. Only the world it is given does, and the registry is then not saved.

### 12.3 The presentation world, and parts that come off (`M4B.7d`)

A24 says that shards, debris and a loose chunk are presentation, and that "piece gone" is simulation state. So there is a second `LiveWorld`, made by `startWorld` with the same settings, that:

- steps with the frame, in fixed steps of `secondsPerStep`, at most 4 steps a frame;
- holds fixed copies of the game's static colliders, made at load and when a door or a piece changes;
- is never read by the tick, never saved and never hashed;
- caps its bodies by tier at 8, 16, 32 and 64. A body over the cap takes the place of the oldest.

It is a second instance of the one physics, not a second physics. It lives in `packages/worlds/src/loose/` (new module). `worlds` imports the physics today (*measured*), so no dependency is added.

```ts
/** Simulation. Marks a region of a figure as gone and tells the sockets. */
export function detachPart3D(engine: Engine, figure: string, region: string): void
```

- The fact lives in a saved store. `detachPart3D` lives in the new module `packages/worlds/src/facts/`, because `worlds/play` holds 576 lines (*measured*). `FigureUpdate.mask` (*from M4A*) hides the region and a cap mesh closes the hole.
- Sockets inside the region raise `unavailable`. A thing held at such a socket raises `lostContact`. Spec A names both events and `BoneSocket3D`. This draft did not confirm the socket type at the base commit, so the unit starts by reading it.
- The loose chunk is a body of the presentation world, started at the socket, with a burst from an emitter.
- A game may then send the figure to collapse, which is the ragdoll of section 12.2.

### 12.4 Paths over the mesh and link crossing (`M4B.7e`)

Decision `D4` locks that `navcat` does not come to run time. Three measured rules leave no other way:

- A dependency never feeds a state hash (Spec A section 8.6 rule 3 and its risk K-52, and rule 6 of section 14.1).
- No package but `world-builder` may import `navcat` or `math`, and no bundle of a browser entry may hold them (`tests/package-boundaries.test.ts:20`, `:154` and `:161`).
- `world-builder` may import `core`, `3d`, one entry of `art` and `zod`, and nothing of `worlds` (`packages/world-builder/tests/architecture.test.ts:32`).

So the walker gets a path search of the framework's own. None of the three tests changes, and `packages/worlds/package.json` gains no dependency.

```ts
// packages/worlds/src/navigation/ (new module, about 330 lines). It imports `core` and `3d` alone.
export type LinkType = 'jump' | 'climb' | 'ladder' | 'portal'
export type PathFlags = { readonly allow?: readonly LinkType[]; readonly refuse?: readonly LinkType[] }
export type PathStep3D =
  | { readonly kind: 'walk'; readonly to3D: Vector3D }
  | { readonly kind: LinkType; readonly from3D: Vector3D; readonly to3D: Vector3D; readonly cost: number }
/** The polygons of a baked mesh and the links of its scene, read once at load. */
export type NavigationRoutes3D
export function readNavigation3D(file: unknown, links: readonly NavigationLink[]): NavigationRoutes3D
export function findPath3D(routes: NavigationRoutes3D, from3D: Vector3D, to3D: Vector3D, flags?: PathFlags):
  { readonly status: 'complete' | 'partial' | 'failed'; readonly steps: readonly PathStep3D[] }
```

`LinkType` is the enum of `navigationLink` (*measured*, `packages/3d/src/scene/sectors.ts:24`).

- **The baked file does not change.** `bakeNavigationMesh3D` writes `{ format: 1, mesh }` as a baked output when a plan sets `navigationMesh` (*measured*, `packages/world-builder/src/navigation/mesh.ts` and `environment/build.ts:230`). Its bytes and its digest stay. `navigationPath` of `world-builder` stays too, as the build-side check that it is today.
- **Reading it.** `readNavigation3D` parses the baked JSON with a Zod schema of its own that names only the fields it reads: the vertices and the polygons of the mesh. It imports no type of `navcat`. Neighbours are worked out at load: two polygons are neighbours when they share two vertices, and the shared edge is their portal. The unit's first commit pins the shape of the file of `navcat` 0.5.0 in that schema and parses every baked mesh of the repository through it (*inferred*: the shape was not read for this revision).
- **Links come from the scene.** The links are not written into the mesh. `readNavigation3D` takes the `navigationLink3D` components of the scene's sectors, snaps each end to the nearest polygon within 0.5 metre, which is the reach of today's query (*measured*, `mesh.ts`), and adds an edge with the link's type and cost. A link whose end finds no polygon is named by `check-content`.
- **The search.** A* over polygons. The cost of a step is the distance between the midpoints of two portals, by `Math.sqrt`, or the cost of a link. The estimate is the straight distance to the goal. The open list is ordered by the sum, then by the index of the polygon, so two equal sums always leave in the same order. `flags` drops link edges before the search. A goal that cannot be reached gives `partial` with the path to the nearest polygon reached, and a start off the mesh gives `failed`.
- **The funnel.** The corridor of polygons is pulled straight over its portals by the funnel method. Its tests are cross products: add and multiply only. A link edge ends one funnel and starts the next, and becomes one step of its type.
- **Maths.** `core/numbers` and `Math.sqrt` alone. No engine trigonometry, no `Math.random`, no map or set whose order of iteration decides a result.
- **The walker.** `walkerFor(actor, map, blockers, speed)` takes a `PathMap3D` as `map` today (*measured*, `packages/worlds/src/agents/walker.ts:71`). The unit widens `map` to `PathMap3D | NavigationRoutes3D`. On a link step the walker plays the move: its place is a blend from `from3D` to `to3D` over a number of ticks that the cost gives, and it raises `link.started` and `link.ended` with the type, so the figure can play a clip.
- **Class.** Simulation. The proof is a hash over a route with all four link types, equal on `node`, on `bun` and on a WebKit page.
- **`navcat` as a reference.** A test under the root `tests/` asks both `navigationPath` of `world-builder` and `findPath3D` for the routes of the fixtures and needs equal statuses and lengths within 5 percent. It runs in the build and is never game state.

### 12.5 Steering (`M4B.7f`)

```ts
// packages/worlds/src/agents/steer/ (new module, about 260 lines)
export type Steered = { readonly id: string; readonly position3D: Vector3D; readonly velocity3D: Vector3D; readonly radius: number; readonly wish3D: Vector3D; readonly most: number }
export type Round = { readonly position3D: Vector3D; readonly radius: number }
/** Pure. Returns a new velocity for each walker, in the order of the input. */
export function steer(walkers: readonly Steered[], obstacles: readonly Round[], seconds: number): readonly Vector3D[]
```

- Each walker wishes to move toward its next path point. Each neighbour within 4 metres, and each `navigationObstacle3D`, forbids a half plane of velocities. The walker takes the allowed velocity nearest its wish. At most 8 neighbours count, the nearest first, ties broken by id.
- All walkers read the places of the last tick and write the next. The result does not depend on the order in which they are visited.
- The maths is add, multiply, divide and `Math.sqrt`. No trigonometry.
- **Class.** Simulation, in the tick and in the hash. The proof is 32 walkers crossing a square for 1,200 ticks with equal hashes on both engines and a WebKit page, and no two walkers closer than the sum of their radii less 1 centimetre.
- The crowd of `navcat` is a spike in a test file of `world-builder`, the one package that may import it. It is compared for smoothness and time. It is never game state and never in a bundle.

### 12.6 The occlusion index, and sound behind walls (`M4B.7g`, `M4B.7h`, `M4B.7i`)

```ts
// packages/worlds/src/occlusion/ (new module, about 300 lines). It imports no Node module.
export type SectorOcclusionIndex = {
  visible(from3D: Vector3D, to3D: Vector3D): boolean
  wallsBetween(from3D: Vector3D, to3D: Vector3D): number
  sectorsSeenFrom(sector: string): ReadonlySet<string>
  setBox(id: string, open: boolean): void
}
export function createSectorOcclusionIndex(scene: Scene3D): SectorOcclusionIndex
```

- The index is built at load from the sector loops, floor and ceiling heights, and portals of the scene. It needs no new bake record. Doors and partitions are boxes that `setBox` switches at run time.
- **The state of a box is derived presentation state.** The facts are simulation: "door open" and "piece broken" live in saved stores and in the hash. A box of the index is open or closed because of a fact, and is never a fact itself. One presentation system of `worlds/play` reads the facts after each tick and calls `setBox` where one changed. No simulation code calls `setBox` or reads the index, and an architecture test holds that. The index is not saved, not hashed and not in a replay.
- **On a load it is rebuilt.** `createSectorOcclusionIndex(scene)` builds every box as the scene file has it, and the same system then sets each box from the saved facts before the first frame. A test saves with one door open and one piece broken, loads, and finds both boxes in that state.
- A test of two points is a walk through sector edges in 2D with a height check. It uses add and multiply only. It is safe in a browser and gives the same answer on both engines.
- There is one index. The sound of this section, the shards of section 12.7 and the volumes of section 12.8 read it. `packages/worlds` depends on `packages/3d` (*measured*), so no file of `3d` can import it: what a node of `3d` needs of it reaches the stage as a plain set of ids (section 12.8). The sector cull of today and the shadow cache of section 10.3 keep their own inputs, and neither is a second index of walls.
- **Corner occlusion, as an opt-in.** For a plan that sets `bake.cornerOcclusion` (section 1.6), the bake adds one byte a vertex of short-range occlusion for wall corners and coves, from `lightOcclusion`. Both lights multiply the stream into the ambient where a scene has it. A plan without the switch bakes the bytes of today and draws the frames of today, so no existing digest and no existing frame moves. The new example `packages/examples-3d/corners` sets it. No pass line is added for it: the stream is one vertex attribute and one multiply, and a scene that does not want it leaves the switch out.

Sound, in two units.

- `M4B.7h`: a bus gains `effects`, a list of at most 4 of `{ type: 'equaliser'; low; mid; high }`, `{ type: 'lowPass'; frequency }`, `{ type: 'reverb'; impulse; wet }` and `{ type: 'duck'; by; amount; attack; release }`. They are nodes of Web Audio on the bus that exists. `listenFrom3D` gains the choice `head`, which sets the panner to its head model. Doppler changes the rate of a moving sound between 0.5 and 2. A sector may name a `reverb` impulse.
- `M4B.7i`: the wall.

```ts
// packages/core/src/sound-port/occlusion.ts (new module, because `requests` holds 624 lines)
/** Returns the share of a sound that passes from one place to the other, from 0 to 1. */
export type SoundOcclusion = (ear: Place, sound: Place) => number
export function setSoundOcclusion(engine: Engine, occlusion: SoundOcclusion | null): void

// packages/core/src/preview-ports/types.ts
readonly why: readonly { readonly what: 'file' | 'row' | 'distance' | 'bus' | 'quieter' | 'player' | 'wall'; readonly factor: number }[]
```

  `core` owns the port and knows nothing about sectors. `worlds` gives it `(ear, sound) => 0.5 ** index.wallsBetween(ear, sound)`, floored at 0.06. `read()` in `packages/core/src/audio-preview/listen.ts` adds a `wall` entry when the factor is under 1. `loudness` stays the product of `why`. The same factor lowers a low-pass on the voice, so a wall also dulls a sound. With no port set, nothing changes and no `wall` entry appears.
- **Class.** Presentation. `sound.heard` is a preview. A rule that must know whether an agent heard a thing uses `hears()`, which is unchanged.

### 12.7 Fracture (`M4B.7j`)

```ts
export const fracture = z.strictObject({
  cells: field(z.int().min(4).max(64), { label: 'Pieces', unit: 'count' }),
  seed: field(z.int().min(0).max(2147483647), { label: 'Seed' }),
  inside: field(id, { label: 'Material inside', reference: 'material3D', control: 'reference' }),
})
// scene component: fracture3D
```

- **Build.** `world-builder` scatters `cells` points in the piece's box from the seed, with the generator of `core`. Each cell is the piece clipped by the planes halfway to every other point. Clipping uses add, multiply and divide. The shards, their cap faces, centres and volumes are an additive record, written only for a scene with a `fracture3D` (section 1.6). A two-engine test proves equal bytes. It lives in a new module `packages/world-builder/src/fracture/`.
- **Run time.** Nothing is cut. `breakPiece3D(engine, piece)` is simulation, in `packages/worlds/src/facts/`. It sets the fact in the scene state and removes the collider, and it does nothing else. Presentation then sees the fact: it opens the box of the index (section 12.6), hides the piece and starts its shards in the presentation world of section 12.3, up to the tier's cap, with the rest as debris particles.
- A save holds "broken". A load shows the piece gone with no shards, and the box of the index is rebuilt from the fact.

### 12.8 Volumes of light (`M4B.7k`)

```ts
export const lightVolume = z.strictObject({
  shape: field(z.enum(['beam', 'cone', 'halo']), { label: 'Shape' }),
  length: field(z.number().positive().max(64), { label: 'Length', unit: 'metre' }),
  radius: field(z.number().positive().max(16), { label: 'Radius', unit: 'metre' }),
  colour: field(linearColour, { label: 'Colour' }),
  strength: field(z.number().min(0).max(16), { label: 'Strength' }),
  soft: field(z.number().min(0).max(4).default(0.5), { label: 'Soft where it meets a surface', unit: 'metre' }),
  door: field(id.optional(), { label: 'Switched with door' }),
})
// scene component: lightVolume3D
```

- A beam and a cone are additive shapes drawn in the late slot. Each fades where it meets the scene depth, over `soft` metres. A cone uses the closed form for light scattered along a ray through a cone.
- A halo is a card that faces the camera. Five depth taps round the lamp fade it when the lamp is hidden.
- `door` names a box of the occlusion index. The volume is drawn only while that box is open. The node cannot import the index, which lives in `worlds`. So the presentation system of section 12.6 hands the stage the set of closed box ids each frame through `setClosedBoxes3D(owner, ids)`, a call of the module `light-volumes`, and the node reads that set.
- A volume is presentation and makes no light. It is a different thing from the fog volume of section 6.4, which holds fog. `check-content` says so when both sit at one place with no lamp.

### 12.9 Skin, eyes and tracing (`M4B.7l`)

- Skin and eyes are two preset materials over the `subsurface` and `transmission` lobes of section 9.3. Morph targets exist (*from M4A*).
- Compute tracing and denoising are an evaluation with a report, at ultra only. The unit merges the report alone (decision `D14`).

---

## 13. `M4B.8`: the outside bridge

Spec A row: public seams alone. It proves that private render looks, private palettes and atlases, and private character and damage extensions can plug in with no fork: here with a synthetic stand-in for each, and in the private repository by a run that is *owed at the stop*. Not "any private name or file in this repository", and not "a general upgrade that is kept outside".

### 13.1 Three units

- `M4B.8a` audits the seams of section 3 against the fixture's needs and adds only what is missing, each with a public test.
- `M4B.8b` adds the synthetic fixture and its test.
- `M4B.8c` is the close. It ships the tarballs, the checklist script and the empty template for the private run. Then work stops.

### 13.2 The fixture

`tests/fixtures/external-bridge/` is one package. It has no dependency on the workspace. Its `package.json` names the packed tarballs (`file:../core.tgz` and so on), `three` 0.188.0 and `zod` 4.6.6, as `tests/fixtures/external-extension/package.json` does today (*measured*). Every id is made up and starts with `sample`.

| File | Category | What it does | Seams |
| --- | --- | --- | --- |
| `extension.json` | All | Id `sample`. Offers nodes `sample.edge`, shaders `sample.lines`, state `sample:marks`, flag `sample:sparks`. | S11 |
| `look.ts` | Look | `sampleLook(): LookDefinition`. It takes the nodes of `vintage` and adds the node `sample.edge`. Its `fit` lowers one line on WebGL2. | S2, S3 |
| `filter.ts` | Look | `sampleLines(): ScreenFilter` in display space. It darkens every second line. Its `safe` halves the strength under "less motion". | S1, S15 |
| `view.ts` | Look | A monitor that shows a second view with the sample look. | S12 |
| `palette.ts` | Palette | A `BuildStep` that writes a palette picture of 8 colours from a formula and an atlas of 4 checker tiles. Equal bytes on every run. | S8, S14 |
| `materials/` | Palette | Two `material3D` files that bind the atlas, one with `nextPass` to an outline. | S13 |
| `figure.ts` | Character | A figure of six boxes made in code, with a rig of five bones, registered and posed. One `baseFigureTemplate3D` file names it. | S4, S5 |
| `dent.ts` | Damage | A `FigureDeformer` at `afterSkin` that pushes vertices near a hit inward. | S6 |
| `marks.ts` | Damage | A `SurfaceOverlay` painted at a hit, a saved store `sample:marks` that remembers hits, a burst from an emitter with a `gpu` block, and one `detachPart3D`. | S7, S9, S10, S16 |
| `index.ts`, `tools.ts` | All | The module and the tool module. | S11 |

### 13.3 What the test claims

`tests/consumers/bridge.test.ts` packs the public packages, copies the fixture to a folder made by `mkdtemp` under the system's temporary folder, installs, and runs. It claims:

| # | Claim | How |
| --- | --- | --- |
| B1 | It type-checks with `strict` and with no `any`. | `tsc --noEmit` in the copied folder |
| B2 | It imports only package entries. | A scan of its imports against each `exports` map. No path holds `/src/`. |
| B3 | It builds. | `vite build` |
| B4 | The look is listed and draws. | A page reads the look list and one frame |
| B5 | The filter changes the frame and `safe` weakens it. | Two frame hashes and a pixel count |
| B6 | The second view shows the sample look while the screen shows another. | Two regions of one frame |
| B7 | The palette step gives equal bytes on `node` and on `bun`, and the snapped frame holds at most 8 colours. | A digest and a colour count |
| B8 | The atlas binds and the outline pass draws. | `NodeTrace.draws` rises by the count of outlined things |
| B9 | The figure registers, poses and releases with flat GPU bytes. | The leak counters |
| B10 | The deformer moves vertices and the overlay paints. | Two frame regions |
| B11 | The store survives a save and a load, and the marks come back. | A round trip |
| B12 | The state hash is equal with the flag `sample:sparks` on and off. | Two runs of 300 ticks |
| B13 | The state hash is equal on `node`, on `bun` and on a WebKit page. | Three runs |
| B14 | No file of the repository changed. | `git status --porcelain` is empty after the run |
| B15 | No file under `packages/` names `sample.` ids or the fixture's path. | An architecture test |
| B16 | The export of a game with the extension works and strips what `targets` says. | The export command |

The page runs in Chromium and in WebKit, on WebGPU where the browser has it and on the WebGL2 fallback.

### 13.4 Rules of the unit

1. A claim that fails because a seam is missing is fixed in `M4B.8a` by a public change with a public test. It is never fixed by a deep import, a copy of a public file, or a patch.
2. The fixture holds no art. Every picture and mesh is made by code in the fixture.
3. The fixture's README is the public guide "Plugging in from outside". It names the three categories in general words and no project.

### 13.5 The close, and the private run that is owed (`M4B.8c`)

The run in the private repository cannot happen unattended: no unit of this work has that repository, and none may. Decision `D17` locks what the unit ships in its place.

1. **The tarballs.** `scripts/bridge-pack.ts` packs the public packages at the commit of `M4B.8b` into a folder that its caller names, with a file of their SHA-256 digests. The tarballs are not committed and nothing is published.
2. **The checklist script.** `scripts/bridge-checklist.ts <folder>` runs claims B1 to B16 against any package folder that depends on those tarballs. It prints the commit of the tarballs, the date and three lines of the form `category: claims passed of claims run`. It prints no name, no path and no picture of what it was given.
3. **The empty template.** `docs/superpowers/audits/m4b-8-bridge.md` holds the commit, the three lines with their counts left empty, the count of forks, the count of edits to public packages, and a list of public units that a run asked for, by unit id. Its status line reads `awaiting the private run`. It holds no name, no path, no picture and no number of a private thing, and the `private-names` check passes on it.
4. **What the unit proves.** The checklist script passes 16 of 16 against the synthetic fixture of `M4B.8b`, on `node` and on `bun`. That is the proof that the script and the seams work. It is not the private proof and the template does not say that it is.
5. **Owed at the stop.** The owner, or an agent that the owner starts in the private repository, installs the tarballs there, runs the script against the real private look, palettes, atlases and extensions, and fills the counts in. If a count of forks or of edits is not 0, the cause becomes a public unit with a public test, and the run is made again. The owner signs the file.
6. The roadmap row of `M4B` is marked done but for the private run.
7. **Work stops here.** `M5.0` is not started.

---

## 14. Units

There are **54 units**: 4 in `M4B.0`, 6 in `M4B.1`, 9 in `M4B.2`, 5 in `M4B.3`, 5 in `M4B.4`, 5 in `M4B.5`, 5 in `M4B.6`, 12 in `M4B.7` and 3 in `M4B.8`. Revision 1 had 55. `M4B.2j` is dropped (decision `D5`).

### 14.1 Rules for every unit

1. One unit is one pull request from a branch off `main`. It needs Gate M4A and the units in its Needs column. No unit waits for the owner (decisions `D1` to `D20` are locked).
2. Every check of `AGENTS.md` passes: `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `bun scripts/check-line-budgets.ts`, `git diff --check`, and the `private-names` and `commit-authors` checks.
3. **Line budgets.** No module passes 700 lines. A new module aims at 400 or fewer. Section 14.4 gives each unit the most lines it may add to each module. A unit whose plan audit finds that it needs more splits the module first, in a commit of its own, and says so.
4. **Module order.** Every new folder of source is a module of its package's `modules.json`, added in the unit that adds its first file, at the position of section 14.5. A file may import only modules that stand before its own (*measured*, `tests/module-graph.test.ts:65-87`). A subfolder that is not listed counts toward its parent's budget, so no unit leaves one unlisted. A unit whose imports contradict a position of section 14.5 moves the line, never the rule, in its first commit, and says so.
5. No public type holds `any`. `tests/characterization/api.snap` and `declarations.json` change only by the names a unit lists.
6. Every name is a full word. A name takes `2D` or `3D` where both forms exist.
7. New code is MIT. **M4B adds no dependency** and edits no workflow file (decisions `D4` to `D7`). A unit that finds it needs either stops and reports. A dependency never feeds a state hash.
8. Shaders are TSL. A unit that starts from a node of `three` names it and wraps it in one file, so a later version of `three` changes one place.
9. A new `PassSettings` line is off in all four presets, has its ceiling in `tests/pass-fit.test.ts`, its rows in `passNotes3D`, and its fallback in the fit table of section 4.3. No unit raises a line in a preset.
10. **The Mac gate.** A unit with Yes in the table runs `pnpm test:browser:3d:webkit` on a Mac with Apple WebKit before it merges, on WebGPU and on the forced WebGL2 fallback of the project `webkit-webgl2` (*from M4A*, M4A.0d). It also runs `pnpm test:browser:3d`. Decision `D19` locks both backends. The two sound units run the WebKit audio page in its place (decision `D20`).
11. **A rendering unit** shows, as `AGENTS.md` asks: a walkthrough of several stations, a strip of 360 degrees, moving and settled frames, and `plain`, `vintage` and `modern` at four tiers. It shows flat GPU bytes and flat listener counts at phone, tablet and desktop sizes in both orientations. An independent visual reviewer reviews its pictures before the merge, and they are recorded as provisional (section 1.7).
12. A simulation unit shows equal hashes on `node`, on `bun` and on a WebKit page, and equal after a save and a load.
13. A build unit shows equal bytes on `node` and on `bun`, and the test `absent means equal bytes` where section 1.6 asks for it. No unit changes or removes an entry of `digests.snap` or `stamps.snap`.
14. The first unit of a phase needs the gate of the phase before it and reads its budget note as a ceiling (decision `D1`). The gate unit of a phase needs every other unit of the phase, takes the measurements again and adds the station to `/modern/`.
15. A unit that finds a private name in a public file stops and removes it before anything else.

### 14.2 The units, in order

Sizes are changed source lines: S up to about 200, M up to about 600, L up to about 1,200. "Needs" holds direct edges. "Revert only after" is the exact reverse of "Needs": it names the units that build on this one, and they are reverted first. "Moves existing frames" says whether a picture that exists at Gate M4A changes.

| Unit | Needs | Size | Mac gate | Moves existing frames | Revert only after |
| --- | --- | --- | --- | --- | --- |
| **M4B.0a** Baseline, caps test, budget notes | Gate M4A | M | Yes | No | `0b`, `0c`, `0d`, `1a`. Records only. |
| **M4B.0b** Tier 3: second views | `0a` | M | Yes | No | `5d`, `6a` |
| **M4B.0c** Vintage painted light. Splits `3d/scene` first. | `0a` | M | Yes | No | `8a` |
| **M4B.0d** Vintage Low and High Pixel | `0a` | M | Yes | No | `8a` |
| **M4B.1a** Atmosphere fields and the scattering sky | `0a` | L | Yes | No | `1b`, `1c`, `1e` |
| **M4B.1b** Time of day | `1a` | S | Yes | No | `1f`, `2g` |
| **M4B.1c** Froxel fog and the reader of `fog.height` | `1a` | L | Yes | No | `1d` |
| **M4B.1d** Fog volumes: box, sphere, cone | `1c` | M | Yes | No | `1f` |
| **M4B.1e** Clouds and cloud shadow | `1a` | M | Yes | No | `1f` |
| **M4B.1f** Weather and wetness. Gate of phase 2. | `1b`, `1d`, `1e` | M | Yes | No | `2a`, `2h` |
| **M4B.2a** `.hdr` and `.exr` environment maps | `1f` | M | Yes | No | `2b`, `2f`, `2g` |
| **M4B.2b** `reflections`, depth pyramid, screen reflections | `2a` | L | Yes | No | `2c`, `2d`, `2e`, `3b`, `5d` |
| **M4B.2c** Reflection probes | `2b` | M | Yes | No | `2i` |
| **M4B.2d** Specular anti-aliasing and occlusion | `2b` | S | Yes | No | `2i` |
| **M4B.2e** Global light: probes and screen | `2b` | L | Yes | No | `2i` |
| **M4B.2f** Bicubic lightmaps, and tinted baked shadows as an opt-in | `2a` | M | Yes | No. The switch is off when left out. | `2i`. No digest to restore. |
| **M4B.2g** Baked sky light | `1b`, `2a` | S | Yes | **Yes.** The ambient of every baked room follows the live sky colour. | `2i`. The moved frames come back. |
| **M4B.2h** Unwrap comparison (report) | `1f` | S | No | No | `2i`. Delete the report. |
| **M4B.2i** The baker seam. Gate of phase 3. | `2c`, `2d`, `2e`, `2f`, `2g`, `2h` | M | Yes | No | `3a` |
| **M4B.3a** Levels of detail | `2i` | M | Yes | No | `3b`, `3d`, `3e` |
| **M4B.3b** GPU culling and indirect draws | `2b`, `3a` | L | Yes | No | `3c` |
| **M4B.3c** Meshlets (report) | `3b` | S | No | No | `3e`. Delete the report. |
| **M4B.3d** Grass, wind and foliage | `3a` | L | Yes | No | `3e` |
| **M4B.3e** Coplanar cull as an opt-in. Gate of phase 4. | `3a`, `3c`, `3d` | M | Yes | No. The switch is off when left out. | `4a`. No digest to restore. |
| **M4B.4a** `nextPass` and `grow` | `3e` | M | Yes | No | `4b`, `4c`, `4e` |
| **M4B.4b** Five recipes | `4a` | S | Yes | No | `4e` |
| **M4B.4c** Parallax, detail, triplanar, broken tiling | `4a` | M | Yes | No | `4d` |
| **M4B.4d** Layers, lobes and weathering | `4c` | L | Yes | No | `4e`, `7l` |
| **M4B.4e** Decals. Gate of phase 5. | `4a`, `4b`, `4d` | M | Yes | No | `5a`, `5d` |
| **M4B.5a** Cones, profiles and cookies | `4e` | M | Yes | **Yes.** Every Modern frame with a `spot` lamp, once the physical loop reads `inner` and `outer`. | `5b`, `5c`. The moved frames come back. |
| **M4B.5b** Area lights and portals | `5a` | M | Yes | No | `5e` |
| **M4B.5c** Static sun shadow, soft and capsule shadows | `5a` | L | Yes | No | `5e` |
| **M4B.5d** The flat mirror and still water | `0b`, `2b`, `4e` | M | Yes | No | `5e` |
| **M4B.5e** Shafts. Gate of phase 6. | `5b`, `5c`, `5d` | S | Yes | No | `6a` |
| **M4B.6a** Atmosphere per view, the physical camera | `0b`, `5e` | M | Yes | No | `6b`, `6c`, `6d` |
| **M4B.6b** Depth of field | `6a` | M | Yes | No | `6e` |
| **M4B.6c** `motionBlur` | `6a` | M | Yes | No | `6e` |
| **M4B.6d** Lens filters, deband presets, edge anti-aliasing | `6a` | M | Yes | No | `6e` |
| **M4B.6e** Upscale nodes and their report. Gate of phase 7. | `6b`, `6c`, `6d` | S | Yes | No | `7a`, `7g` |
| **M4B.7a** GPU particles and the instanced CPU draw | `6e` | L | Yes | No | `7b`, `7c` |
| **M4B.7b** Trails, collision, children, pulls | `7a` | M | Yes | No | `7l` |
| **M4B.7c** Joints and the ragdoll of `physicalBone` | `7a` | L | Yes | No | `7d` |
| **M4B.7d** The presentation world and parts that come off | `7c` | M | Yes | No | `7j` |
| **M4B.7e** Paths over the mesh and link crossing | Gate M4A | M | No | No | `7f` |
| **M4B.7f** Steering | `7e` | M | No | No | `7l` |
| **M4B.7g** `SectorOcclusionIndex`, and corner occlusion as an opt-in | `6e` | M | Yes | No. The switch is off when left out. | `7i`, `7j`, `7k`. No digest to restore. |
| **M4B.7h** Bus effects, head panning, Doppler | Gate M4A | M | No. WebKit audio page. | No | `7i` |
| **M4B.7i** Sound behind walls: `wall` | `7g`, `7h` | S | No. WebKit audio page. | No | `7l` |
| **M4B.7j** Fracture | `7d`, `7g` | L | Yes | No | `7l` |
| **M4B.7k** Beams, cones and halos | `7g` | M | Yes | No | `7l` |
| **M4B.7l** Skin, eyes, tracing report. Gate of phase 8. | `4d`, `7b`, `7f`, `7i`, `7j`, `7k` | S | Yes | No | `8a` |
| **M4B.8a** Seam audit and missing public exports | `0c`, `0d`, `7l` | S | Yes | No | `8b` |
| **M4B.8b** The synthetic outside fixture and its test | `8a` | L | Yes | No | `8c` |
| **M4B.8c** The close, and what the private run needs. **Stop.** | `8b` | S | No | No | None. Delete the template and the two scripts. |

There are **54 units**: 12 of size S, 30 of size M and 12 of size L. 47 pass the Mac gate, and the two sound units run the WebKit audio page in its place.

- **Gates.** `1f`, `2i`, `3e`, `4e`, `5e`, `6e` and `7l` close phases 2 to 8. Each needs every unit of its phase, directly or through another unit, and the first unit of the next phase needs it. `M4B.0` has no gate: `0a` is the baseline that phase 2 opens on, and `8a` needs `0c` and `0d` by name, because nothing else does.
- **Two lines may start early.** `7e` and `7f` (paths and steering) and `7h` (bus effects) need Gate M4A alone. They touch no rendering file and add no `PassSettings` line, so no budget note bounds them. `7l` still needs each of them.
- **Three orderings changed with the audit.** `2g` needs `2a` as well as `1b`, so it cannot start before phase 3 opens. `3a` needs the gate `2i`, which now needs all eight other units of phase 3. `7g` needs the gate `6e`, because its corner occlusion is drawn.
- `2h` and `5d` need the gate before their phase and not its first unit: neither builds on `2a` or `5a`.

### 14.3 Each unit

Each line names the main files and the checks beyond section 14.1. Section 14.4 has every line count, and section 14.5 every new module.

**M4B.0a.** Files: `tests/pass-caps.test.ts`, `tests/pass-fit.test.ts`, `tests/architecture/kept-pass-names.test.ts`, `docs/superpowers/audits/m4b-0-baseline.md`, seven budget drafts, empty `frames-m4b-0.snap` and `shaders-m4b-0.snap`, the status test of M4A.0 extended to `frames-m4b-*.snap`. Checks: the caps test passes for every preset look at every tier. No source line changes.

**M4B.0b.** Files: `packages/3d/src/views/{types,view,texture,pane}.ts`, the deletion of `renderView3D` in `render-graph/graph.ts`, `module/overlay.ts` moved onto `renderPane3D`, `appearance/later/` (the seam, the fit table and `views`), `look/later/`. Checks: equal pixels for the plan pane with `views` at 0. Two temporal views do not share history (a test moves one camera and reads the other's reprojection). 100 opens and closes leave bytes flat. A third game view over a cap of 2 keeps its last picture and is named in the trace.

**M4B.0c.** First commit: the move of section 14.4 that splits `3d/scene`, with every moved file a rename and `api.snap` equal. Then: `packages/3d/src/scene/paint/strokes.ts`, `packages/world-builder/src/light/paint/stream.ts`, `packages/3d/src/shaders/vintage/painted/*.ts`, `materials/material.ts` (+`vertexColour`), `appearance/later` (+`vertexLight`). Checks: `absent means equal bytes`. Equal stream bytes on both engines. Undo and redo of a stroke. `lamps` at the vertex stage equals the fragment sum at a vertex within one part in 255.

**M4B.0d.** Files: `packages/3d/src/vintage/pixel/{filter,presets}.ts`, `packages/3d/src/shaders/vintage/pixel/{snap,warp,upscale}.ts`, the reservation of `pixel` out of `core`. Checks: every filter list of the repository draws equal frames. A frame of the Low Pixel look has 240 lines of whole pixels of equal size. A look with no `gridLines` still draws 360 lines. A slow pan with `sharp` has no pixel that flickers between two frames at rest.

**M4B.1a.** Files: `packages/3d/src/atmospheres/later/schema.ts`, `packages/3d/src/sky/{tables,sky-node,cube}.ts`, `shaders/modern/sky/*.ts`. Checks: every one of the 11 preset files draws equal frames. The tables are built once and again only on change (a counter in the trace).

**M4B.1b.** Files: `packages/3d/src/sky/clock/{sun,blend}.ts`. Checks: `sunDirection3D` is equal on both engines for 10,000 inputs. `blendAtmospheres(a, b, 0)` equals `a`.

**M4B.1c.** Files: `packages/3d/src/fog/{grid,inject,integrate,node}.ts`, `packages/3d/src/shaders/modern/fog/*.ts`, `shaders/shared/hash.ts`. Checks: with the line off, frames are equal. On WebGL2 the height fog draws and reads `fog.height` (a test changes it and the frame changes). The caps test still passes at medium.

**M4B.1d.** Files: `packages/3d/src/scene/volumes/fog.ts`, `packages/3d/src/fog-volumes/{pack,node,analytic}.ts`, `packages/tools/src/check-content/render/volumes.ts`. Checks: a frame per shape with froxels and without. The pack order is stable under a shuffle of the scene. A volume over the cap is named in the trace. The block of 16 volumes is 1,280 B.

**M4B.1e.** Files: `packages/3d/src/clouds/{noise,layer,march,shadow}.ts`. Checks: the noise bytes are equal on both engines. `layer` adds no pass.

**M4B.1f.** Files: `packages/3d/src/weather/{uniforms,sheets}.ts`, emitter presets. Checks: `wetness` follows `rain` when left out. "Less motion" stills the sheets. Station 2 is added and phase 2 is measured again against note 1.

**M4B.2a.** Files: `packages/3d/src/environment/{loaders,filter}.ts`, the architecture test of the importer. Checks: a 2 by 1 `.hdr` and a 2 by 1 `.exr` made in the test decode to known values. A swap filters once. Cancelling a load releases the texture. No file of `world-builder` changes.

**M4B.2b.** Files: `packages/3d/src/reflections/pyramid/*.ts`, `packages/3d/src/reflections/screen/*.ts`, `appearance/later` (+`reflections`), the kept-names test relaxed for this string. Checks: `planar` and `screen` never both build. A miss reads a probe, then the environment.

**M4B.2c.** Files: `packages/world-builder/src/light/probes/{trace,filter,record}.ts`, `packages/3d/src/reflections/probes/*.ts`, `scene/placed/probe.ts`. Checks: `absent means equal bytes`. Equal probe bytes on both engines.

**M4B.2d.** Files: `packages/3d/src/shaders/surface/specular/{widen,occlusion}.ts`. Checks: a frame of a rough normal map far away has lower variance over 8 frames.

**M4B.2e.** Files: `packages/3d/src/global-light/probes/*.ts`, `packages/3d/src/global-light/screen/*.ts`. Checks: `baked` is byte-equal to today. A lit room next to a dark one leaks less than a set share with `probes`.

**M4B.2f.** Files: `packages/3d/src/modern/baked-light/filter.ts`, `packages/world-builder/src/light/tint/tint.ts`, one call in `light/trace.ts`, the block `bake` of the plan file, the new example `packages/examples-3d/tinted-glass`. Checks: `absent means equal bytes` over every existing example. `digests.snap` and `stamps.snap` gain the entries of the new example and change none. In the new example a white floor behind red glass is lit red.

**M4B.2g.** Files: `packages/3d/src/modern/baked-light/sky.ts`, `packages/3d/src/shaders/vintage/light` (one call). Checks: a blend of two atmospheres changes the ambient of a baked room. No bake byte moves. **It moves existing frames:** its first commit lists every recorded frame of a baked scene whose ambient changes, and each is recorded as provisional with the hash it replaces.

**M4B.2h.** Files: `docs/superpowers/audits/m4b-2-unwrap.md` and one script under `scripts/`. Checks: the six measures of section 7.5 for `unwrapUVs` and for today's layout. No package joins.

**M4B.2i.** Files: `packages/world-builder/src/light-bake/seam/{baker,files}.ts`, `environment/build.ts` (the call), `commands/` (`--keep`). Checks: every example bakes to equal bytes through the seam, and every `lightHash3D` of `stamps.snap` is equal. `lightHash` has no change in the diff. An architecture test refuses the seam in `3d`, `core` and `worlds`. Station 3 is added and phase 3 is measured again against note 2.

**M4B.3a.** Files: `packages/world-builder/src/asset-shape/levels.ts` (extended: it returns the chain of levels that the import settings ask for, by the simplifier that M4A.0p put there), `asset-settings` (+`levels`), `packages/3d/src/detail-levels/{pick,blend}.ts`. Checks: `absent means equal bytes`. Equal level bytes on both engines. No pop in a slow approach (a pixel-difference bound between frames). No second simplifier exists in the package.

**M4B.3b.** Files: `packages/3d/src/visibility/cull/*.ts`, `packages/3d/src/visibility/indirect/*.ts`. Checks: the set of drawn things is a superset of the truly visible set over a walkthrough. WebGL2 draws the same frame by the CPU path.

**M4B.3c.** Files: the report `docs/superpowers/audits/m4b-3-meshlets.md` alone. Checks: the report compares clusters against `3b` on the ultra scene. The trial code stays on its branch, and no `meshlets` line joins `PassSettings` (decisions `D2` and `D14`).

**M4B.3d.** Files: `packages/3d/src/foliage/grass/*.ts`, `packages/3d/src/foliage/{scatter,instances}.ts`, `packages/3d/src/shaders/surface/wind/wind.ts`, `scene/placed/foliage.ts`. Checks: equal places on both engines. The caps hold at each tier.

**M4B.3e.** Files: `packages/world-builder/src/coplanar/{find,resolve}.ts`, one call in `surfaces`, `bake.coplanarCull`, the new example `packages/examples-3d/coplanar`. Checks: `absent means equal bytes` over every existing example. `digests.snap` gains the entries of the new example and changes none. The new example does not flicker where the same plan without the switch does. Station 4 is added and phase 4 is measured again against note 3.

**M4B.4a.** Files: `materials/material.ts`, `packages/3d/src/material-draw/passes/{chain,draw}.ts`, `packages/tools/src/check-content/render/passes.ts`, `appearance/later` (+`materialPasses`). Checks: a cycle and a chain of 4 are refused with the file names. `NodeTrace.draws` rises by one per link. `warmPipelines` is handed one entry per pass.

**M4B.4b.** Files: five JSON presets and their frames. Checks: each recipe on a figure behind a wall and in front of it.

**M4B.4c.** Files: `packages/3d/src/shaders/surface/detail/{parallax,detail,triplanar,tiling}.ts`. Checks: with every field left out, frames are equal.

**M4B.4d.** Files: `packages/3d/src/shaders/surface/layers/*.ts`, `packages/3d/src/modern/materials/lobes.ts`. Checks: Vintage and `plain` trace each lobe as omitted.

**M4B.4e.** Files: `packages/3d/src/decals/{pool,rows,draw}.ts`. Checks: the pool allocates once. Decal `n + size` overwrites decal `n`. No uniform block of a decal program passes 16,384 B on WebGL2. Station 5 is added and phase 5 is measured again against note 4.

**M4B.5a.** Files: `packages/3d/src/modern/lights/{cone,cookie,pictures}.ts`, the schema of `light3D`. Checks: the cone alone first, as its own frame record. Contract C1 to C11 of M4A.0 passes with no edit of its test, and the two reserved floats of a lamp row are still 0. **It moves existing frames:** every recorded Modern frame with a `spot` lamp, listed in its first commit and recorded as provisional.

**M4B.5b.** Files: `packages/3d/src/modern/lights/area/*.ts`, `packages/world-builder/src/light/portals/portals.ts`, `scene/placed/portal.ts`. Checks: `absent means equal bytes` for every scene without a portal.

**M4B.5c.** Files: `packages/3d/src/shadows/static/*.ts`, `shadows/soft/*.ts`, `shadows/capsule/*.ts`. Checks: a still scene draws 0 static casters after the first frame (trace). A door that opens redraws once.

**M4B.5d.** Files: `packages/3d/src/reflections/planar/*.ts`, `scene/placed/mirror.ts`. Checks: a point and its image are symmetric about the plane within a pixel. Nothing behind the mirror shows in it.

**M4B.5e.** Files: `packages/3d/src/shafts/{node,march}.ts`. Checks: skipped with the reason `froxel` when froxel fog is on. Station 6 is added and phase 6 is measured again against note 5.

**M4B.6a.** Files: `packages/3d/src/atmosphere-views/{resolve,volumes}.ts`, `packages/3d/src/camera-physical/{exposure,schema}.ts`, the rig schema, `scene/volumes/atmosphere.ts`. Checks: `resolveAtmosphere` is pure and order-stable. A monitor and its room differ in fog.

**M4B.6b.** Files: `packages/3d/src/lens/focus/*.ts`. Checks: the trace note of M4A.1 is gone. `photo` does not run in play.

**M4B.6c.** Files: `packages/3d/src/lens/motion/*.ts`, `appearance/later` (+`motionBlur`). Checks: "less motion" lowers it and the trace says so.

**M4B.6d.** Files: `packages/3d/src/lens/filters/{aberration,flare,deband,edges}.ts`. Checks: at strength 0 the frame is byte-equal. `safe` returns 0 under "less motion".

**M4B.6e.** Files: `packages/3d/src/lens/upscale/{temporal,spatial}.ts` behind `upscale`, and the report `docs/superpowers/audits/m4b-6-upscale.md`. Checks: `TAAUNode` and `FSR1Node` compared at each tier on the Mac of the Mac gate. No package joins. Station 7 is added and phase 7 is measured again against note 6. Times from a real phone are *owed at the stop*.

**M4B.7a.** Files: `packages/core/src/emitters/schema.ts` (+`gpu`), `packages/3d/src/particles/{draw,instances}.ts`, `packages/3d/src/particles/compute/{spawn,move}.ts`, `module/module.ts` (the loop leaves). Checks: `particlesAt3D` byte-equal on 1,000 times and both engines. The instanced CPU draw has equal pixels to the boxes.

**M4B.7b.** Files: `packages/3d/src/particles/compute/{collide,trail,child,pull}.ts`. Checks: a particle does not pass a floor it meets on screen.

**M4B.7c.** Files: `packages/physics/src/joints/{schema,joints,ragdoll,bones}.ts`, `packages/physics/src/world/` (the saved registry), `packages/3d/src/animation/solvers/physical-bone.ts`, `packages/worlds/src/play/` (the one caller), `packages/tools/src/check-game/animation.ts` (the note goes). Checks: the 600-tick proof of section 12.2, with the registry after a load. A schema test refuses `limits` on a `ball`.

**M4B.7d.** Files: `packages/worlds/src/loose/{world,bodies}.ts`, `packages/worlds/src/facts/detach.ts`. Checks: the state hash is equal with the presentation world on and off. `unavailable` and `lostContact` fire once each.

**M4B.7e.** Files: `packages/worlds/src/navigation/{polygons,search,funnel,links}.ts`, `packages/worlds/src/agents/walker.ts`, `tests/navigation-agreement.test.ts`, `packages/tools/src/check-content/render/links.ts`. Checks: the three-engine route over four link types. `refuse: ['ladder']` finds the long way round. `packages/worlds/package.json` and the three boundary tests have no change in the diff. Every baked mesh of the repository parses.

**M4B.7f.** Files: `packages/worlds/src/agents/steer/{planes,solve,steer}.ts`. Checks: the 32-walker proof of section 12.5.

**M4B.7g.** Files: `packages/worlds/src/occlusion/{index,walk,boxes}.ts`, `packages/world-builder/src/light/corners/stream.ts`, `bake.cornerOcclusion`, the new example `packages/examples-3d/corners`. Checks: `visible` agrees with a brute-force ray test on 10,000 pairs of a fixture. Equal answers on both engines. `absent means equal bytes` over every existing example, and every existing frame is equal. After a load the boxes match the saved facts.

**M4B.7h.** Files: `packages/core/src/audio-content/layout.ts` (+`effects`), `packages/core/src/audio/effects/*.ts`. Checks: a layout without effects makes the same node graph as today. The WebKit audio page runs.

**M4B.7i.** Files: `packages/core/src/sound-port/occlusion.ts`, `preview-ports/types.ts`, `audio-preview/listen.ts`, `packages/worlds/src/occlusion/sound.ts`. Checks: `sound.heard` through one wall has a `wall` entry of 0.5 and `loudness` equal to the product. With no port there is no entry.

**M4B.7j.** Files: `packages/world-builder/src/fracture/{cells,clip,record}.ts`, `packages/worlds/src/facts/break.ts`, `scene/placed/fracture.ts`. Checks: `absent means equal bytes`. The volumes of the shards sum to the volume of the piece within one part in 10,000. Equal bytes on both engines. A load after a break shows no shards and a closed box of the index.

**M4B.7k.** Files: `packages/3d/src/light-volumes/{beam,cone,halo,node}.ts`, `scene/volumes/light.ts`. Checks: a cone through a doorway goes dark when its door closes.

**M4B.7l.** Files: two presets and the report `docs/superpowers/audits/m4b-7-tracing.md`. Checks: station 8 is added and phase 8 is measured again against note 7.

**M4B.8a.** Files: only what the fixture shows is missing. Checks: each added export has a public test and a line in `api.snap`.

**M4B.8b.** Files: `tests/fixtures/external-bridge/*`, `tests/consumers/bridge.test.ts`. Checks: claims B1 to B16. Each fixture file stays under 300 lines.

**M4B.8c.** Files: `scripts/bridge-pack.ts`, `scripts/bridge-checklist.ts`, `docs/superpowers/audits/m4b-8-bridge.md` as an empty template, the roadmap row. Checks: the checklist script passes 16 of 16 against the fixture of `8b` on both engines, and the template passes the `private-names` check. Then stop.

### 14.4 Line budgets, module by module

*Measured* on the base commit with `bun scripts/check-line-budgets.ts` on 2026-12-27, in an export of `148a04d9`. The script leaves out doc comments, fails over 700 and warns over 500. "Start" is the count that M4B starts from. Where M4A touches a module, it is the "never above" of M4A.0 section 10.5, or the count that section 10.3 of M4A.1 names, and the base count is beside it. Where a unit of M4A must remove lines, the start is the base less those lines. "Most" is the most lines that a unit may add, by the script's own count. A minus is the least it must remove. "Never above" is the ceiling of the module through all of M4B. Each unit runs the script before its first push, and its plan audit says the count that it starts from.

**Modules that exist.**

| Module | Start | Unit and its most | Never above |
| --- | ---: | --- | ---: |
| `3d/appearance` | 490 (384 at the base) | 0b +8, the two seams to `appearance/later`. Nothing after. | 498 |
| `3d/look` | 400 (180) | 0b +4, the seam to `look/later`. | 404 |
| `3d/scene` | 677 | 0c −275 in its first commit, then +3. | 405 |
| `3d/materials` | 280 (275) | 0c +3. 4a +14. 4c +16. 4d +30. 5a +6. 5b +8. | 357 |
| `3d/atmospheres` | 503 | 1a +4, the seam to `atmospheres/later`. 2a +2. | 509 |
| `3d/camera-content` | 564 | 6a +3. | 567 |
| `3d/animation/solvers` | about 320, *from M4A* | 7c +110. | 430 |
| `3d/material-draw` | 455 (430) | 4a +10. | 465 |
| `3d/render-graph/geometry` | 352 | 3a +12. 3b +10. | 374 |
| `3d/scene-loading` | 80 | 3d +8. | 88 |
| `3d/render-graph` | 396 (674) | 0b −18, the internal `renderView3D`. | 396 |
| `3d/render-graph/modern/lighting` | 345, *from M4A* | 5c +15. | 360 |
| `3d/render-graph/modern` | 417 (667) | +4 for each node it lists: 1a, 1c, 1d, 1e, 2e, 3b, 4e, 5e, 6b, 6c, 6d, 6e, 7a and 7k. 2b +8, for two. | 481 |
| `3d/filters` | about 110, *from M4A* (44) | 0d +6. 6d +6. | 122 |
| `3d/stage/frame` | *From M4A* | 6a +4. | Its M4A count +4 |
| `3d/module` | 665 | 0b −40. 2a +4. 7a −12. In whatever order `0b` and `2a` merge, it never passes 669. | 669 |
| `3d/vintage/settings` | 295 | 0b +4, the call of the fit table. | 299 |
| `3d/vintage/look` | 430 (373) | 0c +10. 0d +8. 2g +2. 4e +4. 7a +2. 7k +4. | 460 |
| `3d/modern/tiers` | 157 | 0b +4, the call of the fit table. | 161 |
| `3d/modern/sky` | 124 | 1a +8. 1e +4. 2a +10. | 146 |
| `3d/modern/materials` | 153 (249, less the 96 that M4A.0d and f2 remove) | 4d +120. | 273 |
| `3d/modern/lights` | 172 (163) | 5a +140. | 312 |
| `3d/modern/baked-light` | 135 (109) | 2c +10. 2f +45. 2g +60. | 250 |
| `3d/modern/look` | 443 | +4 for each node it lists: 2c, 2e, 2g, 5a, 5b and 5d. 2f +2. 5c +6. | 475 |
| `3d/shaders/shared` | about 390 (449), at most 500 by M4A.0 | 1c +30, `hash.ts`. | 500 |
| `3d/shaders/surface` | 430, *from M4A* | None. `wind.ts` and every later function start modules of their own. | 430 |
| `3d/shaders/vintage/light` | 415 (398) | 0c +2. 2g +2. | 419 |
| `3d/shaders/vintage/scene` | 288 (503, less the 215 that M4A.0e, f1 and g remove) | 0c +4. 0d +6. 4c +8. 4d +6. | 312 |
| `3d/shaders/vintage/figures` | 285 (264) | 0c +4. 0d +4. | 293 |
| `3d/shaders/modern/frame` | 252 (242) | 1c +4. | 256 |
| `3d/shaders/modern/lighting` | 368 (355) | 2d +6. 4d +10. 5a +12. 5b +12. | 408 |
| `3d/shaders/modern/shadow` | 135 (127) | 5c +30. | 165 |
| `3d/shaders/modern/forward` | 335 (293) | 1c +4. 2d +4. 4c +8. 4d +6. | 357 |
| `core/emitters` | 176 | 7a +22. | 198 |
| `core/audio-content` | 315 | 7h +30. | 345 |
| `core/audio` | 378 | 7h +12. 7i +8. | 398 |
| `core/audio-preview` | 308 | 7i +12. | 320 |
| `core/preview-ports` | 99 | 7i +1. | 100 |
| `core/view` | 432 (424) | 0d −6, the reservation of `pixel`. | 432 |
| `physics/world` | 448 | 7c +14, the saved registry. | 462 |
| `tools/check-content` | 668 (657) | 1d +2, the seam to `check-content/render`. Nothing after. | 670 |
| `tools/check-game` | 665 | 7c −3. | 665 |
| `tools/extensions` | about 430 after the split of M4A.1d (700) | 8a +40 at most. | 470 |
| `world-builder/surfaces` | 548 | 3e +4. | 552 |
| `world-builder/light` | 503 | 2f +6. 5b +4. | 513 |
| `world-builder/light-bake` | 460 | 0c +8. 2c +8. 2f +3. 2i +6. 7g +8. | 493 |
| `world-builder/asset-shape` | 443 (543, less the 100 that M4A.0p removes) | 3a +45. | 488 |
| `world-builder/asset-settings` | 192 | 3a +3. | 195 |
| `world-builder/environment` | 254 | 2i +4. 7j +10. | 268 |
| `world-builder/commands` | 298 | 2i +10. | 308 |
| `worlds/agents` | 336 | 7e +60. 7f +20. | 416 |
| `worlds/play` | 576 | 7c +12. 7d +10. 7g +8. 7i +6. 7j +8. | 620 |

**Modules that M4B may not grow.** No unit adds a line to these, and a unit that finds it must stops and splits first: `3d/draw` (690 after M4A.0), `3d/stage` (688), `3d/stage/pipelines` (692), `core/render/programs` (688), `core/remote` (692), `world-builder/plan-compile` (671), `world-builder/navigation` (68, which keeps `navcat` to itself) and `3d/layer-leaks` (617 at the base and about 650 after M4A.1h). `layer-leaks` is the leak report of garments. Nothing of M4B belongs in it (section 4.2, rule 6).

**The split of `3d/scene`, the first commit of `M4B.0c`.** `scene` holds 677 lines and would gain `paintedLight`, eight components and three bake switches. The commit moves files and changes no function body:

- `scene/sectors.ts` and `scene/loops.ts` move to the new module `scene/sectors`. `sectors.ts` imports `loops.ts` alone (*measured*).
- `scene/sprite.ts` moves to the new module `scene/components`, with a new `registry.ts` that holds the one record of built-in components. Today `sceneKind3D` and `prefabKind` each write that record out (*measured*, `packages/3d/src/scene/schema.ts:95-102` and `:120-127`), and after the commit both spread it.
- Every later component adds one line to `registry.ts` and none to `scene`.

**New modules.** No new module passes 400 lines.

| Package | New module, with the units that fill it and its ceiling |
| --- | --- |
| `3d`, content | `appearance/later` 320 (0b +70, then +9 for each of the 25 other lines). `look/later` 200 (0b +30, then +6 for each line). `atmospheres/later` 70 (1a, 2a). `scene/paint` 90 (0c). `scene/volumes` 115 (1d, 6a, 7k). `scene/placed` 110 (2c, 3d, 5b, 5d, 7j). `scene/sectors` 285 (0c +265 moved, 2f +9, 3d +3, 3e +1, 7g +1). `scene/components` 60 (0c +45, then +2 for each of seven components). `sky/clock` 150 (1b). `atmosphere-views` 240 (6a). `camera-physical` 120 (6a). |
| `3d`, shaders | `shaders/surface/specular` 230 (2d). `shaders/surface/detail` 320 (4c). `shaders/surface/layers` 200 (4d). `shaders/surface/wind` 150 (3d). `shaders/vintage/painted` 140 (0c). `shaders/vintage/pixel` 90 (0d). `shaders/modern/fog` 200 (1c, 1d). `shaders/modern/sky` 150 (1a). |
| `3d`, drawing | `material-draw/passes` 180 (4a). `detail-levels` 200 (3a). `shadows/static` 220, `shadows/soft` 160 and `shadows/capsule` 140 (5c). `sky` 220 (1a). `clouds` 300 (1e). `fog` 300 (1c). `fog-volumes` 220 (1d). `weather` 250 (1f). `environment` 160 (2a). `reflections/pyramid` 150 and `reflections/screen` 300 (2b). `global-light/screen` 300 (2e). `visibility/cull` 300 and `visibility/indirect` 200 (3b). `foliage` 200 and `foliage/grass` 300 (3d). `decals` 240 (4e). `shafts` 150 (5e). `lens/focus` 180 (6b). `lens/motion` 150 (6c). `lens/filters` 200 (6d). `lens/upscale` 160 (6e). `particles/compute` 380 (7a +180, 7b +170). `particles` 300 (7a). `light-volumes` 240 (7k). `views` 280 (0b +260, 6a +10). |
| `3d`, looks | `vintage/pixel` 150 (0d). `modern/lights/area` 200 (5b). `reflections/probes` 250 (2c). `reflections/planar` 200 (5d). `global-light/probes` 300 (2e). |
| `world-builder` | `coplanar` 240 (3e). `light/tint` 70 (2f). `light/portals` 90 (5b). `light/paint` 90 (0c). `light/probes` 180 (2c). `light/corners` 90 (7g). `light-bake/seam` 150 (2i). `fracture` 320 (7j). |
| `physics` | `joints` 320 (7c). |
| `worlds` | `navigation` 330 (7e). `agents/steer` 260 (7f). `occlusion` 340 (7g +300, 7i +40). `loose` 250 (7d +220, 7j +30). `facts` 140 (7d +70, 7j +70). |
| `core` | `sound-port` 40 (7i). `audio/effects` 220 (7h). |
| `tools` | `check-content/render` 200 (1d +60, 4a +60, 7e +20, 7k +20). |

Where the pass lines live, in one place: `appearance/later` holds the type, the schema, the four preset values, the ceiling and the fit rows of every line of section 4.1, and `vertexLight`. `appearance/types.ts` and `passes.ts` each gain one seam in `M4B.0b` and nothing after. `look/later` holds the rows of `passNotes3D` for those lines in the same way.

### 14.5 `modules.json`: where every new module stands

Each package lists its modules in order in `modules.json`, and the order is a rule (*measured*, `tests/module-graph.test.ts:65-87`). Lines 65 to 67 need every listed module to own a file and every folder of source to be listed. Lines 86 and 87 refuse an import of a module that stands at the same place or later. `scripts/check-line-budgets.ts` gives a file to the longest listed folder that holds it, so a subfolder that is not listed counts toward its parent.

M4B adds 69 modules. Revision 1 placed none of them. "Stands" is the exact place of the line when its unit adds it. "Imports" and "Imported by" name modules of the same package. Every module may also import `core` and the packages that its own package already depends on, and no row adds a dependency between packages. The rows were checked against the orders below by script: every import points backward, every importer stands later, and every place holds.

In the orders, `+` marks a module that M4B adds and `~` a module of M4A that a row of this section leans on. Other modules that M4A adds keep the places M4A gives them and are not shown; no row here imports one. A name with no mark is a module of the base commit, and none of those moves.

**`packages/3d`**, 52 new modules. The nodes of `modern` are listed in two places (*measured*): `render-graph/modern/nodes.ts` builds the screen chain from targets and shaders, and `modern/look/nodes.ts`, which stands after `module`, adds what reads the lights, the sky and the baked light. So a new node module stands in one of two zones. A node that reads targets and shaders alone stands directly before `render-graph/modern`. A node that reads the state of the Modern look stands directly before `modern/look`. Within a zone a module is added after the ones that earlier units put there. Four places lean on a module of M4A: `shaders/surface` stands before `shaders/vintage/scene` and `shaders/modern/forward`, which read it (M4A.0e). `render-graph/passes`, `render-graph/execution` (where M4A.0s moves `graph.ts`), and `render-graph/modern/lighting` stand before `render-graph/modern`, whose `nodes.ts` imports a file of each (*measured*, `render-graph/modern/nodes.ts:11-12`). Keeping `types.ts` in `render-graph` and moving `graph.ts` into `render-graph/execution` gives the acyclic order `render-graph` -> `render-graph/passes` -> `render-graph/execution` -> `render-graph/modern/lighting` -> `render-graph/modern`. No row of this section imports `render-graph/passes` or `render-graph/execution`. `stage/frame` stands before `stage`, and `animation/solvers` after `animation` (M4A.1). If Gate M4A left one of them elsewhere, the rows that name it follow it.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `appearance/later` | `0b` | Directly before `appearance` | None | `appearance`, `look/later` |
| `look/later` | `0b` | Directly before `look` | `appearance/later` | `look` |
| `atmospheres/later` | `1a` | Directly before `atmospheres` | None | `atmospheres` |
| `sky/clock` | `1b` | Directly after `atmospheres` | `atmospheres` | `sky`, `weather`, `modern/baked-light` |
| `scene/paint` | `0c` | Directly after `prefabs` | None | `scene` |
| `scene/volumes` | `1d` | Directly after `scene/paint` | None | `scene/components`, `atmosphere-views`, `fog-volumes`, `light-volumes` |
| `scene/placed` | `2c` | Directly after `scene/volumes` | None | `scene/sectors`, `scene/components`, `foliage`, `reflections/probes`, `reflections/planar` |
| `scene/sectors` | `0c` | Directly before `scene/components` | `scene/placed` | `scene/components`, `scene` |
| `scene/components` | `0c` | Directly before `scene` | `materials`, `scene/volumes`, `scene/placed`, `scene/sectors` | `scene` |
| `atmosphere-views` | `6a` | Directly after `scene` | `atmospheres`, `scene/volumes` | `stage/frame`, `views` |
| `camera-physical` | `6a` | Directly before `camera-content` | None | `camera-content`, `lens/focus`, `lens/motion` |
| `shaders/surface/specular` | `2d` | Directly after `shaders/surface` | `shaders/shared`, `shaders/surface` | `shaders/modern/lighting`, `shaders/modern/forward` |
| `shaders/surface/detail` | `4c` | Directly after `shaders/surface/specular` | `shaders/shared`, `shaders/surface` | `shaders/vintage/scene`, `shaders/modern/forward` |
| `shaders/surface/layers` | `4d` | Directly after `shaders/surface/detail` | `shaders/shared`, `shaders/surface`, `shaders/surface/detail` | `shaders/vintage/scene`, `shaders/modern/lighting`, `shaders/modern/forward` |
| `shaders/surface/wind` | `3d` | Directly before `shaders/plain` | `shaders/shared` | `shaders/vintage/figures`, `foliage`, `foliage/grass` |
| `shaders/vintage/painted` | `0c` | Directly after `shaders/vintage/light` | `shaders/shared`, `shaders/vintage/light` | `shaders/vintage/scene`, `shaders/vintage/figures` |
| `shaders/vintage/pixel` | `0d` | Directly before `shaders/vintage/scene` | `shaders/shared` | `shaders/vintage/scene`, `shaders/vintage/figures`, `vintage/pixel` |
| `shaders/modern/sky` | `1a` | Directly before `shaders/modern/frame` | `shaders/shared` | `sky`, `clouds` |
| `shaders/modern/fog` | `1c` | Directly before `shaders/modern/sky` | `shaders/shared` | `shaders/modern/frame`, `shaders/modern/forward`, `fog`, `fog-volumes` |
| `material-draw/passes` | `4a` | Directly before `material-draw` | `materials`, `appearance` | `material-draw` |
| `detail-levels` | `3a` | Directly after `material-draw` | `models`, `appearance`, `built-scene` | `render-graph/geometry` |
| `shadows/static` | `5c` | Directly before `render-graph/modern/lighting` | `shaders/modern/shadow`, `render-graph` | `render-graph/modern/lighting` |
| `shadows/soft` | `5c` | Directly before `render-graph/modern/lighting` | `shaders/modern/shadow`, `render-graph` | `render-graph/modern/lighting` |
| `shadows/capsule` | `5c` | Directly before `render-graph/modern/lighting` | `shaders/modern/shadow`, `figure-draw`, `render-graph` | `render-graph/modern/lighting` |
| `sky` | `1a` | Directly before `render-graph/modern` | `atmospheres`, `shaders/modern/sky`, `render-graph` | `clouds`, `render-graph/modern`, `modern/sky` |
| `fog` | `1c` | Directly before `render-graph/modern` | `shaders/shared`, `shaders/modern/fog`, `render-graph`, `render-graph/modern/lighting` | `fog-volumes`, `render-graph/modern` |
| `fog-volumes` | `1d` | Directly before `render-graph/modern` | `scene/volumes`, `shaders/modern/fog`, `fog` | `render-graph/modern` |
| `clouds` | `1e` | Directly before `render-graph/modern` | `shaders/modern/sky`, `render-graph`, `sky` | `render-graph/modern`, `modern/sky` |
| `weather` | `1f` | Directly before `render-graph/modern` | `atmospheres`, `sky/clock`, `effects` | `module` |
| `environment` | `2a` | Directly before `render-graph/modern` | None | `module`, `modern/sky` |
| `reflections/pyramid` | `2b` | Directly before `render-graph/modern` | `render-graph` | `reflections/screen`, `visibility/cull`, `render-graph/modern` |
| `reflections/screen` | `2b` | Directly before `render-graph/modern` | `render-graph`, `reflections/pyramid` | `render-graph/modern` |
| `global-light/screen` | `2e` | Directly before `render-graph/modern` | `render-graph` | `render-graph/modern` |
| `visibility/cull` | `3b` | Directly before `render-graph/modern` | `render-graph/geometry`, `render-graph`, `reflections/pyramid` | `visibility/indirect`, `render-graph/modern` |
| `visibility/indirect` | `3b` | Directly before `render-graph/modern` | `render-graph/geometry`, `visibility/cull` | `render-graph/modern` |
| `foliage` | `3d` | Directly before `render-graph/modern` | `scene/placed`, `shaders/surface/wind`, `render-graph/geometry` | `foliage/grass`, `scene-loading` |
| `foliage/grass` | `3d` | Directly before `render-graph/modern` | `shaders/surface/wind`, `foliage` | `scene-loading` |
| `decals` | `4e` | Directly before `render-graph/modern` | `materials`, `draw`, `render-graph` | `render-graph/modern`, `vintage/look` |
| `shafts` | `5e` | Directly before `render-graph/modern` | `shaders/modern/shadow`, `render-graph` | `render-graph/modern` |
| `lens/focus` | `6b` | Directly before `render-graph/modern` | `camera-physical`, `render-graph` | `render-graph/modern` |
| `lens/motion` | `6c` | Directly before `render-graph/modern` | `camera-physical`, `render-graph` | `render-graph/modern` |
| `lens/filters` | `6d` | Directly before `render-graph/modern` | `render-graph` | `render-graph/modern` |
| `lens/upscale` | `6e` | Directly before `render-graph/modern` | `render-graph` | `render-graph/modern` |
| `particles/compute` | `7a` | Directly before `render-graph/modern` | `shaders/shared`, `render-graph` | `particles`, `render-graph/modern` |
| `particles` | `7a` | Directly before `render-graph/modern` | `draw`, `particles/compute` | `module`, `vintage/look` |
| `light-volumes` | `7k` | Directly before `render-graph/modern` | `scene/volumes`, `render-graph` | `render-graph/modern`, `vintage/look` |
| `views` | `0b` | Directly after `stage` | `atmosphere-views`, `render-graph`, `look-definition`, `filters`, `stage/frame`, `stage` | `module`, `reflections/planar` |
| `vintage/pixel` | `0d` | Directly before `vintage/look` | `appearance`, `shaders/vintage/pixel` | `vintage/look` |
| `modern/lights/area` | `5b` | Directly after `modern/lights` | `shaders/modern/lighting`, `modern/lights` | `modern/look` |
| `reflections/probes` | `2c` | Directly before `modern/look` | `scene/placed`, `modern/baked-light` | `modern/look` |
| `global-light/probes` | `2e` | Directly before `modern/look` | `shaders/modern/lighting`, `modern/baked-light` | `modern/look` |
| `reflections/planar` | `5d` | Directly before `modern/look` | `scene/placed`, `views` | `modern/look` |

The order of `packages/3d/modules.json` after M4B:

```text
geometry glb models blueprints materials +atmospheres/later atmospheres +sky/clock look-presets +appearance/later
appearance prefabs +scene/paint +scene/volumes +scene/placed +scene/sectors +scene/components scene +atmosphere-views
rig pose figure-content animation ~animation/solvers +camera-physical camera-content cameras camera-modes camera-rig
effects layer-leaks bake bake-write built-scene light +look/later look shaders/shared ~shaders/surface
+shaders/surface/specular +shaders/surface/detail +shaders/surface/layers +shaders/surface/wind shaders/plain
shaders/vintage/light +shaders/vintage/painted +shaders/vintage/pixel shaders/vintage/scene shaders/vintage/figures
shaders/vintage/screen +shaders/modern/fog +shaders/modern/sky shaders/modern/frame shaders/modern/meter
shaders/modern/compute shaders/modern/shadow shaders/modern/lighting shaders/modern/water shaders/modern/forward
shaders/modern/figures shaders/modern/screen shaders/modern/occlusion shaders/material surfaces sprites motion draw
cameras/drawing figure-draw figure-draw/render +material-draw/passes material-draw +detail-levels
render-graph/geometry render-graph/order render-graph ~render-graph/passes ~render-graph/execution +shadows/static +shadows/soft
+shadows/capsule ~render-graph/modern/lighting +sky +fog +fog-volumes +clouds +weather +environment
+reflections/pyramid +reflections/screen +global-light/screen +visibility/cull +visibility/indirect +foliage
+foliage/grass +decals +shafts +lens/focus +lens/motion +lens/filters +lens/upscale +particles/compute +particles
+light-volumes render-graph/modern look-definition filters stage/pipelines stage/cards primitives picking editor
~stage/frame stage +views scene-loading module vintage/settings vintage/materials vintage/light vintage/scene
vintage/figures vintage/screen +vintage/pixel vintage/look modern/frame modern/tiers modern/water-low modern/sky
modern/pbr modern/occlusion modern/post modern/materials modern/lights +modern/lights/area modern/figures
modern/surface modern/baked-light +reflections/probes +global-light/probes +reflections/planar modern/look
```

**`packages/world-builder`**, 8 new modules. None imports `three`, `navcat` or `@automataframework/worlds`, and the allow list of `packages/world-builder/tests/architecture.test.ts` does not change.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `coplanar` | `3e` | Directly after `plan-compile` | `plan`, `plan-compile` | `surfaces` |
| `light/tint` | `2f` | Directly before `light` | None | `light` |
| `light/portals` | `5b` | Directly before `light` | None | `light` |
| `light/paint` | `0c` | Directly after `light` | `light` | `light-bake` |
| `light/probes` | `2c` | Directly before `light-bake` | `light` | `light-bake` |
| `light/corners` | `7g` | Directly before `light-bake` | `light` | `light-bake` |
| `light-bake/seam` | `2i` | Directly after `light-bake` | `light-bake` | `environment`, `commands` |
| `fracture` | `7j` | Directly before `environment` | `asset-shape` | `environment` |

The order of `packages/world-builder/modules.json` after M4B:

```text
codecs pictures picture-classes sounds plan plan-compile +coplanar picture-materials surfaces navigation +light/tint
+light/portals light +light/paint +light/probes +light/corners light-bake +light-bake/seam kits anatomy asset-shape
asset-collision asset-settings asset-intake asset-place +fracture environment inspection commands
```

**`packages/physics`**, 1 new module.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `joints` | `7c` | Directly after `bodies` | `shared`, `world`, `bodies` | The entry of the package |

The order of `packages/physics/modules.json` after M4B:

```text
shared world bodies +joints movement world-2d bodies-2d movement-2d
```

**`packages/worlds`**, 5 new modules. `navigation` imports `core` and `3d` alone. `loose` imports the physics, as `play` does today.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `navigation` | `7e` | First, before `agents` | None | `agents` |
| `agents/steer` | `7f` | Directly before `agents` | None | `agents` |
| `occlusion` | `7g` | Directly after `agents` | None | `play` |
| `loose` | `7d` | Directly after `environment` | None | `play` |
| `facts` | `7d` | Directly before `play` | None | `play` |

The order of `packages/worlds/modules.json` after M4B:

```text
+navigation +agents/steer agents +occlusion environment +loose +facts play
```

**`packages/core`**, 2 new modules.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `sound-port` | `7i` | Directly before `audio-preview` | `engine` | `audio-preview`, `audio` |
| `audio/effects` | `7h` | Directly before `audio` | `audio-content` | `audio` |

The order of `packages/core/modules.json` after M4B:

```text
lib platform numbers world snapshot fields colour kinds scene-fields emitters edits assets asset-settings words
content-set references content pipelines transactions sync project schedule view engine/stores engine events shared
tweens scenes input-frame simulation subjects preview-ports clips audio-content requests game-actions runtime input
input-devices feel audio-sources audio-tracks +sound-port audio-preview +audio/effects audio saves rule-content
gameplay rules interactions replay rollback development-input develop picking editor previews remote render/contract
render/failures render/pictures render/shaders render/state render/programs render/owner render/filters render/quads
```

**`packages/tools`**, 1 new module.

| Module | Unit | Stands | Imports | Imported by |
| --- | --- | --- | --- | --- |
| `check-content/render` | `1d` | Directly before `check-content` | `lib` | `check-content` |

The order of `packages/tools/modules.json` after M4B:

```text
lib extensions check-models check-look check-words +check-content/render check-content check-game export edit sync
assets project play-commands dev targets commands
```


### 14.6 Rollback order

A unit is reverted only after every unit that needs it, in the reverse order of their merge. The column "Revert only after" of section 14.2 has each direct edge, and a unit is also reverted before everything that needs it through another unit. The chains that cross phases, each unwound from its end:

| Chain | Order of reverts |
| --- | --- |
| The gates | `8a`, then `7l`. `7a` and `7g`, then `6e`. `6a`, then `5e`. `5a` and `5d`, then `4e`. `4a`, then `3e`. `3a`, then `2i`. `2a` and `2h`, then `1f`. |
| Second views | `5d` and `6a`, then `0b` |
| The baseline | `0b`, `0c`, `0d` and `1a`, then `0a` |
| Sky and time | `1f` and `2g`, then `1b`. `1b`, `1c` and `1e`, then `1a`. |
| The depth pyramid | `2c`, `2d`, `2e`, `3b` and `5d`, then `2b` |
| The baker | `3a`, then `2i`. `2i`, then `2c`, `2d`, `2e`, `2f`, `2g` and `2h`. |
| Geometry | `3c`, then `3b`. `3b`, `3d` and `3e`, then `3a`. |
| Materials | `4e` and `7l`, then `4d`. `4d`, then `4c`. `4b`, `4c` and `4e`, then `4a`. |
| The index | `7i`, `7j` and `7k`, then `7g` |
| Loose parts | `7j`, then `7d`, then `7c` |
| Paths | `7l`, then `7f`, then `7e` |
| Sound | `7i`, then `7h` |
| The bridge | `8c`, then `8b`, then `8a`. `8a`, then `0c` and `0d`. |

- A reverted unit takes its provisional entries out of its `frames-m4b-<n>.snap` and restores the entries it replaced.
- `2f`, `3e` and `7g` have no digest to restore, because none moved. Reverting one removes its example and that example's entries of `digests.snap` and `stamps.snap`.
- `2g` and `5a` bring the frames they moved back with them.
- A revert of the first commit of `0c` moves the files of `3d/scene` back. It follows every unit that added a component.
- `8c` reverts alone: the template and the two scripts go. Reverting it does not reopen `M5.0`.

Every `PassSettings` line is off by default, and every bake change is opt-in. So the first rollback of a rendering fault is to leave the line off or the switch out, which needs no revert.

---

## 15. Risks, locked decisions and what is owed at the stop

### 15.1 Risks

| # | Risk | Likely | Cost | Fallback | How checked |
| --- | --- | --- | --- | --- | --- |
| K1 | A phase would spend more milliseconds than its note allows if its lines were raised. | High | Medium | No preset raises a line in M4B, so no frame of today pays. The ceiling of the tier drops in the note. Spec A section 5.9 order holds. | The gate unit of each phase |
| K2 | A node of `three` 0.188.0 does not run on the WebGL2 fallback or on Apple WebKit. | Medium | Medium | The fit table lowers the line on that backend. The unit wraps the node in one file so a rewrite is local. | The Mac gate of that unit |
| K3 | The ragdoll hash differs between engines. | Medium | High | The presentation world of section 12.3. The API holds. | The 600-tick proof |
| K4 | A posed figure, not the clip pose, starts a ragdoll and leaks presentation into the hash. | Medium | High | `startRagdoll3D` is called from one place in `worlds/play`, and an architecture test refuses any other caller. | That test |
| K5 | The search of our own finds a worse route than `navcat` does. | Medium | Low | The reference test bounds the length within 5 percent. A fixture that fails it is fixed in the search, and `navcat` still never runs in a game. | `tests/navigation-agreement.test.ts` |
| K6 | The baked JSON of `navcat` 0.5.0 does not give polygons and vertices in a form that a plain schema can read. | Low | Medium | The unit stops and reports. A plain polygon record beside the mesh would be a new opt-in record under section 1.6, which is a new decision. | The first commit of `7e`, on every baked mesh of the repository |
| K7 | Steering jams in a doorway. | Medium | Low | A walker that has not moved for 60 ticks asks for a new path with the jam as an obstacle. | The 32-walker proof, with a door |
| K8 | Indirect draws are not usable from `three` 0.188.0. | Medium | Medium | CPU culling stays. `gpuCulling` is never raised. | The spike that opens `3b` |
| K9 | A bake switch reaches the parsed bake settings and moves every `lightHash3D`. | Low | High | The switches are optional keys of the plan and never keys of `settings` (section 1.6). The unit does not merge while a stamp differs. | `absent means equal bytes`, and `stamps.snap` |
| K10 | A new module is listed at a position that its imports contradict. | Medium | Low | The unit moves the line in its first commit and says so. The rule is never relaxed. | `tests/module-graph.test.ts` |
| K11 | The CPU tracer is too slow or too coarse for probe cubes. | Medium | Medium | Faces of 32. A capture on the device is the other answer of `D18`. | The bake time of the largest example |
| K12 | An additive record or a switch moves bytes of a scene that lacks it. | Low | High | The unit does not merge until `absent means equal bytes` passes. | That test, in eight units |
| K13 | Second views double the frame time. | High | Medium | `views` stays at its ceiling of 1 below high. A view defaults to one quality level down and half size. | The mirror station |
| K14 | A view of a view makes a loop that shows a wrong frame. | Low | Low | By rule 3 of section 4.2 it shows the last frame. | A test with two monitors facing each other |
| K15 | Froxel fog flickers when the camera turns fast. | Medium | Low | Less history in the blend. Then the analytic fog. | The 360 degree strip |
| K16 | Many pass lines make the fit table and the trace table hard to keep right. | High | Medium | `tests/pass-fit.test.ts` fails when a line has no row for each light and each missing capability. Both tables live in one module each. | That test |
| K17 | A module near the cap blocks a unit. | High | Low | Section 14.4. A unit that needs more than its number splits first. | `bun scripts/check-line-budgets.ts` |
| K18 | The static shadow cache goes stale after a change it did not see. | Medium | Medium | Every writer of static state calls one function that marks the cascades. A debug flag redraws every frame and compares. | The door test of `5c` |
| K19 | Web Audio's head model differs between browsers. | High | Low | It is presentation, and `sound.heard` reports numbers that do not depend on it. | The WebKit audio page |
| K20 | The private run needs a seam that would serve one private thing only. | Medium | High | Rule 2 of section 1.3. The private side changes, or the seam gets a public second user. | `M4B.8a`, and the run that is owed |
| K21 | A private name reaches a public file through the fixture, the script or the template. | Low | High | Made-up `sample` ids, counts only, and the `private-names` check on every commit. | That check |
| K22 | Voronoi clipping leaves a gap or a sliver. | Medium | Low | Cells under 1 cubic centimetre join a neighbour. | The volume sum of `7j` |
| K23 | The baseline shows the caps are already passed at a tier. | Medium | Medium | `0a` reports it, and the caps test records today's count as the bound for that tier, so nothing may add to it. New caps are the owner's, at the stop. | `tests/pass-caps.test.ts` |
| K24 | The owner rejects a provisional picture, or a locked decision, after later units have built on it. | Medium | High | A fix unit for that picture, with its own review, or a revert in the order of section 14.6. The record names the unit of every picture. This is the cost of the provisional model, taken knowingly. | The batch of section 15.3 |
| K25 | A ball joint with no limit lets a limb fold through the body. | Medium | Low | The shapes of the two bones collide. A second hinge on the same pair is the next step. | The pictures of the 12-bone fixture |
| K26 | The times of the Mac do not hold on a phone. | High | Medium | No line is raised on them. The notes say what they measured, and the phone times are owed. | Section 15.3 |

### 15.2 Locked decisions

Each was open in Revision 1. Each is now locked on the answer that the independent audit gave, under the owner's directive of 2026-12-27. No unit waits for one. "Cost of the other answer" is what it takes to change the answer when the owner reviews the batch.

| # | Decision | Locked answer | Cost of the other answer | Units |
| --- | --- | --- | --- | --- |
| D1 | The budget note of each phase | `0a` drafts the seven notes, and each phase adopts its note as a ceiling. No preset raises a line. *Owed at the stop:* times from real devices, and the owner's approval of each note. | An approval before each phase. It would stop the work seven times. Nothing built changes. | The first and the gate unit of each phase |
| D2 | Is `M4B.3` (`R5-12`, geometry at scale) in scope, though Spec A section 10.5 has no row for it? | Yes. Step 23 defines it. `3c` is a report only. `3e` is an opt-in. | Leave it out: `3a` to `3e` are reverted in the order of section 14.6, and `4a` then needs `2i`. Five reverts, and no later unit needs their code. | `3a` to `3e` |
| D3 | Is the ragdoll in the tick and the hash, or presentation? | Simulation, from the clip pose, with the joints of section 12.2: no limits on a ball, `min` and `max` on a hinge, and the registry saved. It falls back to the presentation world if the three-engine proof fails. | Presentation from the start. Smaller saves, and a body cannot block. The API holds, so the cost is one unit that changes the world it is given. | `7c`, `7d` |
| D4 | May `navcat` become a run-time dependency of `worlds`? | **No.** A* and a funnel of our own in `worlds/navigation`. `navcat` stays in the build. | `navcat` at run time. It needs an owner decision against Spec A section 8.6 rule 3, and edits of three boundary tests. The types of section 12.4 would hold. | `7e`, `7f` |
| D5 | The Rust baker | **No, deferred.** `2j` is dropped. `2i`, with the TypeScript baker, closes phase 3. Nothing from Cargo and no workflow change lands on `main`. | The spike of Revision 1: a crate, a toolchain file and a CI change that the owner approves, behind the seam that `2i` leaves. One new unit, and no rework. | `2i` |
| D6 | xatlas in the unwrap comparison | **No.** `unwrapUVs` is compared with today's layout alone. | A spike branch with xatlas at an exact version. One report more. | `2h` |
| D7 | `@pmndrs/upscaler` in the upscale evaluation | **No.** `TAAUNode` and `FSR1Node` alone, with a report. *Owed at the stop:* times from a real phone. | A trial of the package on a phone. One report more, and a dependency only if it wins and the owner then says so. | `6e` |
| D8 | The two digest moves: tinted baked shadows and the coplanar cull | **Neither happens.** Both are plan switches that are off when left out, each with a new example and the test `absent means equal bytes`. *Owed at the stop:* whether either becomes the default. | A default of on. One later unit each, with a table of every digest it moves, as M4A.0 section 1.4 asks. | `2f`, `3e` |
| D9 | Additive bake records | Yes, for content that opts in: `0c`, `2c`, `3a`, `5b` and `7j`, each with `absent means equal bytes`. `7g` only behind its switch. *Owed at the stop:* the owner sees the rule and the eight tests. | A decision for each record. The records are reverted until then, and no existing digest is affected either way. | `0c`, `2c`, `3a`, `5b`, `7g`, `7j` |
| D10 | One shafts node, in `M4B.5`, and none in `M4B.1` | Yes. | A node in `1e` against today's shadow, rewritten in `5e`. One unit of rework. | `5e` |
| D11 | `.hdr` and `.exr` through the loaders of `three`, not a decoder of our own | Yes, in `packages/3d` at run time alone. A bake keeps the gradient sky. *Owed at the stop:* probes and sky light baked from a float map. | A decoder of our own for `.hdr`, about 150 lines, which the baker could then share. | `2a` |
| D12 | The first argument of `renderView3D` and `createRenderTexture3D` | `owner`. Every 3D call has it. | `renderer`, as Spec A wrote. A rename in one module and `api.snap`. | `0b` |
| D13 | A custom density `shader` on a fog volume | **No, later.** It has no second public user. | One optional field and a branch of the inject step, when a public example needs it. | `1d` |
| D14 | Meshlets and compute tracing are evaluations that ship a report and no code | Yes. | Build both for ultra. Two units of size L, and one more `PassSettings` line each. | `3c`, `7l` |
| D15 | The lines of Low Pixel and High Pixel | 240 and 480, written as `gridLines` of the look. The default of 360 does not move. | 180 and 360. Two numbers in `presets.ts` and their frames. | `0d` |
| D16 | Painted light: 128 means 1.0, up to about twice | Yes. | 255 means 1.0, darken only. One constant, and the streams of scenes with strokes are baked again. | `0c` |
| D17 | What comes back from the private run | Counts only, in one signed file. `8c` ships the tarballs, the checklist script and the empty template. *Owed at the stop:* the run itself. | Nothing comes back, and the owner marks the roadmap by hand. The template is deleted. | `8c` |
| D18 | Reflection probes are baked by the CPU tracer only | Yes. | A capture on the device as well. One unit, and a second source of probe cubes to keep equal. | `2c` |
| D19 | The Mac gate runs both backends | Yes. | WebGPU alone. Less time for each unit, and the fallback is unproved on Apple WebKit. | Every unit with Yes |
| D20 | Sound units run a WebKit audio page in place of the Mac gate | Yes. | The Mac gate as well. More time for two units that draw nothing. | `7h`, `7i` |

### 15.3 Owed at the stop

The owner's one batch, after `M4B.8c`. Nothing here blocks a unit.

| # | What the owner is owed | From |
| --- | --- | --- |
| O1 | Every provisional picture of M4A and M4B, grouped by unit, each with its old picture, its difference and the verdict of its review. `2g` and `5a` are the two units of M4B that moved pictures that existed. | 1.7 |
| O2 | The twenty locked decisions of section 15.2, each with its other answer and that answer's cost. | 15.2 |
| O3 | The seven budget notes, with times from real devices, for approval. Whether any preset raises a line. | `D1`, `D7` |
| O4 | Whether `tintedShadows`, `coplanarCull` or `cornerOcclusion` becomes the default. | `D8`, `D9` |
| O5 | The Rust baker, with many bounces and the probe volume for splat characters. | `D5` |
| O6 | Probes and sky light baked from a float map. | `D11` |
| O7 | A custom density shader for fog volumes. | `D13` |
| O8 | The reports of `2h`, `3c`, `6e` and `7l`, and whether meshlets or compute tracing ship. | `D6`, `D14` |
| O9 | The run in the private repository, and the signature on `m4b-8-bridge.md`. | `D17` |
| O10 | New caps, if the baseline shows a tier over its cap. | K23 |

---

## 16. Verification commands

Run from the repository root. `<unit>` is the unit's id.

```sh
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts
git diff --check

# Rendering units
pnpm test:browser:3d
pnpm test:browser:3d:webkit            # on a Mac with Apple WebKit, before merge
bun test tests/pass-caps.test.ts tests/pass-fit.test.ts

# Simulation units: equal on both engines, then on a WebKit page
node --test tests/determinism/<unit>.test.ts
bun test tests/determinism/<unit>.test.ts
pnpm test:browser -- --grep "<unit> hash"

# Build units: equal bytes on both engines
node scripts/bake-digest.ts --all > "$TMPDIR/node.txt" && bun scripts/bake-digest.ts --all > "$TMPDIR/bun.txt" && diff "$TMPDIR/node.txt" "$TMPDIR/bun.txt"

# Bake units: nothing that exists moves
bun test tests/characterization             # digests.snap and stamps.snap gain entries and change none

# A unit that adds a module
bun test tests/module-graph.test.ts tests/package-boundaries.test.ts

# M4B.8b
bun test tests/consumers/bridge.test.ts
git status --porcelain                 # must print nothing

# M4B.8c
bun scripts/bridge-checklist.ts tests/fixtures/external-bridge   # 16 of 16
```

Script and flag names in this block that do not exist at the base commit (`scripts/bake-digest.ts`, `scripts/bridge-checklist.ts`, `tests/determinism/`) are *planned*. The unit that first needs one adds it, or uses the name that Gate M4A left.

---

## 17. Where the base commit differs from the planning text

All *measured* at `148a04d9` unless marked.

1. **Names.** The code has `RenderNode`, `LookDefinition`, `Material`, `PassSettings`, `LookSettings`, `Atmosphere`, `registerFigure`, `updateFigure`, `setGlobalUniform` and `nativeGrid`. The brief and Spec A write them with `3D`.
2. **Tier 3.** `renderView3D` exists but is internal, takes `(owner, into, { frame, pass })`, builds a graph on each call, and has no caller. `SecondView3D` and `createRenderTexture3D` do not exist. Spec A describes them as present.
3. **`cutAt`** is a near-plane clamp for the plan pane. It is not a shader feature.
4. **Kept pass names.** `reflections` and `motionBlur` appear in no source file. Nothing enforces "no file may use them before that". `0a` adds the test.
5. **`M4B.3` is missing from Spec A section 10.5** and from the brief. Step 23 defines it as `R5-12`.
6. **God rays** are in phase 2 of step 23 and in `M4B.5` of Spec A. This spec builds one node.
7. **Float maps.** Step 23 says a decoder of our own by default. Spec A says the loaders of `three`. `HDRLoader.js` and `EXRLoader.js` both ship in 0.188.0.
8. **Fog.** Step 23 writes fog volumes "into the froxel fog's grid". No froxel grid, sky model, cloud or shaft code exists. `fog.height` has no reader.
9. **Fog volume shapes.** Step 23 lists box, sphere and custom. Spec A and the brief list box, ball and cone. This spec has box, sphere and cone through `shape`. A custom shape waits (decision `D13`).
10. **`physicalBone`** is a schema and a check note. `packages/physics` has no joint code of any kind.
11. **Navigation.** The link and obstacle components are data and checks. `Walker3D` walks a graph from `@automataframework/extensions/paths`, not the mesh. `navigationPath` sits in the root of a Node package. `navcat` is a dependency of `world-builder` only, and it stays so.
12. **Sound.** `HeardSound.why[].what` has six reasons and no `wall`. A bus has routing and gain and no effect.
13. **Particles.** The A-25f emitter is drawn as one `drawBox` per particle. Its count is 1 to 256.
14. **Baked sky light is partly present.** `bakeSky` already returns a per-vertex sky share and bent normals. A24 describes it as new.
15. **Occlusion.** `lightOcclusion` is a BVH in the Node package. No `SectorOcclusionIndex` exists, in a browser or elsewhere.
16. **Absent.** No fracture, no decal ring buffer, no painted light, no `nextPass`, no `grow`, no Rust file.
17. **Painted light and the pixel grid** have rows in Spec A section 10.5 but no milestone number. The brief places them before `M4B.1`. This spec puts them in `M4B.0`, which step 23 defines as the baseline only.
18. **`baseFigureTemplate3D`** is a kind of `packages/characters`, with templates in `packages/base-figures`. It is not in `packages/3d`.
19. **The outside fixture** exists with 11 files and proves 11 claims. It has no look, figure, deformer, overlay, palette or atlas.
20. **Line room.** `tools/extensions` is at exactly 700, and seventeen more budget entries hold over 660 (*measured* by the budget script in an export of the base). They include `2d/scene` (691), `shell/start` (691), `rooms/entries` (676), `core/develop` (670), `tools/play-commands` (664) and `create-automata/template-3d/public` (661). Revision 1 planned from the base counts. Revision 2 starts from the counts after M4A (section 14.4).
21. **Two engines.** `bun` is JavaScriptCore and `node` is V8. "Both engines" in this spec means those two, plus a WebKit page.
22. **The checkout.** The working tree that wrote this draft was at `7cc4d8e9`, an ancestor of the base by 253 commits. Every fact was read with `git show 148a04d9:<path>` or from an export of that commit.
23. **Not checked.** The `/modern/` walkthrough, the `BoneSocket3D` type and the capability fields of `RenderType<'gpu'>` were not read at the base commit. Units `0a`, `7d` and `0a` read them first. The shape of the baked navigation JSON was not read either, and `7e` pins it first. Everything marked *from M4A* is planned by the M4A drafts and is not in the base commit.
24. **Process.** `AGENTS.md` asks for design questions before a spec. Section 15.2 holds them, locked.
25. **The directive to stop after M4B is in no file of the repository.** The process note of M4A.0 Revision 2 records it as the owner's directive of 2026-12-27, and the brief for this revision names it. The provisional model and all twenty locked decisions stand on it. If the owner did not give it, the rows of section 15.2 are open again, and no rendering unit merges before the owner has seen its record.
26. **Four boundaries that Revision 1 crossed.** `packages/3d` may not import the physics (`tests/package-boundaries.test.ts:22`). No package but `world-builder` may import `navcat` (`:20`, `:154`, `:161`). `world-builder` may import neither `three` nor `worlds` (`packages/world-builder/tests/architecture.test.ts:32`). `worlds` depends on `3d`, so `3d` cannot import `worlds`.
27. **`lightHash` covers the parsed bake settings and the revision of the world**, and its 32 bytes head every `light.bin` (`light-bake/bake.ts:21`, `environment/build.ts:147`, 12 stamps in `stamps.snap`). Any default on a bake setting, and any word about the baker, would move every one.
28. **Rapier 0.21.0 limits one axis.** `setLimits(min, max)` is on `UnitImpulseJoint` alone (`impulse_joint.d.ts:191`), and `SphericalImpulseJoint` (`:212`) has none.
29. **`modules.json` is a rule.** `tests/module-graph.test.ts:65-87` refuses an unlisted folder and an import that points forward. The 3D list has 84 modules at the base, and the nodes of `modern` are listed from two of them.
30. **The navigation mesh is a baked output** (`environment/build.ts:230`), written when a plan sets `navigationMesh`.
