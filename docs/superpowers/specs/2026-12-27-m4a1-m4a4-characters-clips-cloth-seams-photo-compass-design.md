# M4A.1 and M4A.4: characters, clips from datasets, the cloth extension, public figure seams, the photo camera and the headless compass

Status: **Revision 2**, for a delta check by the plan audit. It resolves the 20 findings of the audit of Revision 1 and locks D1 to D16. Finding 8 is resolved in the form that M4A.0 Revision 2 allows and not as the audit wrote it (section 14). Base: `origin/main` at `148a04d9eb193238f3d89bd6b4ad0d0c28ac805a`.
Parent specs: Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, sections 8.6, 9.5, 10.5, 10.6, 12.4, 12.8, 12.9, decisions A24 and A25) and M4A.0 (`docs/superpowers/specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md`, sections 1.3, 1.4, 3.6, 7.6 and 10.5), which was finalized alongside this revision and which this spec was read against afterwards.

Every fact is labelled. *Measured* was read in a file at the base commit, in a paused pull request, or run against the public registry on 2026-12-27. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove. For Revision 2 every line count was measured again by running `bun scripts/check-line-budgets.ts` in a copy of the base commit (`git archive 148a04d9`), and each code claim of the audit was read there before it was taken.

**Names.** Spec A writes `registerFigure3D`, `updateFigure3D`, `findLayerLeaks3D`, `LayerLeak3D`, `BoneMap3D`, `HumanBone3D`, `SkeletonModifier3D`, `ClipFile3D` and `CameraRig3D`. The code at the base commit calls them `registerFigure`, `updateFigure`, `findLayerLeaks`, `LayerLeak`, `BoneMap`, `HumanBone`, `SkeletonModifier`, `ClipFile` and `CameraRig`, because unit A-33b kept `3D` only on the 3D half of a real pair (*measured*, `packages/3d/src/figure-draw/api.ts`, `layer-leaks/report.ts`, `rig/human.ts`, `camera-content/requests.ts`). This spec uses the code names. Content kinds and functions that have a 2D twin keep their suffix: `clip3D`, `animation3D`, `outfit3D`, `baseFigureTemplate3D`, `cameraRig3D`, `useCamera3D`.

**Decisions.** Revision 1 held 16 open decisions. Section 12.2 now locks each with the answer that the audit verified, so no unit waits for an answer. The owner's directive of 2026-12-27, as the process note of M4A.0 Revision 2 records it, lets the work run to the end of M4B and stop there for the owner: a unit merges after its independent review, its pictures are tagged provisional, and the owner reviews them in one batch at that stop (M4A.0 section 1.3). A row that still owes the owner something there says *owed at the stop*. `AGENTS.md` asks for design questions before a spec. Revision 1 was written in one unattended pass, so its questions became those rows.

## What Revision 2 changed

| # | Finding of the audit | What changed | Where |
| --- | --- | --- | --- |
| 1 | Line budgets were those of `7cc4d8e9` | Every number is from `148a04d9`: `recipe` 653, `cameras` 523, `layer-leaks` 617, `figure-draw` 570, `camera-content` 564, `bake` 571, `motion` 446, `hair` 448, `rig` 452. Splits first for `tools/extensions` (700 of 700) in d, `3d/stage` (676) in ab, and a budget for `create-automata/template-3d/public` (661) in x. The splits of `cameras` in M4A.4c, `motion` in o, `bake` in b and `hair` in m are gone. | 2, 10.1, 10.3, 13.22 |
| 2 | A second SHA-256 | `bakeDigest` calls `assetDigest` of `core`. The test against `node:crypto` stays. | 2, 3.2, b, K7 |
| 3 | `Buffer` in `figure-file/write.ts` | `figure-file/write.ts:17-90` is in unit d, bytes equal. Section 2 lists each `Buffer` by line. *Checked at the base:* `bake-write/bake.ts:92` does hold one `Buffer.from`, so it stays in unit b. | 2, 3.2, 3.3, d |
| 4 | Hair cards and the sort key of `late-cards` | The key is `sortingLayer`, then the owner from far to near, then `order` within the owner, which M4A.0 Revision 2 now writes in its section 7.6. `FigureMesh.afterFinish`, one draw for each layer. Layer 0 stays solid. | 4.2, m, 14 |
| 5 | Masked triangles of a mesh | Splats collapse their quad. A mesh collapses by region where no triangle straddles regions, and discards in the fragment stage otherwise and for a point mask. The false claim is gone. | 8.1, y |
| 6 | `packages/cloth` in the examples | `@automataframework/cloth` is a dependency of `examples-3d`, installed by hand in the three examples. No edit of `pnpm-workspace.yaml`. | 7.1, ab |
| 7 | The inspector action `still` | Dropped. A button sets a fixed path and cannot name one garment of a list. | 7.1, 7.6 |
| 8 | Where `colourMatrix` stands | **Not taken as the audit wrote it.** The audit asked for `sceneFilterOrder = ['grade', 'colourMatrix', 'pixel', 'paletteSnap']`. M4A.0 Revision 2 has since dropped `sceneFilterOrder` (its finding 10) and says in its section 3.6 that the photo entry is appended at the end of the look's list. This spec follows the parent, says exactly where the entry stands, and no longer names the constant. Section 14 records why. | 9.3, M4A.4d, K16, 14 |
| 9 | The node `photo` of M4A.4d | `photo` stays, as a node with `when: frame.photo` that runs the filter step. The condition of `fade` in `modern/frame/graph.ts:14-16` is kept. | 9.3, M4A.4d |
| 10 | One refresh of bake encoding | `_ATLAS_UV` and the mark of a covered sample, `_COVERED`, are optional vertex attributes of the splat writer, and no JSON. M4A.0p adds both to the writer and the reader, as its Revision 2 now says. M4A.1 hands the values over and adds no field. | 1.2, 1.4, 8.3, 8.4, D10, 14 |
| 11 | The order of units | aa needs i and g. q walks with a clip made by code, so it needs no x. k needs i. M4A.4a and M4A.4c need Gate A alone. The check of aa says "the bytes before this unit". | 10.2, 10.3 |
| 12 | Alignment with M4A.0 | Section 13.15 cites M4A.0j. Section 14 checks the four places against M4A.0 Revision 2: all four agree. Unit names follow its new table (`f1`, `f2`, `q1`, `q2`, `s`). | 1.4, 13.15, 13.21, 14 |
| 13 | The credit that CC-BY 4.0 asks for | `changes` and `licenceUrl` in the credit, in `automataClip` and in the exported `THIRD_PARTY_NOTICES.txt`. | 5.1, 5.3, v, w |
| 14 | What names `clothDraw` and `simulateCloth` | Unit ad lists `characters/README.md:206-231`, the skill and its five generated copies, four tests and the option `cloth` of the looks. *Checked at the base:* the source of a skill is `skills/` at the root, and `packages/tools/skills/` is one of the copies. | 7.3, 7.7, ad |
| 15 | `retarget` | It is `fitPose`, in the hash. The spike decides only whether a library is adopted later. | 6.1, 6.2, t |
| 16 | The pause of photo mode | `pauseScene` (`core/src/scenes/scenes.ts:210`) behind a recorded action, marked *inferred*. | 9.2, K17 |
| 17 | Two facts of section 2 | `tests/licences.test.ts` has 89 lines. `#398` and `#405` both have the base `main`. | 2, 13.18 |
| 18 | The bundle check of ab | The build with the extension holds no byte of the WebGL renderer of `three`. | 7.4, 7.6, ab, K22 |
| 19 | The two colours of the sheet | Free of races for the four structural neighbours alone. Shear or bend needs four colours. | 7.5 |
| 20 | The Mac gate of unit w | The credits screen is checked in WebKit at phone and tablet size. | 10.2, w |

---

## 1. Outcome and preservation boundary

### 1.1 Outcome

After M4A.1:

1. A character is made with no Node. No file of `packages/characters/src` imports a `node:` module, and neither does a file that it reaches in `3d` or `world-builder`. The same bytes come out of Node, Bun and a WebKit page.
2. No baker reads the name of a clothing slot. Layer numbers, a fixed set of check poses and the atlas margin decide samples, sizes and colours. A leak above one limit fails a bake.
3. Garments of every category are tailored by convex supports of the body. Hair and lashes are layered cards with an order that no view changes. A face has expressions, creases, a gaze, an iris and lip-sync.
4. A clip comes from a dataset. A BVH file becomes a GLB and a `clip3D` file that are the same bytes on every run. Curated walking and running clips of 100STYLE ship in `packages/base-figures`, with their credit in the notices and in every exported game that holds them.
5. Every skeleton modifier of Spec A section 12.4 but `physicalBone` moves a joint.
6. Cloth and secondary motion are one extension with an `extension.json`. It moves chains with `@pixiv/three-vrm-springbone` 3.7.0, moves a sheet with a TSL compute pass on WebGPU, and feeds no hash.
7. An extension from outside can resize a figure, mask it, deform it before and after the skin, lay overlays on its surface and wear a garment through, with no fork.

After M4A.4:

8. Photo mode is a request on the one camera rig, a camera that is flown by the renderer, and a `ScreenFilter`. The headless compass reads the rig. Pull requests `#398` and `#405` are closed with links to their units.

### 1.2 What stays untouched

| Stays | Why |
| --- | --- |
| Every state hash, replay and save of a game that enables nothing new | Deformers, overlays, masks, the cloth extension and the photo camera are presentation. Modifiers of types that moved nothing before now move joints, and section 6.2 says which of them enter the hash. |
| `ClipFile` and the format numbers of `clip3D`, `animation3D`, `outfit3D` and `baseFigureTemplate3D` | A25 says `ClipFile3D` stays unchanged. Every new field elsewhere is optional. |
| The binding and the drawing of cloth | Spec A section 8.6 keeps them the framework's own. `_CLOTH_PARTICLES`, `_CLOTH_WEIGHTS`, `_CLOTH_TRIANGLE` and `FigureCloth.attributes` keep their layout (*measured*, `packages/3d/src/bake-write/write.ts:127-130`, `figure-draw/cloth.ts`). |
| `drapeGarment` and `garment-drape/constraints.ts` | They run when a figure is authored and their result is in the bake. They are not the solver that A24 drops. |
| `PassSettings`, `LookSettings`, `Material` and `ScreenFilter` as M4A.0 leaves them | No pass setting is added outside `PassSettings`, and this spec adds none inside it. `ScreenFilter`, `FilterAccess` and `FilterEntry` stay as M4A.0 leaves them, and no list of filters is reordered (section 9.3). |
| The bake encoding | M4A.0p is the one change of encoding. It gives the splat writer and reader two optional fields, `_ATLAS_UV` and `_COVERED` (M4A.0 section 1.4). M4A.1 changes what a baker samples and hands those two values over. It adds no field and changes no packing. |
| `twoBoneIK` and `geometry/two-bone.ts` | Spec A section 8.6 keeps them. |
| The 2D package | No file of `packages/2d` changes. |

### 1.3 Bakes and pictures that move

M4A.1 moves bake digests on purpose in six units: f, g, j, k, m and n of section 10.2. Each shows every outfit of the repository in the check poses, before and after, and stays inside today's bake time and splat count for each figure (Spec A section 12.9). The record lives in `docs/superpowers/audits/m4a-1-frames/<unit>/` with hashes in `tests/characterization/frames-m4a-1.snap`, and each entry carries `"status": "provisional"`, the unit that recorded it and the hash of the picture that it replaces, as section 1.3 of M4A.0 fixes. Rule P3 of Spec A holds in the form that D9 locks: an independent visual review by the design reviewer of `AGENTS.md` first, then the merge with provisional pictures, then the owner, once, in the batch after M4B. A unit that is not in that list and finds it must move a digest stops and asks.

### 1.4 What M4A.1 takes from M4A.0

| From M4A.0 | Used here |
| --- | --- |
| `Material.afterFinish` and the node `late-cards` (M4A.0o), ordered by owner (M4A.0 section 7.6) | The outer hair layers and the lash cards, section 4.2 |
| Solid and sorted see-through splats, `PassSettings.translucentSplats` (M4A.0i) | Hair of a splat figure, and the clouds of section 4.4 |
| Splat guards and levels (M4A.0h, M4A.0j) | Every cloud that reaches `registerFigure` |
| `core/src/render/shaders/bayer.ts` (M4A.0l) | The wear mask of section 8.4 |
| `fflate` 0.8.4 in `world-builder` (M4A.0p) | Reading a PNG with no Node, section 3.2 |
| The optional splat fields `_ATLAS_UV` and `_COVERED` (M4A.0p, M4A.0 section 1.4) | Overlay pictures on splats and the wear mask, sections 8.3 and 8.4 |
| The one `Material` with `tintMask` (M4A.0e, M4A.0f1, M4A.0f2) | Surface overlays, section 8.3 |
| A filter list that keeps its order, `ScreenFilter.features` and `filters/nodes.ts` (M4A.0 section 3.6, M4A.0l) | The photo entry and its node, section 9.3 |
| The trace table of `look/notes.ts` (M4A.0q1) | The note for the focus fields of section 9.2 |

The column "Needs" of section 10.2 says what each unit waits for. Most of M4A.1 waits for M4A.0p. M4A.4a and M4A.4c need Gate A alone, and M4A.4d needs M4A.0l and M4A.0q1.

---

## 2. What exists at the base commit

*Measured* in the files that each row names.

| Fact | Where |
| --- | --- |
| There is no folder `packages/3d/src/extensions/`. Extension code is `packages/tools/src/extensions/` (9 files of 707 lines, which the line budget counts as 700 of 700), `packages/core/src/kinds/extensions.ts` and the fixture `tests/fixtures/external-extension/`. | The tree, and the budget script |
| `ExtensionManifest` already has `monitors`, `inspectorActions`, `targets` and `flags`. The game manifest already has `extensionTargets`, and `forTarget` obeys `strip` and `refuse` from both. | `packages/tools/src/extensions/manifest.ts:55-70`, `target.ts:51-54` |
| An extension from a package is found by `automata.extension` in its `package.json`. The key must match `^(?:@[\w.-]+\/)?[a-z][\w.-]*$`, so a subpath of a package cannot be one. The package is looked for in `<game>/node_modules/<key>`, so a game folder with no `node_modules` of its own, such as an example of `examples-3d`, finds none. | `packages/tools/src/extensions/discover.ts:8-10`, `:46-52` |
| `FolderFiles` is a type of `tools`. Only `tools` uses it. `tools` does not depend on `characters`, and loads its `author` entry by name. | `packages/tools/src/sync/files.ts:6`, `export/check.ts:98`, `extensions/configuration.ts:13` |
| Three files of `characters` import `node:` modules: `authoring/commands.ts` (278 lines), `recipe/files.ts` (63) and `texture-atlas/atlas.ts` (`inflateSync`). Three files name `Buffer`: `authoring/author.ts:58`, `texture-atlas/atlas.ts:21-38` and `figure-file/write.ts:17-90`. The architecture test allows seven files to import `node:` modules. | A search for `node:` and `Buffer` in `packages/characters/src`, and `packages/characters/tests/architecture.test.ts` |
| `characters` reaches Node through `3d` too. The entry `@automataframework/3d/bake` loads `bake/read.ts` (`inflateSync` and `crc32` of `node:zlib` at line 1, `Buffer` at lines 49 and 75 to 97), `bake/sha256.ts` (`node:crypto`), `bake-write/write.ts` (`Buffer` at lines 44 to 148) and `bake-write/bake.ts` (one `Buffer.from` at line 92). `characters` takes `findLayerLeaks` and `bakeDigest` from it. | A search for `node:` and `Buffer` in `packages/3d/src/bake` and `bake-write` |
| `core` has a SHA-256 already. `assetDigest(bytes: Uint8Array)` returns the digest in hexadecimal, uses no `node:` module and no Web Crypto, and is exported from the root of `core`. `bakeDigest` is seven lines over `createHash`. | `packages/core/src/assets/digest.ts`, `core/src/index.ts:473`, `packages/3d/src/bake/sha256.ts` |
| `characters` imports ten names from the root of `world-builder`: `convertPicture`, `dilateGutter`, `uvCoverage`, `writePng`, `readPalette3D`, `loadPalette3D`, `nearestColour`, `resurrect64`, `Palette3D` and `figureTriangleLimit`. The root loads 27 files that import `node:` modules. The package has the entries `.`, `./kinds` and `./plan`. | `packages/characters/src/recipe-files/palette.ts:18-24`, `texture-atlas/atlas.ts:3`, `template-validation/validate.ts:3` |
| The only solver of cloth that runs in a game is `simulateCloth`, 102 lines, with at most 128 nodes, stepped once for each tick. `clothDraw` wraps it. Both leave through the entry `characters/draw`. Three examples call `clothDraw` and hand its `cloth` to the option `cloth` of `vintageLook` and `modernLook`. | `packages/characters/src/cloth/secondary.ts`, `cloth/draw.ts`, `examples-3d/figure`, `pose` and `troupe`, `packages/3d/src/vintage/settings/settings.ts:67`, `modern/materials/settings.ts:41` |
| Beside the three examples, these name `simulateCloth` or `clothDraw`: four tests of `characters` (`cloth`, `cover`, `collar` and `flexion`, beside `secondary`), `examples-3d/figure/tests/figure.spec.ts`, `packages/characters/README.md:206-231`, `docs/api/characters.md` and the skill `author-a-character`. A skill is written in `skills/` at the root. `scripts/sync-skills.ts` copies it to `packages/tools/skills/` and to four folders of `create-automata`, and copies `docs/api/` to `packages/tools/docs/api/`. | A search of the tree, and `scripts/sync-skills.ts:6-10` |
| A node of that solver is a `spring` or a `flexion`. A spring has a `parent`, so springs form chains already. Each moves a row of offsets, 128 rows of four floats, and a vertex is bound to rows by `FigureCloth.attributes`. No spring moves a joint. | `packages/3d/src/figure-draw/cloth.ts:9-26`, `cloth/secondary.ts:36` |
| A rig has at most 128 joints. | `jointLimit` in `packages/3d/src/geometry/rows.ts:2` |
| `updateFigure` writes values into buffers of equal length and swaps `regions`. It cannot change a count. `layerMask` on it is the camera layer of the draw, not a mask of the figure. A `FigureMesh` has no field for a material or for a late draw. A part has an optional `layer`. | `packages/3d/src/figure-draw/api.ts:6-17`, `:111-131` |
| A cloud is read from `KHR_gaussian_splatting` with `JOINTS_0` and `WEIGHTS_0` as `VEC4`. The words "Splat Interchange" are in no file of the repository but Spec A. | `packages/3d/src/models/splats.ts:7`, `:60-63` |
| The leak check exists and fails nothing. `bakeModel` and `authorFigure` return `layerLeaks`. Every caller draws 48 by 96 pixels, where Spec A names 256 by 512. | `packages/3d/src/bake-write/bake.ts:79`, `characters/src/authoring/author.ts:130`, `template-validation/validate.ts:98` |
| The check poses are `rest` and ten bends of 10 to 20 degrees, each of one joint about one axis. | `packages/3d/src/layer-leaks/pose.ts:10-21` |
| Bakers read slot names in four files: `shirt`, `strap`, `coat`, `legs` and `waist`. One rule reads a direction: `rearStrap` is a strap whose centre lies behind `z = 0.06`. | `packages/3d/src/bake/sample.ts:57-115`, `bake/visibility.ts:50`, `bake-write/splats.ts:104-148`, `characters/src/outfit/outfit.ts:57` |
| A garment of `outfit3D` has an optional `layer`, and a built mesh carries `automataLayer`, `automataSlot` and `automataLayerOrder`. Body is 0, hair is 31, and a region is 16 plus the layer. Covered skin is a part of its own with the slot `covered`. An outfit is a list of 1 to 30 garments, and a garment has no field for motion. | `packages/characters/src/recipe/outfit.ts:147-153`, `:224`, `outfit/outfit.ts:117-145`, `layer-leaks/find.ts:9-31` |
| A hairstyle is a cover of the scalp, a lining, a main mass and a broken outer layer. | `packages/characters/src/hair/hair-build.ts:51`, `:178-181` |
| A button of an extension manifest sets a fixed path of steps, each a key, an index or an id. | `packages/core/src/fields/field.ts:119-131` |
| Only `twoBoneIK` moves a joint. The schema of every modifier is in `core`, and `automata check` notes `M4A.1` or `M4B.7` for the others. | `packages/3d/src/animation/modifiers.ts:36`, `core/src/clips/skeleton.ts:57-100`, `tools/src/check-game/animation.ts:62-63` |
| `HumanBone` has 21 parts, and `humanJoints` gives each the joint name of the two supplied rigs. Neither default template has a `boneMap`. | `packages/3d/src/rig/human.ts`, `packages/base-figures/templates/` |
| `mouthShapes`, `textCues`, `markerCues` and `viseme` are in `characters`. The field `mouth` of the kind `sound` is in `core`. | `packages/characters/src/motion/mouth.ts`, `speech.ts`, `core/src/audio-content/sound.ts:57` |
| `tests/licences.test.ts` knows MIT and the fonts under OFL 1.1. It has no rule for clip data. It reads every `.txt` file under `packages/`. | The file, 89 lines |
| `base-figures` publishes `dist`, `figures`, `models`, `templates`, `SOURCE.md` and `README.md`. A test holds a ledger of every model with its byte count and SHA-256. | `packages/base-figures/package.json`, `tests/gate.test.ts` |
| `math` 0.2.0 is in the lockfile for `world-builder` and `@pmndrs/klipp`. It exports `./ik`. | `pnpm-lock.yaml:2008`, `npm view math@0.2.0 exports` |
| `three` 0.188.0 ships `retarget` and `retargetClip` in `examples/jsm/utils/SkeletonUtils.js`. | The installed package |
| `@pixiv/three-vrm-springbone` 3.7.0 is MIT, 588,536 bytes unpacked. Its four dependencies are each exactly 3.7.0, and its one peer is `three` `>=0.137`. | `npm view`, 2026-12-27 |
| A render node may say `compute: 'optional'`. On WebGL2 the graph skips it with the reason `Compute needs WebGPU.` A frame carries `quality` and `photo`. | `packages/3d/src/render-graph/graph.ts:192-218`, `render-graph/types.ts:12-17` |
| `FrameView3D.photo` is always false. `renderGraph` of Modern lists a pass name `photo`, by default at `high` and `ultra`, and lists `fade` when the tier is high or `photo` is off. No node draws `photo`. `cameras3D` already holds `photo: { radius: 6, speed: 3 }`. | `packages/3d/src/stage/view.ts:204`, `modern/frame/graph.ts:14-16`, `camera-content/settings.ts:142-144` |
| `pauseScene(simulation, id, paused)` exists. A paused scene keeps its entities, and its `update` does not run. `paused` is a field of the scene in the state. `core` has no command named pause. | `packages/core/src/scenes/scenes.ts:210-224` |
| `CameraMode` is `orbit`, `shoulder`, `firstPerson`, `rail` or `fixed`. One `shotStack` holds every request, and `cameraRig3D` resolves it once for each tick. | `packages/3d/src/camera-content/requests.ts:4`, `camera-rig/rig.ts:91-140` |
| `compassTurned` and `compassYaw` exist. `core` has no `Facing`, and `extensions` has no compass. The stage tells the sound where the camera is, in a file of 22 lines. | `packages/3d/src/cameras/angles.ts:49`, `stage/listener.ts` |
| `#398` is an open draft with 1,080 added lines in 25 files. `#405` is an open draft with 928 added lines in 42 files. Both have the base `main`. Both write under `packages/*/src/features/`, a layout that the base no longer has. | `gh pr view 398 --json baseRefName,additions,changedFiles`, and the same for `405` |
| The line budget is 700 lines for each module of `modules.json`, with a warning above 500. It counts the JSON files of a starter's `public` folder as a part of their own. | `scripts/check-line-budgets.ts:21-24`, `:107-112` |
| The modules that this spec adds to, at the base: `tools/extensions` 700, `3d/stage` 676, `create-automata/template-3d/public` 661, `characters/recipe` 653, `3d/layer-leaks` 617, `3d/bake` 571, `3d/figure-draw` 570, `3d/camera-content` 564, `3d/models` 527, `3d/cameras` 523, `tools/commands` 507, `3d/bake-write` 491, `characters/garment-sew` 473, `characters/cloth` 469, `3d/rig` 452, `3d/camera-rig` 452, `3d/shaders/shared` 449, `characters/hair` 448, `characters/motion` 446, `characters/authoring` 438, `characters/footwear` 406, `characters/recipe-files` 209, `shell/credits` 206. | `bun scripts/check-line-budgets.ts`, run in a copy of the base |
| Modules near the limit that this spec keeps new lines out of: `3d/stage/pipelines` 684, `3d/draw` 680, `3d/scene` 677, `3d/render-graph` 674, `tools/check-game` 665, `3d/module` 665, `extensions/sequence-content` 640, `core/kinds` 638, `core/requests` 624, `tools/export` 575. | The same run |

---

## 3. Making a character with no Node

### 3.1 `FolderFiles` moves to `core`

`characters` cannot import `tools`. D3 is locked: the type and its memory adapter move to a new module `core/files`, and `tools` exports them again under the same names, so no caller changes.

```ts
// packages/core/src/files/folder.ts, exported from the root of core
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number }
export type FolderFiles = {
  list(folder: string): Promise<readonly FolderEntry[]>
  read(path: string): Promise<Uint8Array>
  writeWhole(path: string, bytes: Uint8Array): Promise<void>
  remove(path: string): Promise<void>
  watch(listener: (paths: readonly string[]) => void): () => void
}
export declare function checkPath(path: string): string
export declare function memoryFolder(files?: Readonly<Record<string, Uint8Array>>): FolderFiles & { readonly writes: number; stopAfter(count: number): void }
```

`nodeFolder`, the journal and `folderSync` stay in `tools`.

### 3.2 `3d/bake` and `world-builder/pictures` load in a page

| Today | After |
| --- | --- |
| `Buffer` in `bake/read.ts`, `bake-write/bake.ts:92` and `bake-write/write.ts:44-148` | `Uint8Array`, `DataView`, `TextEncoder` and `TextDecoder`. One function `joinBytes(pieces)` of `3d/bake` stands in for `Buffer.concat`. Bytes are equal, and `tests/characterization/digests.snap` proves it. |
| `node:crypto` in `bake/sha256.ts` | `export const bakeDigest = (data: Uint8Array \| string) => assetDigest(typeof data === 'string' ? new TextEncoder().encode(data) : data)`, with `assetDigest` of `core/src/assets/digest.ts`. No second SHA-256 is written, and `bakeDigest` keeps its signature. A test compares it with `node:crypto` over every file of `packages/base-figures/models/` and over 1,000 seeded byte strings from 0 to 4,096 bytes. |
| `node:zlib` in `bake/read.ts` and in `characters/src/texture-atlas/atlas.ts` | `unzlibSync` of `fflate` 0.8.4. Inflating has one answer, so no digest moves. D4 is locked: `3d` gains the dependency, and `bake/read.ts` is its one importer. `crc32` of `node:zlib` becomes a table of the framework's own in `bake/read.ts`, about 10 lines, and a test compares it with `node:zlib` over the same 1,000 byte strings. `atlas.ts` calls `readRgba` of `3d/bake` and drops its own inflate and its `Buffer`. |
| The root of `world-builder` | A new entry `@automataframework/world-builder/pictures` exports the nine names of section 2 that need no file, and `readPalette3D` in place of `loadPalette3D`. `loadPalette3D` stays in the root, as the Node adapter of `readPalette3D`. `picture-materials/palette.ts` is split so that the pure half imports no `node:` module. |

`packages/world-builder/tests/architecture.test.ts` gains the rule of Spec A section 8.6: no file that the entries `./kinds` and `./pictures` reach imports a `node:` module, `navcat` or `math`. `packages/3d/tests/architecture.test.ts` gains the same rule for the entry `./bake`.

### 3.3 `characters` over `FolderFiles`

```ts
// packages/characters/src/recipe/files.ts
/** The files of a game's `public` folder, and the files that base figures bring. */
export type FigureFiles = { readonly project: FolderFiles; readonly supplied: FolderFiles }
export declare function listed<Value extends { id: string }>(files: FolderFiles, kind: ContentKind<Value>, id: string): Promise<Value>
export declare function readText(files: FolderFiles, path: string): Promise<string>

// packages/characters/src/authoring/commands.ts
type Io = { readonly files: FigureFiles; say(line: string): void }
export declare function authorGame(io: Io, id?: string): Promise<Result<null>>
export declare function checkAuthored(files: FigureFiles, content: Manifest['content']): Promise<Problem[]>
```

- Every function of `recipe/files.ts` and `authoring/commands.ts` becomes asynchronous and takes `FolderFiles`. `inside`, `realpathSync` and `statSync` go: `checkPath` refuses a path that leaves the folder, and the adapter of the folder owns links.
- `save` goes. A whole file is written with `writeWhole`. The Node adapter already writes a temporary file and renames it (*measured*, `packages/tools/src/project/node-folder.ts:62-74`), so a stopped run still leaves no half file.
- `suppliedTemplate` and `suppliedModel` read from `files.supplied`. In the CLI that is `nodeFolder` on the folder of the installed `@automataframework/base-figures`. In a page it is a `memoryFolder` of fetched bytes.
- The commands `validate-template`, `figure limits`, `figure check`, `figure author`, `figure record` and `figure pose` keep their names, tool names, inputs and printed lines. `packages/tools/src/extensions/configuration.ts` builds `io.files` from `io.cwd`. That module is at 700 of 700 lines, so the first commit of unit d splits it (section 10.3).
- `figure-file/write.ts:17-90` builds its binary chunk from `Uint8Array` pieces with `joinBytes` of `3d/bake`, and `authoring/author.ts:58` reads a `Uint8Array`. The bytes of every figure file are equal before and after.
- `packages/tools/src/export/check.ts:98` awaits `checkAuthored`.
- The architecture test of `characters` loses its list of seven files. No file of `packages/characters/src` may import a `node:` module or name `Buffer`, `process` or `import.meta.resolve`.

**Proof.** `packages/characters/tests/standalone.test.ts` authors both default figures from a `memoryFolder` under Node and under Bun, and a new browser case `packages/characters/tests/author.spec.ts` does it in a WebKit page. The three results are equal to the committed files byte for byte, and no digest of `digests.snap` moves.

---

## 4. Character craft

### 4.1 Layers, check poses, rules 1 to 3 and the gate

**Check poses.** A new module `packages/3d/src/check-poses/` holds the one table that the leak check and the baker read.

```ts
/** How far a part bends, in degrees about its own axes. A pair is the least and the most. */
export const bendLimits: Readonly<Record<HumanBone, Readonly<Partial<Record<'x' | 'y' | 'z', readonly [number, number]>>>>>
/** `rest`, then one pose for each end of each limit, named `<part>.<axis>.<least|most>`. The order is that of `humanJoints`. */
export declare function checkPoses(rig: Rig, map?: BoneMap): readonly { readonly name: string; readonly rotations: Float32Array }[]
```

- A pose is found by `HumanBone` through the `boneMap` of the template, so a rig with other joint names is posed alike. A joint that is no human part, such as a tail, is bent by 30 degrees about each axis.
- The limits are anatomical ranges, written once as a table with its source in a comment. *Planned:* about 90 poses. The ten bends of today keep their names as aliases for one release, so a caller that passes `poses` still works.
- The time limit of Spec A section 12.9 holds: a quarter of the bake time of the figure in A-01. If the check is slower, the pictures shrink first, from 256 by 512 in steps of a half down to 64 by 128. Poses and directions are never left out. Unit e writes down the time for each figure of the repository.
- Trigonometry is `sine` and `cosine` of `core`, as today, so Node, Bun and a page give one report.

**Rule 1, a layer number says what lies over what.** The four files of section 2 lose every slot name.

| Today | After |
| --- | --- |
| `bake/sample.ts:68`: only `shirt`, or `legs` under a coat, is tested for being hidden | A sample of layer `n` is hidden when a surface of a layer above `n` covers it within 4 centimetres along its normal, for every layer |
| `bake/visibility.ts:50`: `strap` and `waist` are never the outer region | A garment that covers less than a fixed share of the body's girth at a sample is a band. A band never hides the layer below it outside its own footprint. The share is one number for all outfits. |
| `bake-write/splats.ts:104-148`: sizes and overlaps for `coat`, `shirt`, `strap` and `legs`, and `rearStrap` | The size of a splat is the spacing of the samples of its layer at that place, times one factor. The overlap at an edge is the atlas margin of rule 3. Nothing reads a direction. |
| `characters/src/outfit/outfit.ts:57`: `coat` and `strap` are grouped by name | Garments are grouped by `layer`, and a band is found as above |

**Rule 2, samples follow the stretch.** For each triangle of a garment that is bound to two or more joints, the baker takes the largest growth of its area over `checkPoses`, and multiplies its share of the samples by that growth, up to 2.5. The count of the whole figure stays `count`, so the budget holds. The factors 1.8, 1.9, 2.5 and 1.1 of `sample.ts:63` and `:115` go.

**Rule 3, seam colours stay inside the atlas margin.** A splat takes its colour from the piece of the atlas that its own layer owns. The filter that blends across a seam reads no texel further than the empty margin of that piece, which `dilateGutter` and `uvCoverage` already know. A test paints two neighbouring pieces red and blue and finds no splat with a mixed colour.

**Rule 4, the gate.**

```ts
// packages/3d/src/layer-leaks/report.ts
/** A leak of at least this many joined pixels, at 256 by 512, fails a bake. A smaller picture scales it by its area. */
export const leakLimit = 4
export declare function leakProblems(file: string, leaks: readonly LayerLeak[], picture: { width: number; height: number }): readonly Problem[]
```

- `bakeModel`, `authorFigure` and `validateTemplate` call `leakProblems`. One or more problems make the result `ok: false`. Each names the pose, the direction, both garments and the place in metres, and its fix says `Raise the layer of "<outer>", or move it clear of "<inner>" at this place.`
- A rig that the pose reader cannot read still bakes, with the note of today (`layerReportError`). D8 is locked so: the gate fails only on a leak that was found.
- There is no way to switch the gate off for one outfit, and no number for one outfit.
- Units f and g make the outfits of the repository clean first. Unit h turns the gate on, and its first commit proves that every committed figure passes.

**Proof.** Three outfits that no code names, one with four layers, one with a cape and one with a hood, bake with no leak on the two default templates and on the third template of the tests (Spec A sections 12.8 and 12.9). The attack tests of A-17d, a hole in a coat of the body's own colour and splats taken away, now fail a bake.

**A figure may be bare, or wear part of an outfit (unit i).** `outfit3D`, `validateRecipe`, `fitOutfit3D` and the bakers ask for no slot: an empty list of garments is valid, and so is any subset. The schema asks for at least one garment today (*measured*, `recipe/outfit.ts:224`), and that floor goes. `skinPaint` writes only into a region of the atlas that the template's own texture leaves empty. A template says which regions it brings painted by the alpha of its texture, so no new field is needed. A test bakes a bare figure, a figure in trousers alone and a template with a painted face, and the painted texels are equal before and after.

### 4.2 Garments by convex supports, hair and lash cards

**Convex supports (units j, k and l).** Today each category has a fitter of its own: `garment-cut/garment-fit.ts`, `cloth/tube.ts`, `footwear/last.ts`, `garment-sew/sling.ts` and `collar.ts`. They share one question, how far the body reaches in a direction at a place, and each answers it its own way (`figure.girth`, `figure.heading`, `figure.facing` of `garment-form/mannequin.ts`).

```ts
// packages/characters/src/garment-support/support.ts
/** The body between two joints as a convex shape. `reach` is how far it extends from `axis` in a direction, in metres. */
export type ConvexSupport = {
  readonly joints: readonly [string, string]
  reach(direction3D: Vector3D, along: number): number
}
/** One support for each segment of the mannequin, from the body and the check poses. Cached by the digest of the model. */
export declare function bodySupports(figure: Mannequin, poses: readonly { readonly name: string; readonly rotations: Float32Array }[]): readonly ConvexSupport[]
/** Moves each point out until it clears every support by `ease`. Pure. */
export declare function tailor(points: Float32Array, supports: readonly ConvexSupport[], ease: number): Float32Array
```

- A support is the convex hull of a body segment over the check poses, so a sleeve clears a bent elbow and a skirt clears a raised thigh by construction.
- Every category is data on one function. `ease` and the segments that a garment covers come from its pattern in `outfit3D`.

  | Category | Supports | Built on |
  | --- | --- | --- |
  | Tops, and bottoms with two legs | Torso, arms, legs | `garment-fit.ts`, `tube.ts` |
  | Skirts | The hull of both legs and the hips as one support | New `garment-support/skirt.ts` |
  | Footwear | Foot and toes | `footwear/last.ts`, `boot.ts` |
  | Accessories: belts, straps, collars, hats, bands | The one segment they sit on | `garment-sew/sling.ts`, `collar.ts` |
  | A prop in the hand | The support of the prop, against the palm and each finger | `motion/hands.ts`, section 6.3 of Spec A (`BoneSocket`) |

- **The grip.** `gripPose(hand, prop: ConvexSupport)` closes each finger until its pad meets the support of the prop, and returns the local rotations as a pose layer. The prop sits in the hand's socket. No number is written for one prop.
- Units j and k move bakes. Each unit shows every outfit before and after (section 1.3).

**Hair and lash cards (units m and n).**

- A hairstyle is cards in layers, from the scalp outward. `hair/hair-build.ts` writes each layer as a part of its own, so each layer is one draw, and gives the part its layer number, 0 for the innermost. Lashes are one more layer on each lid, built by the same function from the lid curve of the template's landmarks.
- **Layer 0 stays solid.** The cover of the scalp, its lining and the main mass are layer 0. They draw as today, cut by alpha, so the head keeps its depth, its owner id, its shadow, its outline and its pick. Only the layers above 0 and the lashes draw late. A late draw writes no depth and no owner id and casts no shadow (M4A.0 section 7.6), so a head whose every card drew late would have none of them.

  ```ts
  // FigureMesh, in packages/3d/src/figure-draw
  /** Draws in `late-cards`, blended, after the finish. Its `layer` is its `order` there. Left out, the part is solid. */
  afterFinish?: boolean
  ```

  A part of a cloud may not say it: see-through splats are sorted by M4A.0i.
- **An order that no view changes.** `late-cards` orders by `sortingLayer`, then by the owner from far to near, then by `order` within the owner. The distance of an owner is that of the figure's root, one number for all its parts. So the layers of one head draw from the inside out whatever the camera does, and every card of a far figure draws before any card of a nearer one. Inside one layer the cards draw in the order in which the builder wrote them, which no view changes either. Nothing pops as the camera turns.
- That is the key of M4A.0 section 7.6 as its Revision 2 writes it. Revision 1 of that draft had `sortingLayer`, then `order`, then distance, and with it layer 2 of a far head would have drawn over layer 1 of a near head. A draw with no owner sorts by its own distance, so the one card of the fixture of M4A.0o is ordered as before. Unit m changes no order. It shows two heads, one behind the other.
- **Wisps at a glancing angle.** A card that is seen nearly edge on shows as a hard line. In the vertex stage a card fades by `smoothstep(0.08, 0.3, abs(dot(normal, toCamera)))`, a shared TSL function `glancingFade` in `packages/3d/src/shaders/figure-surface/cards.ts`. Under `lessMotion` nothing changes, because the fade follows the view and not time.
- **Contact at a collar and a hat.** A card is tailored against the supports of the layers above layer 0 at its place: the collar and the hat are supports like the body. A strand that would pass through a collar bends along it, and hair under a hat is pressed to the hat's inner support and cut at its brim. It is the function `tailor` above, with the garments' supports added.
- A figure whose surface is splats has no cards. Its hair is see-through splats, sorted by M4A.0i.

### 4.3 Faces and lip-sync

*Measured:* `paintedFace`, `face`, `viseme` and `speech` exist in `packages/characters/src/motion/`.

```ts
// packages/characters/src/motion/expression.ts
export type Expression = 'neutral' | 'joy' | 'anger' | 'sorrow' | 'surprise' | 'fear' | 'disgust'
/** What each expression sets: brows, lids, cheeks and the corners of the mouth, each from -1 to 1. */
export const expressions: Readonly<Record<Expression, FacePose>>
/** A mix of expressions. The weights need not add up to 1. */
export declare function mixExpressions(weights: Readonly<Partial<Record<Expression, number>>>): FacePose
/** Where the eyes look, as a point or a subject. Each iris stays inside its lid opening. */
export type Gaze = { target: ModifierTarget; maxDegrees?: number }
```

- **Creases.** A crease is a line of darker skin and a small bump that grows with one value of `FacePose`: the brow furrow with the brows, the fold beside the nose with the cheeks. `paintedFace` draws them from the landmarks of the template. The list of creases is general, and a template brings no crease of its own.
- **Gaze and iris.** The iris is a disc that `paintedFace` draws inside the eye. Its place follows `Gaze`, and its size follows a value `pupil`. The eyes turn first, and the modifier `lookAt` of the head follows when the angle passes `maxDegrees`. All of it is a pose layer and counts ticks, so it is saved and replayed.
- **Lip-sync.** `viseme` mixes cues as today. Text and markers make cues as today.
- **From the loudness of a voice (unit p, optional).**

  ```ts
  /** One cue for each tick in which the shape changes. `samples` is mono PCM from -1 to 1. Pure. */
  export declare function loudnessCues(samples: Float32Array, sampleRate: number, startTick: number): readonly SpeechCue[]
  ```

  It takes the root mean square of each tick, maps it to `closed`, `narrow`, `open` or `wide` by three thresholds with a hold of two ticks, and writes no other shape. It uses addition, multiplication and `Math.sqrt` alone, so every engine gives the same cues. The command `automata sound mouth <id>` writes them into the field `mouth` of a `sound` file. A game that wants better shapes still writes markers by hand.
- Cosmetic surface detail on a face is not built. It comes through the overlays of section 8.3.

### 4.4 A cloud from outside reaches `registerFigure`

D5 is locked: a cloud from outside is glTF with `KHR_gaussian_splatting`, and `skin4` is `JOINTS_0` and `WEIGHTS_0` as `VEC4`. `readSplats` reads exactly that already (*measured*, `packages/3d/src/models/splats.ts:7`, `:60-63`). The repository holds no definition of "Splat Interchange 1.0", so this spec names the container and not the title. A file in another container is refused with a problem that names what was expected. A reader for another container is a new decision and no part of unit q.

```ts
// packages/3d/src/skinned-cloud/read.ts, a new module, exported from `3d/scene`
/** A cloud with four joints and four weights for each point. Fails with a problem that names the first bad point. */
export declare function readSkinnedCloud(file: string, bytes: Uint8Array, rig: Rig): Result<readonly FigureCloud[]>
```

| Rule | Check |
| --- | --- |
| Four joint indices and four weights for each point (`skin4`) | A count that is not four is an error |
| Weights are not negative and add up to 1 within 1/255 | They are scaled to add up to exactly 1 |
| Every joint index names a joint of the rig, by name through the `boneMap` where the file has names | An unknown joint is an error |
| Rotations are unit quaternions, scales are above 0, opacity is from 0 to 1 | Scaled or refused |
| `regions` are optional | Left out, every point is region 0 |

The result is a `FigureCloud`, the type that the framework's own bakes become (*measured*, `figure-draw/api.ts:20-28`). It goes through the same `registerFigure`, the same guards, sort and levels of M4A.0, the same deformers and masks of section 8. There is no second figure path. `readSkinnedCloud` is `readSplats` and the checks above, and the unit adds a fixture made by code and one made by other software.

---

## 5. Clips from a dataset (A25)

### 5.1 The importer

A new module `packages/world-builder/src/clip-import/`, outside the entries `./kinds` and `./pictures`. It is pure: bytes in, bytes out. It imports no `node:` module, so a page can run it. Every line is written for this repository from the BVH format alone, under MIT.

```ts
// bvh.ts
export type BvhJoint = { readonly name: string; readonly parent: number; readonly offset3D: Vector3D; readonly channels: readonly BvhChannel[] }
export type BvhChannel = 'Xposition' | 'Yposition' | 'Zposition' | 'Xrotation' | 'Yrotation' | 'Zrotation'
export type BvhMotion = { readonly joints: readonly BvhJoint[]; readonly frames: number; readonly frameSeconds: number; readonly values: Float32Array }
export declare function readBvh(file: string, text: string): Result<BvhMotion>

// fit.ts
export type ClipImport = {
  /** The id of the `clip3D` file and the name of the clip in the GLB. */
  readonly id: string
  /** Which joint of the capture plays which part. */
  readonly sourceMap: BoneMap
  /** First and last frame, as `Frame_Cuts.csv` gives them. */
  readonly frames: readonly [number, number]
  readonly loop: boolean
  /** `inPlace` takes the steady travel of the hips out and keeps their bob. */
  readonly root: 'inPlace' | 'travel'
  readonly credit: {
    readonly dataset: string
    readonly licence: 'CC0-1.0' | 'CC-BY-4.0' | 'MIT'
    /** The address of the licence text, as CC-BY 4.0 asks. */
    readonly licenceUrl: string
    /** Authors, title and year, as the dataset asks to be named. */
    readonly line: string
    /** Where the data came from. */
    readonly url: string
    /** What was changed, in one sentence. CC-BY 4.0 asks for it. */
    readonly changes: string
  }
}
export declare function fitClip(motion: BvhMotion, template: { readonly rig: Rig; readonly map: BoneMap }, options: ClipImport): FittedClip

// write.ts
export declare function writeClip(fitted: FittedClip, options: ClipImport): { readonly glb: Uint8Array; readonly clip: ClipFile }
```

**The reader.** `HIERARCHY` with `ROOT`, `JOINT`, `End Site`, `OFFSET` and `CHANNELS`, then `MOTION` with `Frames`, `Frame Time` and one line of numbers for each frame. The channel order of each joint is read from the file and never assumed. A problem names the line.

**The fit.** For each `HumanBone` that both maps name:

1. *Rest directions.* The direction from the joint to its mapped child, in the rest pose of the capture, is `s`. The same in the rest pose of the template is `t`. `A` is the shortest turn from `s` to `t`. So a capture that rests with its arms out fits a template that rests with its arms down.
2. *The turn of a frame.* `D` is the world rotation of the capture's joint in the frame, times the inverse of its rest world rotation.
3. *The target.* The world rotation of the template's joint is `D * inverse(A) * rest`, and its local rotation follows from its parent's.
4. *The hips.* Their translation is the capture's, less its rest, times the template's hip height over the capture's hip height. So no unit of length is assumed. `root: 'inPlace'` subtracts the straight line from the first frame to the last in the two level axes.
5. A joint of the template that no part names keeps its rest rotation. A loop blends the last eight frames into the first, with weights that are whole fractions.

**Equal bytes on every run.**

- Sines and cosines of the Euler angles come from `sine` and `cosine` of `core`. The rest is addition, multiplication, division and `Math.sqrt`, which IEEE 754 fixes. No `Math.sin`, `Math.atan2` or `Math.pow` is in the module, and its architecture test says so.
- A rotation is normalized, made to have `w` at least 0 or to lie on the side of the frame before it, and each of its four numbers is rounded to a step of 1/32,767 before it is written as a 32-bit float. A translation is rounded to a tenth of a millimetre.
- The GLB is written by `packGlb` of `3d/bake`. Its JSON has a fixed key order, no generator line and no time. The order of nodes is the order of the template's joints, and the order of channels is rotation, then translation, for each joint.
- `asset.copyright` holds `credit.line`. `asset.extras.automataClip` holds `{ format: 1, dataset, licence, licenceUrl, url, changes, sourceDigest, frames, template, templateDigest }`, where the digests are `bakeDigest` of the BVH bytes and of the template's model. So one GLB that is passed on alone still names its author, its source, its licence with its address, and what was changed.
- The `clip3D` file is `{ format: 1, id, kind: 'clip3D', source: { model, clip }, framesPerSecond, loop, markers: [] }`, written by `canonicalFiles`. `ClipFile` does not change.
- A test imports one small BVH fixture, made by code, under Node and under Bun and in a WebKit page, and compares the three results with a committed GLB byte for byte.

**The command.** `automata clip import <file.bvh> --template <id> --map <file.json> --id <id> --frames <first>:<last> [--loop] [--root inPlace|travel] --credit <file.json>`. It writes `public/models/clips/<id>.glb` and `public/content/<id>.json` through `FolderFiles`, lists both in `automata.json`, and refuses a credit whose licence is not one of the three, or whose licence is `CC-BY-4.0` with an empty `line`, `licenceUrl` or `changes`.

A clip that is baked this way plays through `playClip3D` in `onTick` with no `retarget` modifier, and stays inside the state hash.

### 5.2 The starter pack

- **Where.** `packages/base-figures/clips/`. `package.json` gains `clips` in `files` and `"./clips/*": "./clips/*"` in `exports`.

  ```text
  clips/SOURCE.md                     the ledger: one row for each file
  clips/NOTICE.md                     the credit, as the dataset asks for it
  clips/LICENSES/CC-BY-4.0.txt        the licence text
  clips/sources/100style.json         the BoneMap of the dataset and the row of Frame_Cuts.csv for each clip
  clips/automata-boy/<clip>.glb       fitted to that template
  clips/automata-girl/<clip>.glb
  clips/content/<clip>.json           the clip3D files
  clips/content/locomotion.json       an animation3D with one blend space from idle to walk to run
  ```

- **Which clips (D6, locked).** The neutral style alone, in the seven gaits that the dataset records: idle, forward walk, forward run, backward walk, backward run, sidestep walk and sidestep run. That is 14 GLB files for the two templates. *Inferred:* the file names of the dataset and the 28 joint names of its skeleton are not in this repository, so the unit reads them from the downloaded files and writes `sources/100style.json` from them.
- **The raw archive is never here.** `scripts/import-clips.ts` takes the folder of the unpacked dataset as an argument, checks the SHA-256 of each BVH file that it reads against `sources/100style.json`, and writes the pack. `SOURCE.md` says how to run it. A test finds no `.bvh`, `.fbx`, `.c3d`, `.npz` or `.zip` file under `packages/`, and no file above 1 MB under any `clips/` folder.
- **The licence is checked at its source, by the unit (D6, locked).** Spec A names CC-BY 4.0 and the address `https://www.ianxmason.com/100style/`. Before the first clip is committed, unit x opens that page and the page of the archive, and writes into `SOURCE.md` the date, the licence as stated there with its address, the authors and the title. If the source says anything but CC-BY 4.0, CC0 or MIT, or asks for more than a credit, the unit stops and no clip is committed (K11).
- **Budget (D15, locked).** The pack is at most 2 MB. A clip keeps 60 frames a second. If the pack is larger, the unit keeps every second frame, which `framesPerSecond: 30` then says.
- **A game uses it** by listing the files, as it lists a base figure today. `create-automata/template-3d/figure.js` copies the clips that the manifest of the project names.
- **The starter lists what it plays, and no more.** The `public` folder of the 3D starter is at 661 of 700 lines, and each entry of `automata.json` costs six or seven lines (*measured*). The starter has one figure, and it walks and runs. So it lists the forward walk and the forward run of that figure and one `animation3D` that blends them by `speed`: two `model3D` entries, two `clip3D` entries and one `animation3D` entry, at most 32 lines, which leaves the folder at about 693. The clip files themselves are copied when a project is made and are no lines of the starter. The other five gaits are shown in `examples-3d/figure`. If the folder stands above 668 lines when unit x opens, the starter lists the walk alone.

### 5.3 Licences, notices and the credit in an exported game

**`tests/licences.test.ts`.** One new test, and two edits.

```ts
type ClipRow = { path: string; bytes: number; sha256: string; dataset: string; licence: string; licenceUrl: string; source: string; changes: string; verified: string }
const clipLicences = new Map([
  ['CC0-1.0', /CC0 1\.0 Universal/],
  ['CC-BY-4.0', /Creative Commons Attribution 4\.0 International/],
  ['MIT', /Permission is hereby granted, free of charge/],
])
```

- For every folder `packages/*/clips`: each `.glb` has exactly one row in `SOURCE.md`, and its bytes and SHA-256 are equal to the row. The row's licence is a key of `clipLicences`, and `LICENSES/<licence>.txt` matches its pattern. `verified` is a date, `source` and `licenceUrl` are `https` addresses, and `changes` is not empty. `licence`, `licenceUrl` and `changes` of `asset.extras.automataClip` inside the GLB are equal to the row. `NOTICE.md` names the dataset, and `THIRD_PARTY_NOTICES.md` has a section with the same name.
- A `clips` folder holds no file but `.glb`, `.json`, `.md` and the texts under `LICENSES/`. So no code can hide there, and every line of code stays MIT.
- `copied()` skips `clips/LICENSES/`, which the new test owns. Everywhere else it is as strict as today, and a planted `CC-BY-4.0.txt` outside a `clips` folder still fails the new test.
- A planted clip with the licence `CC-BY-NC-4.0` fails.

**`THIRD_PARTY_NOTICES.md`.** A new part "Clip data" after the table of packages, with one section for each dataset: its title, its authors, its address, its licence, what was changed ("cut by `Frame_Cuts.csv` and fitted to the base figure templates") and the licence text. The first paragraph of the file gains the sentence that clip data keeps the licence of its dataset.

**The credit travels with the game.** A new module `packages/tools/src/credits/`, so that `tools/export` (575 lines) gains one call and `tools/check-game` (665) gains nothing:

```ts
/** The credit of every model that the export ships and that carries one. Sorted by dataset, then by line. */
export declare function clipCredits(files: FolderFiles, manifest: Manifest): Promise<readonly { dataset: string; licence: string; licenceUrl: string; line: string; url: string; changes: string }[]>
```

- An export reads `asset.copyright` and `asset.extras.automataClip` of every `model3D` asset that it ships. It works for the starter pack and for a clip that a project imported itself.
- It writes `THIRD_PARTY_NOTICES.txt` at the root of every export target. For each dataset it holds what CC-BY 4.0 asks of one who passes the data on: the title, the authors, the address of the source, the name of the licence with its address, what was changed, and the licence text. The order is fixed, so two exports are equal bytes.
- The exported `automata.json` gains `attributions`, a list of the lines. The shell's credits screen shows them after the game's own lines, under the words key `creditsAttributions`. *Planned:* the field is optional in the manifest schema of `core` and takes part in no hash.
- `automata check` reports a clip whose licence is `CC-BY-4.0` and whose `line`, `licenceUrl` or `changes` is empty, as a problem.
- A test exports a fixture game with one clip of the pack and finds the line, the address of the licence and the changes in the notices file, and the line in the manifest and on the credits screen. A second fixture with no clip has no notices file and no field.

---

## 6. Modifiers after `twoBoneIK`

### 6.1 Two spikes first (unit r)

Each ends in a report under `docs/superpowers/audits/m4a-1-spikes/`, a yes or a no, and no dependency. Spec A asks for both. D7 is locked, so neither report can change what units s and t build: each says only whether a library may take the place of the framework's own function in a later unit.

| Spike | Question | Method |
| --- | --- | --- |
| `math/ik` 0.2.0 for `fabrikIK` | Does its FABRIK give equal bits in both engines? | 10,000 seeded chains of 2 to 12 joints, each solved for a seeded target. The result is hashed in Node 24, which is V8, and in Bun, which is JavaScriptCore, and again in a WebKit page. |
| `SkeletonUtils.retarget` of `three` 0.188.0, against `fitPose` | The same, for a pose moved between the two default templates and the third template of the tests | 1,000 seeded poses through `checkPoses`, hashed the same way |

- **What is built, whatever the reports say.** `fabrikIK` is the framework's own solver, and `retarget` is `fitPose` of section 6.2. Both use addition, multiplication, division, `Math.sqrt` and the trigonometry of `core/numbers` alone, so both have equal bits by construction, run in `onTick` and enter the hash.
- **What a yes means.** A library that shows equal bits in all three engines, and needs a smaller adapter than the function it would replace, may be adopted in a later unit. For `math/ik` that needs `math` as a dependency of `3d`, which is a new owner decision.
- **What a no means.** Nothing changes. No modifier is drawn only, and there is no second kind of modifier.
- *Planned:* the own FABRIK is about 70 lines, which is smaller than the adapter that turns flat joint rows into the vectors of a library.
- Bun runs JavaScriptCore and Node runs V8. So the two-engine check of every unit here is `node` against `bun`, and it needs no browser. The WebKit page is the third run, for the engine that ships.

### 6.2 The solvers (units s and t)

`packages/3d/src/animation/modifiers.ts` filters for `twoBoneIK` today. It becomes a table from the type of a modifier to its solver, in a new module `packages/3d/src/animation/solvers/`.

| `type` | Solver | In the hash |
| --- | --- | --- |
| `twoBoneIK` | Today's `twoBone` | Yes, as today |
| `lookAt`, `aim` | The shortest turn of the joint's forward axis, or of `axis3D`, to the target, cut at `maxDegrees` | Yes |
| `boneConstraint` | Copies the position, the rotation or the scale of `source` in model space | Yes |
| `fabrikIK` | The framework's own, forward and backward reaching over the chain. `iterations` is 8 when left out. | Yes |
| `splineIK` | Lays the chain along a `path3D` by arc length, joint by joint. A joint keeps its length. | Yes |
| `retarget` | `fitPose` below | Yes |
| `springBone` | None in the framework. The cloth extension moves it (section 7). Without the extension it moves nothing, and `automata check` says `Enable the cloth extension to move this modifier.` | Never |
| `physicalBone` | None. M4B.7. | - |

- Every solver in the hash uses `core/numbers` for trigonometry and `Math.sqrt` alone. One test runs each over 1,000 seeded poses in Node and in Bun and compares the hashes.
- The order is the order of the file, once for each tick, after the layers, as A-28a fixed. `weight` fades each one.
- `packages/tools/src/check-game/animation.ts:62-63` loses the note `M4A.1` for the types that now move.

**One fit for the modifier and the importer.**

```ts
// packages/3d/src/rig-fit/fit.ts, a new module, exported from `3d/scene`
/** Moves one pose from a source skeleton to a target skeleton through two bone maps. Pure. Steps 1 to 4 of section 5.1. */
export declare function fitPose(
  source: { readonly rig: Rig; readonly map: BoneMap; readonly rotations: Float32Array; readonly hips3D: Vector3D },
  target: { readonly rig: Rig; readonly map: BoneMap },
  aligned: FitAlignment,
): { readonly rotations: Float32Array; readonly hips3D: Vector3D }
/** The rest directions of step 1, worked out once for a pair of skeletons. */
export declare function alignRigs(source: { rig: Rig; map: BoneMap }, target: { rig: Rig; map: BoneMap }): FitAlignment
```

`fitClip` of section 5.1 calls it for each frame, and the modifier `retarget` calls it for each tick. There is one list of modifiers and one kind of bone map.

---

## 7. Cloth and secondary motion, the first real extension (A24)

### 7.1 Where it lives

D2 is locked: a new workspace package `packages/cloth`, published as `@automataframework/cloth`, with `extension.json` at its root and `"automata": { "extension": "extension.json" }` in its `package.json`. A game lists `"@automataframework/cloth"` in `extensions`. That is the way of the fixture `tests/fixtures/external-extension`, and it needs no change of `discover.ts`, so the extension has no special place. A folder inside `packages/extensions` would need a change of the key pattern (section 2), which is a special place.

- **The workspace.** `pnpm-workspace.yaml` says `packages/*` (*measured*), so the new folder is a package with no edit of that file.
- **Spec A.** Section 8.1 of Spec A counts 16 package folders after the refactor. With `cloth` there are 17. M5.0 publishes "the seven packages that npm does not have", and `cloth` is an eighth. Both lines of Spec A are amended when this spec is committed.
- **The examples.** `packages/examples-3d/package.json` gains `"@automataframework/cloth": "workspace:*"`. An example has no `node_modules` folder of its own for `discover` to read (*measured*), and it builds its looks by hand in `src/main.ts`. So `figure`, `pose` and `troupe` import the package and install its provider by hand, where they call `clothDraw` today. A made project has its own `node_modules`, and there the manifest line is enough.

```json
{
  "format": 1,
  "id": "cloth",
  "kind": "extension",
  "label": "Cloth and secondary motion",
  "version": "0.0.1",
  "framework": "0.0.1",
  "files": { "module": "./index.ts", "tools": "./tools.ts" },
  "offers": {
    "components": ["clothCollider", "clothSheet"],
    "nodes": ["cloth.sheet"],
    "shaders": ["cloth.sheet-step"],
    "commands": ["cloth-chains"]
  },
  "flags": [{ "id": "cloth:motion", "label": "Cloth and hair move", "default": true }],
  "monitors": [
    { "id": "cloth:step", "label": "Cloth step", "type": "graph", "unit": "millisecond" },
    { "id": "cloth:chains", "label": "Live chains", "type": "graph", "unit": "count" }
  ],
  "inspectorActions": [
    { "id": "chains", "label": "List spring chains", "tool": "cloth-chains", "on": "outfit3D" }
  ]
}
```

Revision 1 held a second button, "Hold this garment still", that set `motion` to `still`. It is dropped. An outfit is a list of garments, a garment has no such field, and a button sets a fixed path, so it cannot name the garment that an author looks at (*measured*, section 2). The flag `cloth:motion` and `lessMotion` hold a whole figure still, and a `clothSheet` holds one panel by its own numbers.

### 7.2 What `ExtensionManifest` gains

The three fields that the brief names are in the schema already (*measured*, section 2). M4A.1 adds nothing that breaks a manifest (Spec A, closed decision of A24).

| Addition | Why |
| --- | --- |
| `offers.deformers?: readonly string[]` | A tool lists the deformers that an extension registers, as it lists nodes and shaders. `forTarget` adds them to what a stripped extension owned. |
| Nothing for the unit of a monitor | `millisecond` and `count` are in `fieldUnits` already (*measured*, `packages/core/src/fields/field.ts:38-46`) |
| Nothing for `extensionTargets` | It works today. Section 7.6 proves it on this extension. |

### 7.3 The seam that the extension stands on

`simulateCloth` does two things today: flexion at a joint, and springs. They part.

- **Flexion stays the framework's own.** It is a correction that follows the pose, with no state. It moves to `packages/3d/src/figure-draw/deform/flexion.ts` as a built-in deformer before the skin (section 8.2), about 30 lines. A figure with no extension keeps its flexion, bit for bit.
- **Springs become a provider.**

  ```ts
  // packages/3d/src/figure-draw/deform/secondary.ts, exported from the root of `3d`
  /** Moves the spring rows of one figure for one drawn frame. Presentation only. */
  export type SecondaryMotion = {
    readonly id: string
    /** Writes three floats for each spring into `offsets`, in model space, relative to the skinned rest of the spring. */
    step(figure: SecondaryFigure, bones: BoneRows, tick: number, offsets: Float32Array): void
    release(figure: SecondaryFigure): void
  }
  export type SecondaryFigure = {
    readonly owner: number
    readonly springs: readonly Extract<FigureCloth['particles'][number], { kind: 'spring' }>[]
    readonly rig: Rig
    /** Chains that the `springBone` modifiers of the figure's animation name, by joint. */
    readonly chains: readonly { readonly joints: readonly string[]; readonly stiffness: number; readonly damping: number; readonly gravity: number }[]
    readonly colliders: readonly ClothCollider[]
  }
  export declare function setSecondaryMotion(engine: Engine, motion: SecondaryMotion | null): void
  ```

- With no provider every spring offset is 0, and hair and hems follow the skin rigidly. That is also what `strip` leaves.
- `figure-draw/submit.ts` calls the provider once for each figure and each drawn frame, with the tick of the frame, where it builds the joint rows today. The framework fills the offset rows itself from the provider and from the flexion deformer.
- The option `cloth` of `vintageLook` and `modernLook` is read until unit ad, so that the old solver and the extension can be shown side by side. With a provider set, the option is not asked. Unit ad takes the option away with `clothDraw`. In unit ab the three examples install the extension and no longer call `clothDraw`.
- A provider gets `SimulationView` things alone and no way to write state. The offsets are in no save and no hash.

### 7.4 Chains with `@pixiv/three-vrm-springbone` 3.7.0

D1 is locked. The unit installs `@pixiv/three-vrm-springbone` at exactly 3.7.0, MIT, and checks the integrity of the registry in the lockfile: `sha512-5mGQDK6IXj1OhWbG6bF6XgcTUUVwGcDMV3Czdp7AzkPQWMSycSx2/TSI4Qo5Of4UxOzfVjH0eSiOOdxWuc/GCA==` (*measured*, `npm view @pixiv/three-vrm-springbone@3.7.0 dist.integrity`, 2026-12-27). Its four type packages come at exactly 3.7.0. The unit reads the licence file of each of the five and adds five lines to `THIRD_PARTY_NOTICES.md`. `packages/cloth/package.json` is the only one that names them, and `tests/package-boundaries.test.ts` allows one importer, `packages/cloth/src/chains/springbone.ts`.

- **No second renderer.** The library imports from `three`, and the framework draws with `three/webgpu`. *Inferred:* both entries share one core file, and a bundler may still keep the WebGL renderer of the `three` entry. So the adapter imports only the classes of the core that the proxies need, and unit ab checks the built files: a 3D game with the extension holds one copy of the core of `three` and no byte of its WebGL renderer (K22).

- **The fit, proved first.** The library moves `Object3D` bones. The framework's rigs are flat rows. The adapter builds, for each chain, a line of plain `Object3D` proxies:
  - For a chain of springs: one proxy for each spring at its skinned rest place, parented by `parent`. After the update, the offset of a spring is the world place of its proxy less its skinned rest place.
  - For a chain of a `springBone` modifier: one proxy for each joint. After the update, the local rotation of each proxy goes into the drawn rows of the joint, through the deformer of section 8.2.
  The first commit of the unit does this for the hair of one default figure and shows it in motion, before the package is added to the lockfile.
- **Colliders.** A component `clothCollider` on any object, and on a joint of a figure by a socket:

  ```ts
  export type ClothCollider =
    | { shape: 'ball'; radius: number; offset3D?: Vector3D }
    | { shape: 'capsule'; radius: number; offset3D?: Vector3D; tail3D: Vector3D }
    | { shape: 'plane'; offset3D?: Vector3D; normal3D: Vector3D }
  ```

  They become the sphere, capsule and plane shapes of the library. A base figure gets capsules for its torso, arms and legs from `bodySupports` of section 4.2, so hair does not pass through a shoulder and no number is written for one figure.
- **The step.** `manager.update(secondsFromTicks(1))` once for each tick that passed since the last drawn frame, at most 8, and a reset beyond that, as `simulateCloth` does today. So the clock is the tick, a capture repeats byte for byte on one device, and a slow frame cannot blow a chain up.
- **Both backends.** The library runs on the processor and touches no GPU call. It is tested under WebGPU and under WebGL2 because the rows that it writes are drawn by both.
- **Monitors.** `monitor(simulation, 'cloth:step', milliseconds)` and `monitor(simulation, 'cloth:chains', count)` each drawn frame. The clock is injected.
- **Less motion.** With `lessMotion`, or with the flag `cloth:motion` off, gravity and wind stay and the stiffness is raised so that a chain settles within four ticks.
- **If the fit fails (K1):** `simulateCloth` moves into `packages/cloth/src/chains/own.ts` as the provider, unchanged but for its flexion branch. That is the "no" of Spec A section 8.6. It is a fallback inside the locked decision, and it is reported and not chosen silently.

### 7.5 The sheet: a Verlet compute pass in `three/tsl`

For a wide piece, a skirt or a flag, a component `clothSheet` names the garment's panel and its numbers: `columns`, `rows`, `stiffness`, `damping`, `wind` and which edge is pinned.

- **The node.** `cloth.sheet` is a `RenderNode` with `compute: 'optional'` and `when: (frame) => frame.quality !== 'low'`. Its step is one TSL compute function, `cloth.sheet-step`: Verlet integration, then four rounds of distance constraints, then the colliders of section 7.4 as a uniform array of at most 16. Places and old places are two storage buffers that swap. It needs no package.
- **Two colours, and what they cover.** The particles are coloured like a chessboard. A round moves the particles of one colour and reads only those of the other. That is free of races for the structural constraints alone, the four neighbours along the columns and the rows, because each of them has the other colour. The sheet of this spec has no other constraint. A shear constraint joins two particles of one colour across a diagonal, and a bend constraint joins two of one colour two places apart. A unit that adds either must colour by the parity of the column and of the row, which is four colours and four passes for each round, and its test must show that no particle is read and written in one pass.
- **What it writes.** The offset rows of the garment's springs, read back through a storage buffer that the figure's vertex stage samples. So the binding and the drawing stay as they are, and the processor reads nothing back.
- **The fallback.** On WebGL2 the graph skips the node with its reason, and at `low` the node's `when` is false. In both cases the same panel is moved by chains: one chain for each column, from the pinned edge down. `lowered` names it with `pass: 'cloth.sheet'`. No pass setting is added: the level and the backend come from the frame.
- **The clock.** The step runs once for each tick that passed, at most 4 in a frame, with the tick as its time. Wind comes from `atmosphere3D` through `globalUniforms`.
- **Limits.** At most 4 sheets of 32 by 32 in a frame. One more falls back to chains and is named in `lowered`.
- GPU arithmetic differs between devices. The sheet is presentation and enters no hash, so that is no fault (Spec A section 8.6, rule 3).

### 7.6 Strip, refuse and the proof of the extension system

- `extensionTargets: { "<target>": { "cloth": "strip" } }` builds the game with no byte of the extension or of the library, and every figure draws with rigid hair and hems. A `springBone` modifier in an `animation3D` file is no reference to the extension, so a strip does not fail on it.
- `"refuse"` stops the export with the line of `forTarget`.
- A test builds the 3D starter with the extension and without it. Without it, a search of the built files finds no byte of `@pixiv`. With it, the search finds no byte of the WebGL renderer of `three` and one copy of its core, and the size of the extension is in the unit's description.
- The one inspector action passes `inspectorProblems`, and `monitorProblems` finds both channels declared.

### 7.7 The old solver leaves (unit ad)

D11 is locked: the old solver is deleted. Before unit ad the outfits of the repository are recorded in motion with the extension, each figure walking, turning and stopping, in a strip of frames beside the same frames of `simulateCloth`. The design reviewer of `AGENTS.md` reviews that record. Then the unit merges provisionally, and the owner sees the record at the stop after M4B.

Everything that names the old solver leaves in the one unit (*measured*, section 2):

- `cloth/secondary.ts`, `cloth/draw.ts`, `cloth/particle.ts` and the two exports of `characters/draw`, with `packages/characters/tests/secondary.test.ts`.
- The option `cloth` of `vintageLook` and `modernLook`, with its lines in the API record.
- The four other tests of `characters` that step `simulateCloth`. The spring cases move to `packages/cloth/tests/`, and the flexion cases read the deformer of unit z.
- `packages/characters/README.md:206-231`, the part "Draw cloth in Vintage and Modern", which is written again for the extension.
- `docs/api/characters.md`, and `skills/author-a-character/SKILL.md` at the root. `bun scripts/sync-skills.ts` then writes the five copies: `packages/tools/skills/` and the four `SKILL.md` files under `packages/create-automata/template*/`, and `packages/tools/docs/api/characters.md`. No copy is edited by hand.

---

## 8. Public seams for character and damage extensions (A24)

All of this section is presentation unless a rule of the game reads it. Nothing here names a character, a wound or a product. M4B.8 proves outside this repository that it is enough.

### 8.1 `updateFigure`: buffers that change size, and masks

```ts
export type FigureMask = {
  /** One bit for each region id, 256 bits. A cleared bit hides every point of that region. Left out, all are shown. */
  readonly regions?: Uint32Array
  /** One byte for each point. 0 hides it. Left out, all are shown. */
  readonly points?: Uint8Array
}
export type FigureUpdate = /* the fields of today */ & {
  /** A part with another count of points, in place of the part at `part`. Its `kind` must be that of the old part. */
  replace?: FigurePart
  mask?: FigureMask
  /** The positions, and for a cloud the rotations and scales, are in model space already. The skin is not applied. */
  posed?: boolean
}
```

- **Resize.** `replace` is checked by the same function as a part of `registerFigure` (the checks of `api.ts:79-103` become `checkPart`). The GPU buffers of that part grow to the next power of two and are kept when a later part is smaller. So a figure that swaps between parts of similar size allocates once, and the GPU bytes are flat after the first swap. Programs are not rebuilt: a count is no part of a program key.
- **The mask on splats.** A splat is one point with a quad of its own. A masked splat collapses its quad to nothing in the vertex stage, so no fragment is drawn. That is exact for `regions` and for `points`.
- **The mask on a mesh.** A vertex can be hidden, a triangle cannot be told from its corners alone. So:
  - `regions`, where no triangle of the part has corners in two regions: every corner of a hidden triangle is hidden, and the vertex stage collapses it. `checkPart` works that out once for each part. The bakes of the framework are such parts, because a region is a garment.
  - `regions` on a part where a triangle straddles two regions, and every `points` mask: the vertex stage hands the mask on as a number from 0 to 1, and the fragment stage discards below one half. A triangle with one hidden corner is drawn up to the middle of its edges, with no stretched sliver and no hole.
  - The discard is one bit of the program key, so a figure with no such mask builds the programs of today.
- One shared TSL function `maskPoint` in `shaders/shared/mask.ts` gives both forms. The shadow pass, the `owner` picture and picking call it too, so a hidden region casts no shadow and cannot be picked. `regions` costs eight uniforms, and `points` is one byte for each point in a buffer of its own.
- **`layerMask` keeps its meaning,** the camera layer of the draw.
- A wrong length is a `RangeError` that names the figure and the field, as today.

### 8.2 Deformers before and after the skin

```ts
// packages/3d/src/figure-draw/deform/deformers.ts, exported from the root of `3d`
export type FigureDeformer = {
  readonly id: string
  readonly stage: 'beforeSkin' | 'afterSkin'
  /** Lower runs first. Equal numbers run in the order of `id`. */
  readonly order: number
  /** Once for each figure and each drawn frame, on the processor. */
  update?(frame: DeformFrame): void
  /** In the vertex stage, for a mesh and for splats alike. Returns the moved point. */
  node?(point: DeformPoint): DeformPoint
}
export type DeformFrame = {
  readonly figure: string
  readonly tick: number
  readonly lessMotion: boolean
  /** The drawn joints, 12 floats each. A deformer before the skin may write them. */
  readonly bones: Float32Array
  /** 128 rows of four floats. A vertex is bound to rows by the cloth binding. */
  readonly offsets: Float32Array
  /** Weights of the figure's morphs, by name. */
  readonly morphs: Record<string, number>
}
export type DeformPoint = { readonly position: Node<'vec3'>; readonly normal: Node<'vec3'>; readonly region: Node<'uint'> }
export declare function addFigureDeformer(engine: Engine, deformer: FigureDeformer): () => void
```

| Stage | Space | Carries |
| --- | --- | --- |
| `beforeSkin` | The rest pose | Morphs, corrective flexion at a joint, the drawn rows of `springBone` |
| `afterSkin` | Model space, posed | Springs for soft tissue and muscle, clearance at a contact, a sway |

- **Morphs.** A part may bring morph targets: `FigureMesh.morphs?: Readonly<Record<string, Float32Array>>`, each a list of position deltas. The framework's own deformer `morphs` adds them by `frame.morphs`, with at most eight live at once. `readGlb` reads the morph targets of a glTF mesh into it.
- **The framework's own deformers** are `morphs` and `flexion`. They use this seam and nothing else, so the seam is proved by the framework itself.
- **A posed cloud or mesh** skips both stages and the skin, by `posed: true` of section 8.1.
- A deformer with a `node` is part of the program key of the figures that it applies to, by its `id`. So a game with no deformer builds the programs of today, and `shaders.snap` proves it.
- The order is fixed by `order` and `id`, and a capture repeats.

### 8.3 Layered surface overlays

```ts
export type SurfaceOverlay = {
  readonly id: string
  /** RGBA in the UV space of the figure's atlas. Alpha is how much of the layer covers the surface. */
  readonly picture: TextureSource
  /** For each region id: how the layer changes the surface where it covers. Left out, colour alone. */
  readonly regions?: Readonly<Record<number, { roughness?: number; tint?: Colour; strength?: number }>>
}
/** At most four layers, drawn in the order given. `null` clears a layer. */
export declare function setFigureOverlay(owner: Owner, figure: string, layer: 0 | 1 | 2 | 3, overlay: SurfaceOverlay | null): void
/** Writes a rectangle of one layer's picture. */
export declare function paintFigureOverlay(owner: Owner, figure: string, layer: 0 | 1 | 2 | 3, at: { x: number; y: number; width: number; height: number }, bytes: Uint8Array): void
```

- One shared TSL function `layerOverlays` mixes the layers into colour, roughness and tint before the light, for both lights of a look. Wetness, mud, scorch, paint, wear and damage are all this one thing with other pictures and numbers.
- A layer is a picture of the atlas size or of a half or a quarter of it. `paintFigureOverlay` uploads a rectangle alone.
- **Splats (D10, locked).** A splat has no UV today. M4A.0p gives the splat writer and reader an optional field `_ATLAS_UV`, a `VEC2` of floats, written only when the baker hands it over (M4A.0 section 1.4). Unit f hands it over for every splat of a figure: the place in the atlas that its colour was sampled at. The digests move in f in any case, and f adds no field to the writer. Unit aa reads it. A cloud from outside that brings none takes the `regions` rows alone, with no picture.
- With no overlay the program is the program of today.

### 8.4 A wear and tear mask on a garment

```ts
/** `mask` is one byte for each texel of the garment's piece of the atlas. Above `threshold` the garment is not drawn there. */
export declare function wearGarment(owner: Owner, figure: string, layer: number, mask: { picture: TextureSource; threshold: number } | null): void
```

- Where the mask is above the threshold, the garment's fragment is discarded, with the Bayer threshold of `core/render/shaders/bayer.ts` at the edge so that a tear has no hard stair. For splats the same test fades the splat out.
- **The layer beneath shows cleanly, by the layer numbers of rule 1.** Rule 1 hides what a higher layer covers, and the builder keeps covered skin as the part `covered` (*measured*). A covered sample that is kept says which layer covers it in `_COVERED`, the second optional field of M4A.0p: one unsigned byte for each splat, where 0 means that nothing covers it, because layer 0 is the body and covers nothing. It is a vertex attribute beside `_ATLAS_UV` and no JSON, so the GPU reads it with the splat and a file of 20,000 splats holds no list of numbers as text. A garment of `outfit3D` may say `wears: true`. The baker then keeps the samples beneath it and hands the garment's layer over as their `_COVERED`, and they are masked off until `wearGarment` is called for that layer. A figure with no such garment has no `_COVERED` in its file. A garment without it costs no extra splat.
- The leak check counts a garment with `wears: true` as whole, so the gate does not fail on what a game tears later.

---

## 9. M4A.4: the photo camera and the headless compass

Both pull requests are ported by reading, not by merging. Their code sits on a tree that is gone (section 2), and each needed a second place to keep camera state.

### 9.1 The headless compass (`#405`)

```ts
// packages/core/src/requests/facing.ts, exported from the root of core
/** Where a view stands on the ground plane and where it looks. `degrees` runs clockwise from north. */
export type Facing = { readonly position2D: Vector2D; readonly degrees: number }
export declare function faceFrom(own: SimulationHost | Renderer, facing: Facing): void
export declare function takeFacing(own: SimulationHost): Facing | undefined

// packages/3d/src/camera-rig/rig.ts, exported from `3d/scene`
/** The facing of the rig's pose in this tick. Works with no renderer. */
export declare function cameraFacing3D(simulation: Simulation | SimulationView): Facing | undefined
```

- **The rig is the source (D14, locked).** `cameraFacing3D` reads `position3D` and `yaw` of the pose that `cameraRig3D` resolved. So the compass works in a headless run, and two machines agree. `#405` read the drawn shot of the stage, which a headless run does not have.
- `packages/3d/src/stage/listener.ts` hands it to the host with `faceFrom`, beside the listener of the sound, in the way of `listenFrom3D` (*measured*, `core/src/requests/sound-position-3d.ts`). A 2D view that turns may call `faceFrom` itself. `Facing` is no state of the simulation and enters no hash. `core/requests` is at 624 lines and reaches about 655 with `facing.ts`, a warning as today.
- The shell's host gains `facing(): Facing | undefined` in `packages/shell/src/api/make-host.ts`.
- `compassTurned` and `compassYaw` stay as they are.
- **The extension.** `packages/extensions/src/compass/compass.ts` and `schema.ts`, exported through the entry `goals` as `#405` did, with the descriptor `compass` (`needs: ['goals']`, `shows: { on: ['compass.turned'] }`, the HUD item `compass`, and the link check from an item to its `map`). `compassPlaces(facing, marks, { span, gap })`, `flatPlace` and `pinPlace` keep their signatures and results from `#405`. The tests of `#405`, CAM-53 to CAM-59, are ported with it.
- The 3D sound of `#405` is in the base already (*measured*, `core/src/requests/sound-position-3d.ts`, and `takeListener3D` in `shell/src/film/film.ts`). *Inferred:* its edits of the film and the mixdown came in with the same port. They are not ported again. The unit lists each file of `#405` with `ported`, `already in main` or `not needed`.
- It supplies data alone. The compass bar is a screen, and `AGENTS.md` asks for an approved mockup before it is built. D13 is locked: it is no part of M4A.4.

### 9.2 The photo camera (`#398`)

**One request stack.** Photo mode is a request on the stack that every camera uses.

```ts
// packages/3d/src/camera-content/requests.ts
export type CameraMode = 'orbit' | 'shoulder' | 'firstPerson' | 'rail' | 'fixed' | 'photo'
```

- `useCamera3D(simulation, { mode: 'photo', priority })` holds the pose that the rig had, as `fixed` does at a place. `releaseCamera3D` blends back. A sequence or a director with a higher priority still wins, so a cutscene is never broken by a photo, and there is no second stack.
- **The director.** Two actions, `photo.open` and `photo.close`, in a new file `packages/3d/src/camera-rig/photo.ts`. `extensions/sequence-content` is at 640 of 700 lines and is not touched.
  - `photo.open` takes the request and calls `pauseScene(simulation, id, true)` for each scene that runs (*measured*, `packages/core/src/scenes/scenes.ts:210`). `photo.close` releases the request and calls it with `false` for the scenes that `photo.open` paused.
  - A game's director decides when the actions are allowed by its own conditions, as for any action.
  - *Inferred, not run:* `core` has no command named pause, and Spec A section 2.9 means this function behind a recorded action. `paused` is a field of the scene in the state, so it is saved and hashed. The actions run from recorded input, so a replay opens and closes photo mode at the same ticks. The plan audit of M4A.4c reads how an action of a rule reaches the record, and K17 holds the fallback.
- `conflicting` treats `photo` like any other mode.

**The camera that flies is the renderer's.** The scenes are paused in photo mode, so no rule moves the rig (*inferred* from `updateScenes`, `scenes.ts:219-224`). The flight is presentation.

```ts
// packages/3d/src/cameras/photo/photo.ts, a new module, exported from `3d/scene`
export type PhotoCamera = {
  pose: CameraPose
  roll: number
  focusDistance: number
  focusStrength: number
  exposure: number
  filter: string
}
export type PhotoPush = { move: Vector2D; rise: number; look: Vector2D }
export declare function openPhotoCamera(rig: CameraRig): PhotoCamera
export declare function flyPhotoCamera(camera: PhotoCamera, push: PhotoPush, seconds: number, anchor3D: Vector3D, query: WorldQuery3D | null, settings: CameraSettings): PhotoCamera
export declare function setPhotoCamera(camera: PhotoCamera, patch: Partial<Omit<PhotoCamera, 'pose'>>): PhotoCamera
```

- `flyPhotoCamera` is the function of `#398` on the names of today: it turns by `look.stickSpeed`, moves by `photo.speed`, stays within `photo.radius` of the anchor, and stops at a wall with the sweep of `cameras/sweep.ts`, `shoulder.armRadius` and `shoulder.armMask`. Walls that the orbit camera fades still stop it, because the sweep asks the world and not the fades. `photo.radius` and `photo.speed` are in `cameras3D` already.
- `setPhotoCamera` clamps as `#398` did: roll from -90 to 90 degrees, field of view from 20 to 100, focus distance from 0.5 to 50 metres, focus strength from 0 to 1, exposure from -2 to 2 stops. An unknown filter name throws.
- While the rig's mode is `photo` and a photo camera is open, the stage draws its pose in place of the pose of `cameras/drawing/`, and sets `FrameView3D.photo` to true. Fades of walls are off in that frame. The clock of the flight is the frame clock, which is injected.
- The orbit camera that `#398` carried is in the base as `camera-modes/orbit.ts` and is not ported again.
- **Focus.** `focusDistance` and `focusStrength` are kept and clamped. Depth of field is M4B.6. Until then the trace of the look says `focus: omitted, depth of field arrives in M4B.6`, in the table of M4A.0q1, and nothing is drawn for it. That note is written in M4A.4d, so M4A.4c does not wait for M4A.0q1.

### 9.3 The photo filter is a `ScreenFilter`

`#398` held six colour tables in code and applied them on the processor. D12 is locked: one general filter, and the six looks as its settings.

```ts
// packages/core/src/render/filters/matrix.ts
const schema = z.strictObject({
  /** Three rows of red, green, blue and a constant. */
  rows: field(z.tuple([row, row, row]), { label: 'Colour matrix' }),
  exposure: field(z.number().min(-2).max(2).default(0), { label: 'Exposure', unit: 'stop' }),
})
export const colourMatrixFilter: ScreenFilter = { name: 'colourMatrix', space: 'scene', /* ... */ }
```

- Its shader is TSL: `colour * exp2(exposure)`, cut to 0 and 1, then the three rows.
- **Where it stands.** `colourMatrix` is a public scene filter, registered by M4A.4d and not reserved. A look may list it anywhere, and `filterSteps` keeps the order of the list (M4A.0 section 3.6). There is no fixed order of scene filters: M4A.0 Revision 2 dropped `sceneFilterOrder`, because a fixed order would reorder the lists of looks that exist.
- **The photo entry is the last scene filter.** While a photo camera is open, the stage appends one `FilterEntry` with the id `photo` and the name `colourMatrix` at the end of the look's list. So it runs after `grade`, `pixel` and `paletteSnap` where the look has them, and before every display filter, which `filterSteps` moves last. A photo filter then colours the finished picture of the game: `mono` is grey on every look, also on one that snaps to a palette. The audit of Revision 1 asked for a place between `grade` and `pixel`. That needs a rule of order which the parent no longer has, and before `paletteSnap` the six settings would be snapped back to the palette, so `mono` would not be grey. Section 14 records why.

- The six settings `none`, `mono`, `sepia`, `warm`, `cool` and `vivid` are files under `packages/3d/presets/filters/photo-<name>.json`, with the numbers of `#398`. A test holds each file equal to the table of `#398`, and compares the shader with `applyPhotoFilter3D` of `#398` on 1,000 seeded colours, within one step of eight bits.
- **The node `photo`.** The list of Modern names a pass `photo` that no node draws (*measured*). M4A.4d gives the name its node, for all three looks: the step of the appended entry is built once with the nodes of the look, in `filters/nodes.ts` of M4A.0l, as the node `photo` with `when: (frame) => frame.photo`. Its settings are uniforms that follow `camera.filter` and `camera.exposure`, so opening photo mode builds no node and no program. A frame with `photo` false skips the node, and so does `none` with no exposure, so that frame is the frame of the game.
- `renderGraph` in `modern/frame/graph.ts` does not change. The name stays in its list, and so does the condition of `fade` in lines 14 to 16: `fade` is listed when the tier is high or `photo` is off. *Inferred:* that list names passes and decides no order, which comes from what a node reads and writes. The first commit of M4A.4d proves it by the record of pass lists, which must not move.
- **Saving the picture** is the shell's `capture` of today. The photo screen, with its sliders and its share button, is not part of M4A.4 (D13, locked).

---

## 10. Units

### 10.1 Rules for every unit

- A unit is one pull request, green on its own: `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `bun scripts/check-line-budgets.ts` and `git diff --check`.
- **Line budgets.** No module of a `modules.json` goes over 700 lines, and a new one aims at 400 to 500 or fewer. A unit that would cross 700 splits the module first, in its own first commit. `packages/cloth` gets a `modules.json`. Every number of section 10.3 is from the base commit (section 2). M4A.0 moves some of them first, inside the ceilings of its section 10.5: `3d/stage` at most 688, `3d/draw` at most 690, `3d/figure-draw` at most 595 and `3d/shaders/shared` at most 500. So each unit runs the script before its first push, and its plan audit says the count that it starts from.
  - Three places are split or budgeted before a line is added: `tools/extensions` (700 of 700) in the first commit of unit d, `3d/stage` (676 at the base, at most 688 after M4A.0k) in the first commit of unit ab, or of M4A.4a or M4A.4c if one of them opens first, and the `public` folder of the 3D starter (661) by the budget of unit x.
  - A split is made only where the sum would pass 700. Units i and y also split, for `recipe` and `figure-draw`.
  - Where a unit adds new files to a module that would pass 500 with them, the new files start a module of their own and no old file moves. That is so for `bake/stretch`, `hair-cards`, `face`, `rig-fit`, `cameras/photo` and `tools/credits`.
  - No unit adds a line to the modules that section 2 lists as near the limit, but for the single calls that section 10.3 names.
- **Rendering units** also run `pnpm test:browser:3d` locally, build with `node scripts/preview.ts build <empty-output-directory>` from a clean checkout, serve it and play it in WebKit. They show what `AGENTS.md` asks of a 3D rendering change: a walk through several stations, a strip of a full turn of the camera, and moving and settled frames at equal poses, for `plain`, `vintage` and `modern` at `low`, `medium`, `high` and `ultra`.
- **The Mac gate.** Before a rendering unit merges, `pnpm test:browser:3d:webkit` passes on Apple WebKit on a Mac, with camera motion, the walkthrough and flat GPU bytes and listener counts checked on phone, tablet and desktop sizes in both orientations. The column below says which units are rendering units. Unit w draws no 3D picture, but it changes a Svelte screen, so its credits screen is checked on Apple WebKit at phone and tablet size in both orientations.
- **Review and merge (D9, locked).** It is the rule of M4A.0 section 1.3, for M4A.1 and M4A.4 alike. Every rendering unit shows its record to the design reviewer that `AGENTS.md` names before it merges, and does not merge on a failed review. The author of a unit never reviews its own pictures. Each picture is recorded as provisional. The owner sees every record in the one batch after M4B. A picture that the owner rejects there gets a fix unit, or its unit is reverted in the order of section 10.4. No unit waits for the owner before that stop.
- Shaders are TSL. No `.wgsl` or `.glsl` file is added. Every new program is in a new record, `tests/characterization/shaders-m4a-1.snap`.
- Clocks and seeds are arguments. A capture of any new effect repeats byte for byte on one device.
- **Two engines.** A unit whose result must be equal bits runs its test under `node` and under `bun`, and once in a WebKit page.
- A dependency is installed at its exact version, its licence file is read again, its line is added to `THIRD_PARTY_NOTICES.md`, and the architecture test names its one importer, all in the first commit of the unit. This spec adds two dependency edges, both locked: `fflate` 0.8.4 in `3d` (D4) and `@pixiv/three-vrm-springbone` 3.7.0 in `cloth` (D1). Any other is a new owner decision.
- Public types hold no `any`. `tests/declaration-types.test.ts` of M4A.0a holds that.
- No private name, character, look, palette, atlas or damage content enters the repository. No code of a non-commercial research repository is copied or ported. No raw archive of motion capture is committed. The checks `private-names` and `commit-authors` pass.
- Sizes: S is up to about 200 changed source lines, M up to about 600, L up to about 1,200. A unit that grows past L in its plan audit is split there.

### 10.2 The units, in order

| Unit | Needs | Size | Mac gate | Rollback |
| --- | --- | --- | --- | --- |
| **M4A.1a** `FolderFiles` in `core` | M4A.0p | S | No | Revert, after d |
| **M4A.1b** `3d/bake` with no Node | M4A.0p | M | No | Revert, after d |
| **M4A.1c** The entry `world-builder/pictures` | M4A.0p | S | No | Revert, after d |
| **M4A.1d** `characters` over `FolderFiles` | a, b, c | L | No | Revert, after e, o, p and z |
| **M4A.1e** Check poses, and the leak report at full size | d | M | No | Revert, after f |
| **M4A.1f** Rules 1 and 3: layers and seam colours | e, M4A.0p | L | Yes | Revert, after g. The old digests come back with it. |
| **M4A.1g** Rule 2: samples follow the stretch | f | M | Yes | Revert, after h and aa |
| **M4A.1h** The leak gate, and three outfits that no code names | g | M | Yes | Revert, after i |
| **M4A.1i** Bare and partial outfits | h | M | Yes | Revert, after k and aa |
| **M4A.1j** Convex supports: tops and bottoms | h | L | Yes | Revert, after k |
| **M4A.1k** Skirts, footwear and accessories | j, i | M | Yes | Revert, after l and n |
| **M4A.1l** The grip of a prop | k | S | Yes | Revert |
| **M4A.1m** Hair and lash cards | M4A.0o, h | M | Yes | Revert, after n |
| **M4A.1n** Hair at a collar and a hat | k, m | M | Yes | Revert |
| **M4A.1o** Faces: expressions, creases, gaze and iris | d, s | M | Yes | Revert |
| **M4A.1p** Mouth shapes from loudness | d | S | No | Revert |
| **M4A.1q** A cloud from outside | M4A.0j | M | Yes | Revert |
| **M4A.1r** The two spikes | Gate A | S | No | Delete the two reports |
| **M4A.1s** `lookAt`, `aim`, `boneConstraint`, `fabrikIK` and `splineIK` | r | M | No | Revert, after t |
| **M4A.1t** `fitPose` and the modifier `retarget` | s | M | No | Revert, after v |
| **M4A.1u** The BVH reader | b | M | No | Revert, after v |
| **M4A.1v** The clip import and its command | t, u, a | M | No | Revert, after x |
| **M4A.1w** Clip licences, notices and the credit in an export | v | M | Yes, for the credits screen | Revert, after x |
| **M4A.1x** The 100STYLE starter pack | w | M | Yes | Revert. The clips leave with it. |
| **M4A.1y** `updateFigure`: resize, masks and posed parts | M4A.0j | M | Yes | Revert, after z and aa |
| **M4A.1z** Deformers, morphs and flexion | y, d | M | Yes | Revert, after ab |
| **M4A.1aa** Surface overlays and the wear mask | y, f, g, i | M | Yes | Revert |
| **M4A.1ab** The cloth extension: chains and colliders | z, s, j | L | Yes | Revert, after ac |
| **M4A.1ac** The cloth sheet | ab | M | Yes | Revert, after ad |
| **M4A.1ad** The old solver leaves | ab, ac | S | Yes | Revert |
| **M4A.4a** `Facing` and the rig | Gate A | S | No | Revert, after b |
| **M4A.4b** The headless compass | M4A.4a | M | No | Revert |
| **M4A.4c** The photo request and the photo camera | Gate A | M | Yes | Revert, after d |
| **M4A.4d** The filter `colourMatrix` and the photo frame | M4A.4c, M4A.0l, M4A.0q1 | M | Yes | Revert |

There are **34 units**, as in Revision 1: 30 of M4A.1 (6 of size S, 20 of size M and 4 of size L) and 4 of M4A.4 (1 of size S and 3 of size M). 21 pass the Mac gate: 20 rendering units, and unit w for its screen.

Four lines of work may run side by side: a to q (characters), r to x (modifiers and clips), y to ad (seams and cloth), and M4A.4. The edges between the lines are in the table: o waits for s, z waits for d, aa waits for f, g and i, and ab waits for s and j. Three edges are new in Revision 2: aa needs g and i, k needs i, and z needs d. Two are relaxed: M4A.4a and M4A.4c need Gate A alone. Unit q needs no unit of the clip line, because it walks with a clip that its test makes by code.

### 10.3 Each unit

**M4A.1a, `FolderFiles` in `core` (S).**
- *Files:* new module `packages/core/src/files/` (`folder.ts`), `packages/core/modules.json`, `packages/core/src/index.ts`, `packages/tools/src/sync/files.ts` (keeps the export, loses the bodies), `packages/core/tests/features/files/folder.test.ts` (moved from `tools`), `tests/characterization/api.snap`, `docs/api/core.md`, `docs/api/tools.md` and their copies.
- *Checks:* the conformance suite of A-19 passes unchanged. `tests/consumers/packed.test.ts` passes, so a caller that imports `FolderFiles` from `tools` still compiles. `core` gains no `node:` import.
- *Line budget:* `core/files` starts at about 70 lines.

**M4A.1b, `3d/bake` with no Node (M).**
- *Files:* `packages/3d/src/bake/sha256.ts` (calls `assetDigest`), `bake/read.ts` (`unzlibSync`, the table of `crc32`, no `Buffer`), `bake-write/bake.ts:92`, `bake-write/write.ts:44-148`, new `bake/bytes.ts` (`joinBytes`), `packages/3d/src/bake.ts`, `packages/3d/package.json` and the lockfile (`fflate` 0.8.4), `packages/3d/tests/architecture.test.ts`, `tests/package-boundaries.test.ts:255-274` (a second allowed importer, `3d/src/bake/read.ts`), `THIRD_PARTY_NOTICES.md` (the "Used by" cell of `fflate`), new `packages/3d/tests/features/bake/sha256.test.ts`.
- *Checks:* section 3.2. No digest of `digests.snap` moves. The entry `3d/bake` loads in a WebKit page. A built starter holds no byte of `fflate` that it did not hold before.
- *Line budget:* `bake` is at 571 lines, a warning already, and stays near 580: `sha256.ts` stays a few lines over `assetDigest`, and `read.ts` trades one import for another and gains the table of `crc32`. `bake-write` is at 491. No split, and no second SHA-256.

**M4A.1c, the entry `world-builder/pictures` (S).**
- *Files:* new `packages/world-builder/src/pictures.ts`, `packages/world-builder/package.json` (`exports`), `picture-materials/palette.ts` split into `palette.ts` and `palette-file.ts`, new `pictures/read-png.ts` if `atlas.ts` needs one beyond `readRgba`, `packages/world-builder/tests/architecture.test.ts`, `docs/api/world-builder.md`.
- *Checks:* the entry loads in a page. The architecture test fails on a planted `node:fs` import in a file that the entry reaches.
- *Line budget:* `world-builder/pictures` is at 246 lines and `picture-materials` at 226. The entry file `src/pictures.ts` counts with the entries, at 48.

**M4A.1d, `characters` over `FolderFiles` (L).**
- *Files:* `packages/characters/src/recipe/files.ts`, `authoring/commands.ts`, `authoring/author.ts`, `figure-file/write.ts:17-90`, `base-figure/load.ts`, `template-validation/command.ts`, `recipe-files/palette.ts`, `texture-atlas/atlas.ts`, `template-validation/validate.ts`, `packages/characters/tests/architecture.test.ts`, `standalone.test.ts`, `author.test.ts`, `author-game.test.ts`, `load.test.ts`, new `tests/author.spec.ts` with its page, `packages/tools/src/extensions/` and `packages/tools/modules.json` (the split below), `packages/tools/src/extensions/configuration.ts`, `packages/tools/src/export/check.ts`, `packages/characters/README.md`, `docs/api/characters.md`, `docs/superpowers/features.md`.
- *Checks:* section 3.3. A search of `packages/characters/src` finds no `Buffer`, and every figure file is equal byte for byte. The printed lines of the six commands are equal before and after, by the tests of `packages/tools/tests/features/commands/`. Row F-9 of Spec A is done.
- *First commit, a move alone:* `tools/extensions` is at 700 of 700 lines, and this unit adds to `configuration.ts`. So `check.ts`, `inspector.ts` and `monitors.ts`, 271 lines, move into a new module `tools/extension-checks`. `extensions` falls to about 430 and has room for this unit and for `offers.deformers` of unit z. No export and no printed line changes.
- *Line budget:* `authoring` is at 438 and stays near it. `figure-file` is at 116. `recipe` is at 653 lines, a warning already. `recipe/files.ts`, 63 lines, belongs to the files of a recipe and moves into `recipe-files`, which goes from 209 to about 280, and `recipe` falls to about 590.
- *If it grows past L:* the commands and the loader part into two units, and the loader goes first.

**M4A.1e, check poses, and the leak report at full size (M).**
- *Files:* new module `packages/3d/src/check-poses/` (`limits.ts`, `poses.ts`), `packages/3d/modules.json`, `packages/3d/src/layer-leaks/pose.ts` (loses `bends`), `layer-leaks/find.ts`, `bake-write/bake.ts:79`, `packages/characters/src/authoring/author.ts:130`, `template-validation/validate.ts:98`, `packages/3d/src/bake.ts` (exports `checkPoses`), the leak tests of `packages/3d/tests/`.
- *Checks:* still a report that fails nothing. The cube, the sphere and the one splat of A-17d give their table. The report is equal in Node, in Bun and in a page. The time of the check for each figure of the repository is in the unit's description, with the picture size that the limit left.
- *Line budget:* `check-poses` starts at about 180 lines. `layer-leaks` is at 617 and falls to about 605 without `bends`. Unit h adds about 45 lines and leaves it near 650, a warning as today. No split.

**M4A.1f, rules 1 and 3 (L).**
- *Files:* `packages/3d/src/bake/sample.ts`, `bake/visibility.ts`, `bake-write/splats.ts`, `bake-write/write.ts` (hands `_ATLAS_UV` to the writer of M4A.0p), `packages/characters/src/outfit/outfit.ts`, `outfit/cover.ts`, `texture-atlas/atlas.ts`, `packages/3d/tests/features/bake/`, `packages/characters/tests/cover.test.ts` and `layers.ts`, `tests/characterization/digests.snap`, every built figure under `packages/examples-3d/*/built/` and `packages/base-figures/models/*.splat.glb`, `packages/base-figures/SOURCE.md`.
- *Checks:* a search of `packages/3d/src/bake`, `bake-write` and `packages/characters/src/outfit` for a quoted slot name finds none, and a new test runs that search. The red and blue test of rule 3. Bake time and splat count of each figure are inside the budget of A-01. Every outfit is shown in the check poses, before and after. The unit adds no field to the splat writer or reader: `_ATLAS_UV` is the optional field of M4A.0p, and a test finds no other attribute in any bake that M4A.0p does not know. If M4A.0p merged without the two fields, the unit stops and reports (K23).
- *Line budget:* `bake` is near 580 after unit b and reaches about 600, because the rules take slot cases out as they put layer cases in. `bake-write` is at 491 and stays near 500.
- *If it grows past L:* rule 3 becomes its own unit after rule 1, with its own re-bake.

**M4A.1g, rule 2 (M).**
- *Files:* `packages/3d/src/bake/sample.ts`, new module `packages/3d/src/bake/stretch/` (`stretch.ts`), `packages/3d/modules.json`, the digests and built figures again.
- *Line budget:* `bake/stretch` starts at about 90 lines, so `bake` stays near 600 and no file moves.
- *Checks:* a sleeve that bends at the elbow gets more samples at the elbow than at the cuff, and a garment that is bound to one joint gets an even share. The count of each figure is equal to `count`. No hole opens in any check pose that was closed before. The record of unit f is extended.

**M4A.1h, the gate (M).**
- *Files:* `packages/3d/src/layer-leaks/report.ts`, `bake-write/bake.ts`, `packages/characters/src/authoring/author.ts`, `template-validation/validate.ts`, three outfit fixtures under `packages/characters/tests/fixtures/outfits/` (four layers, a cape, a hood), `packages/characters/tests/template.test.ts`, `packages/tools/skills/` where a skill names the report, `docs/superpowers/features.md`.
- *Checks:* section 4.1. The first commit shows every committed figure clean. The attack tests fail a bake and name the pose, both garments and the place. Row F-21 of Spec A is done.

**M4A.1i, bare and partial outfits (M).**
- *Files:* `packages/characters/src/recipe/outfit.ts`, `recipe-files/validate.ts`, `outfit/outfit.ts`, `outfit/finish.ts`, `texture-atlas/skin.ts`, `packages/characters/tests/outfit.test.ts` and `palette.test.ts`.
- *Line budget:* `recipe` is at about 590 after unit d. The first commit moves `recipe/outfit.ts`, 233 lines, into a new module `recipe-outfit`, so `recipe` falls to about 360 and the patterns of units k and aa have room.
- *Checks:* section 4.1. A recipe of today bakes to equal bytes. The three new figures pass the gate.

**M4A.1j, convex supports: tops and bottoms (L).**
- *Files:* new module `packages/characters/src/garment-support/` (`support.ts`, `hull.ts`), `packages/characters/modules.json`, `garment-form/mannequin.ts`, `garment-cut/garment-fit.ts`, `cloth/tube.ts`, `garment-drape/fitting.ts`, `packages/characters/tests/clearance.test.ts` and `intersections.ts`, the digests and built figures.
- *Checks:* no vertex of a garment lies inside the body in any check pose, on all three templates, where `clearance.test.ts` checks ten poses today. The hull of a segment is equal in Node and in Bun. The unit shows every outfit before and after.
- *Line budget:* `garment-support` starts at about 300 lines. `cloth` stays at 469 until unit ad, which is under the warning.

**M4A.1k, skirts, footwear and accessories (M).**
- *Files:* new `garment-support/skirt.ts`, `footwear/last.ts`, `footwear/boot.ts`, `garment-sew/sling.ts`, `garment-sew/collar.ts`, `garment-sew/tailor.ts`, `recipe-outfit/outfit.ts` (the pattern of a skirt, a hat and a band), fixtures and digests.
- *Line budget:* `garment-sew` is at 473 lines and may pass 500, which is a warning. `footwear` is at 406. `recipe-outfit` is the module of unit i.
- *Checks:* a skirt clears both thighs in every check pose. A boot, a belt, a strap, a collar and a hat each fit the three templates with no number for one of them. Each new category passes the gate.

**M4A.1l, the grip of a prop (S).**
- *Files:* `packages/characters/src/motion/hands.ts`, new `motion/grip.ts`, `packages/characters/tests/motion.test.ts`, one fixture prop.
- *Checks:* for a ball, a rod and a box, each finger pad lies within 2 millimetres of the prop's support and none is inside it. The pose is equal in Node and in Bun.
- *Line budget:* `motion` is at 446 lines and reaches about 500 with `grip.ts`.

**M4A.1m, hair and lash cards (M).**
- *Files:* `packages/characters/src/hair/hair-build.ts`, `hair/scalp.ts`, new module `packages/characters/src/hair-cards/` (`lashes.ts`), `packages/characters/modules.json`, `figure-file/write.ts`, `packages/3d/src/figure-draw/api.ts` (`FigureMesh.afterFinish`), `figure-draw/figures.ts` and `submit.ts` (one draw for each layer, and a late part into the late list), new module `packages/3d/src/shaders/figure-surface/` (`cards.ts`), `packages/3d/modules.json`, the figure shaders of both looks, `packages/characters/tests/hair.test.ts`, the digests and built figures.
- *Checks:* a browser test turns the camera once round a head in 120 frames, and the order of the card draws is equal in every frame. A second test stands two heads one behind the other and turns the camera round both: in every frame each late draw of the far head comes before every late draw of the near one, and the layers of each head come from the inside out. With the late layers taken away, the shadow, the outline, the `owner` picture and the pick of the head are equal to those with them, because layer 0 is solid. A card seen edge on has an alpha below 0.05. A wisp in front of an outlined head shows the outline through its soft edge and has none of its own. A frame with no late part skips `late-cards`, as M4A.0 fixed. GPU bytes are flat.
- *Line budget:* `hair` is at 448 lines and reaches about 480 with the layer numbers. No split: `lashes.ts` starts a module `hair-cards`, about 90 lines, and no file moves. `figure-draw` is at 570 and gains about 20. If unit y has merged, those lines go into `figure-draw/parts`. `3d/draw` is at 680 and gains none: the late list is that of M4A.0o.

**M4A.1n, hair at a collar and a hat (M).**
- *Files:* `packages/characters/src/hair/hair-build.ts`, `garment-sew/collar.ts`, `garment-support/support.ts`, `packages/characters/tests/collar.test.ts` and `hair.test.ts`, digests.
- *Checks:* no card passes through a collar or a hat in any check pose. Hair under a hat ends at its brim. The gate passes with hair as the outermost layer.

**M4A.1o, faces (M).**
- *Files:* `packages/characters/src/motion/expression.ts`, `motion/face.ts`, new module `packages/characters/src/face/` (`gaze.ts`, `creases.ts`), `packages/characters/modules.json`, `packages/characters/src/index.ts`, `packages/characters/tests/expression.test.ts`, `packages/examples-3d/figure`.
- *Checks:* each of the seven expressions on the three templates, in stills at phone and desktop size. An iris never leaves its lid opening over 1,000 seeded targets. A pose with a gaze is saved and replayed to equal hashes. `neutral` with no gaze draws the face of today, byte for byte.
- *Line budget:* `motion` is at 446 lines, and `expression.ts` and `face.ts` grow by about 40. No split: `gaze.ts` and `creases.ts` start a module `face`, about 170 lines, and no file moves.

**M4A.1p, mouth shapes from loudness (S).**
- *Files:* `packages/characters/src/motion/mouth.ts`, new `packages/tools/src/commands/` entry for `sound mouth`, `packages/characters/tests/mouth.test.ts`, one short WAV fixture made by code.
- *Checks:* silence gives `closed` alone. A tone that rises gives `closed`, `narrow`, `open`, `wide` in that order. The cues are equal in Node and in Bun. Row F-11 of Spec A is done.
- *Line budget:* `tools/commands` is at 507 lines and reaches about 540, a warning as today.

**M4A.1q, a cloud from outside (M).**
- *Files:* new module `packages/3d/src/skinned-cloud/` (`read.ts`), `packages/3d/modules.json`, `packages/3d/src/scene.ts`, a new test beside the splat tests of `packages/3d/tests/`, one fixture cloud made by code and one made by other software, `packages/examples-3d/seams`.
- *Line budget:* `models` is at 527 lines, so the reader is a module of its own, of about 120 lines.
- *Checks:* the table of section 4.4. A file that is no glTF with `KHR_gaussian_splatting` is refused by name. The fixture registers through `registerFigure`, walks with a walk clip that the test makes by code, and passes the pan test and the pull-back test of M4A.0h and M4A.0j. A search finds one call path from a cloud to the GPU.

**M4A.1r, the two spikes (S).**
- *Files:* new `docs/superpowers/audits/m4a-1-spikes/fabrik.md` and `retarget.md`. The probe code lives on a branch that is not merged, and installs from a throwaway folder.
- *Checks:* each report has the three hashes, the size of the adapter that the candidate would need, and a yes or a no.

**M4A.1s, five solvers (M).**
- *Files:* new module `packages/3d/src/animation/solvers/` (`turn.ts`, `constraint.ts`, `fabrik.ts`, `spline.ts`, `table.ts`), `packages/3d/modules.json`, `packages/3d/src/animation/modifiers.ts`, `packages/tools/src/check-game/animation.ts`, `packages/3d/tests/features/animation/`, `packages/examples-3d/pose`.
- *Checks:* section 6.2. A head turns to a moving subject and stops at `maxDegrees`. A chain of six joints reaches a target inside its length within a millimetre and points at one outside it. A tail lies along a `path3D`. A file of A-28a with `twoBoneIK` alone replays to its recorded hash.
- *Line budget:* `animation/solvers` starts at about 320 lines.

**M4A.1t, `fitPose` and `retarget` (M).**
- *Files:* new module `packages/3d/src/rig-fit/` (`fit.ts`), `packages/3d/modules.json`, `packages/3d/src/scene.ts`, `animation/solvers/retarget.ts` and `table.ts`, `packages/tools/src/check-game/animation.ts`, new `packages/3d/tests/features/rig/fit.test.ts`.
- *Checks:* a pose moved from one default template to the other and back differs from itself by less than a tenth of a degree at every mapped joint. A capture that rests with its arms out lands on a template that rests with its arms down with the hands at the hips. Hashes over 1,000 seeded poses are equal in Node, in Bun and in a WebKit page. A replay with a `retarget` modifier gives its recorded state hash.
- *Line budget:* `rig` is at 452 lines. The fit is a module of its own, of about 160 lines, because the modifier of `3d` and the importer of `world-builder` both read it.

**M4A.1u, the BVH reader (M).**
- *Files:* new module `packages/world-builder/src/clip-import/` (`bvh.ts`), `packages/world-builder/modules.json`, `packages/world-builder/tests/clip-import/bvh.test.ts`, fixtures made by code.
- *Checks:* every channel order of three rotations. `End Site`. A file with a broken count of numbers names its line. Carriage returns and tabs. The reader keeps no state between files.

**M4A.1v, the clip import and its command (M).**
- *Files:* new `clip-import/fit.ts`, `write.ts` and `command.ts`, `packages/world-builder/src/commands/commands.ts`, `packages/world-builder/tests/clip-import/`, `packages/world-builder/tests/architecture.test.ts` (no `Math` but `sqrt`, `floor` and `round` in the module, and no `node:` import), new `skills/import-a-clip/SKILL.md` at the root, with its copies written by `bun scripts/sync-skills.ts`, `docs/guides/`.
- *Checks:* section 5.1. The three-engine test. Two runs give equal bytes. A walk fixture plays through `playClip3D` on both default templates with the feet within 3 centimetres of the ground at every contact. A wrong licence is refused, and so is a CC-BY credit with no `changes` or no `licenceUrl`.
- *Line budget:* `clip-import` reaches about 450 lines.

**M4A.1w, clip licences, notices and the credit in an export (M).**
- *Files:* `tests/licences.test.ts`, `THIRD_PARTY_NOTICES.md`, new module `packages/tools/src/credits/` (`credits.ts`, `check.ts`), `packages/tools/modules.json`, `packages/tools/src/targets/build.ts` and `package.ts`, one call in `packages/tools/src/export/` and one in `packages/tools/src/project/check.ts`, the manifest schema in `packages/core/src/kinds/manifest.ts`, `packages/shell/src/credits/Credits.svelte`, the six message files of the shell (`creditsAttributions`), `tests/open-boundary.test.ts` if its licence table lists files, `CHANGELOG.md`.
- *Checks:* section 5.3. The test is green with no clip in the repository, and red for each planted fault, a row with no `changes` and a row with no `licenceUrl` among them. The exported notices hold, for a CC-BY clip, the title, the authors, the source, the licence with its address and the changes. The credits screen is checked at phone, tablet and desktop size in both orientations, in one language written from right to left.
- *Mac gate:* the credits screen with one, with twelve and with no attribution line, on Apple WebKit at phone and tablet size in both orientations. The lines wrap, scroll and take the focus of a gamepad.
- *Line budget:* `tools/credits` starts at about 130 lines. `core/kinds` goes from 638 to about 642 and `shell/credits` from 206 to about 230. `tools/export` (575) and `tools/check-game` (665) gain no file.

**M4A.1x, the 100STYLE starter pack (M).**
- *Files:* `packages/base-figures/clips/` as section 5.2 lists, `packages/base-figures/package.json`, `README.md`, `tests/gate.test.ts`, new `scripts/import-clips.ts`, `packages/create-automata/template-3d/figure.js` and `public/automata.json`, `packages/examples-3d/figure`, `THIRD_PARTY_NOTICES.md` (the section of the dataset).
- *Checks:* before the first clip is committed, the licence is read at its source and `SOURCE.md` holds the date, the licence with its address, the authors and the title (D6). The licence test of unit w passes on the pack. Running the script again on the same archive gives equal bytes. Both default figures walk and run a route, with a blend from walk to run by `speed`, shown as moving frames. The pack is inside its budget. No raw file is in the commit.
- *Line budget:* the `public` folder of the 3D starter is at 661 of 700 lines. The starter lists the walk, the run and their blend, at most 32 lines, and ends at about 693 (section 5.2). `bun scripts/check-line-budgets.ts` is run before the first push.

**M4A.1y, `updateFigure`: resize, masks and posed parts (M).**
- *Files:* `packages/3d/src/figure-draw/api.ts`, new `figure-draw/parts/mask.ts`, `figure-draw/prepare.ts`, `figure-draw/render/geometry.ts` and `cache.ts`, new `packages/3d/src/shaders/shared/mask.ts`, the figure and splat shaders of the three looks, `packages/3d/src/picking/`, `packages/3d/tests/features/figure-draw/`, `packages/examples-3d/seams`.
- *Checks:* a part swapped 100 times between two sizes leaves the GPU bytes flat after the second swap and builds no program. A masked region casts no shadow and cannot be picked. A mask on splats and a mask on a mesh hide the same region of one figure. A mask of regions on a baked mesh builds no new program. A mask of points across a triangle of a mesh cuts it at the middle of its edges, with no sliver, and its shadow follows the cut. A posed part ignores the rig. Every frame of the record with no mask is equal byte for byte.
- *Line budget:* `figure-draw` is at 570 lines at the base and at most 595 after M4A.0, a warning already, and would pass 700. The first commit moves `api.ts`, 140 lines, into a new module `figure-draw/parts` as `register.ts` and `update.ts`, so `figure-draw` falls to about 455, and `parts` starts at about 135 and reaches about 260. `shaders/shared` goes from 449 to about 490 with `mask.ts`.

**M4A.1z, deformers, morphs and flexion (M).**
- *Files:* new module `packages/3d/src/figure-draw/deform/` (`deformers.ts`, `flexion.ts`, `morphs.ts`), `packages/3d/modules.json`, `figure-draw/submit.ts`, `packages/3d/src/models/model.ts` (morph targets), the figure and splat shaders, `packages/3d/src/index.ts`, `packages/tools/src/extensions/manifest.ts` and `target.ts` (`offers.deformers`), `tests/fixtures/external-extension/` (one deformer), `packages/3d/tests/features/figure-draw/deformers.test.ts`.
- *Line budget:* `figure-draw/deform` starts at about 220 lines, and reaches about 420 with the files of units aa and ab. `models` goes from 527 to about 560. `tools/extensions` is at about 430 after the split of unit d, which is why this unit waits for d.
- *Checks:* a figure with flexion draws the bytes of today with `clothDraw` gone from that path. Two deformers run in the order of `order`, then `id`. A deformer from the fixture extension bends an arm, for a mesh and for splats alike, and stripping the fixture removes it. A game with no deformer has the programs of today in the shader record.

**M4A.1aa, surface overlays and the wear mask (M).**
- *Files:* new `packages/3d/src/figure-draw/deform/overlays.ts`, new `packages/3d/src/shaders/figure-surface/overlays.ts`, the figure and splat shaders, `packages/characters/src/recipe-outfit/outfit.ts` (`wears`), `packages/3d/src/bake/sample.ts` and `bake-write/splats.ts` (keep the covered samples of such a garment and hand its layer over as `_COVERED`), `packages/examples-3d/seams`.
- *Checks:* four layers mix in their order under both lights. A rectangle that is painted changes those texels alone. A garment with a hole in its wear mask shows the layer beneath with no leak of a third layer, on a mesh and on splats. An outfit with no garment that says `wears` bakes to the bytes that it had before this unit. Two captures are equal.
- *Line budget:* `overlays.ts` goes into the module `shaders/figure-surface`, which holds `cards.ts` of unit m. Whichever of the two units merges first adds the module to `modules.json`. `recipe-outfit` is the module of unit i, and the bytes that the check compares are those of unit g, which is why this unit waits for both.

**M4A.1ab, the cloth extension (L).**
- *Files:* new package `packages/cloth/` (`package.json`, `extension.json`, `modules.json`, `index.ts`, `tools.ts`, `src/chains/springbone.ts`, `src/chains/proxies.ts`, `src/colliders.ts`, `src/monitors.ts`, `README.md`, `tests/`), new `packages/3d/src/figure-draw/deform/secondary.ts`, `figure-draw/submit.ts`, `packages/3d/src/stage/` and `packages/3d/modules.json` (the split below), the lockfile, `THIRD_PARTY_NOTICES.md`, `tests/package-boundaries.test.ts`, `tests/licences.test.ts` (the package list), `packages/examples-3d/package.json` (`@automataframework/cloth`), `packages/examples-3d/figure/src/main.ts` and `tests/figure.spec.ts`, `pose/src/play.ts`, `troupe/src/main.ts`, `docs/guides/writing-an-extension.md`, `docs/superpowers/features.md`. `pnpm-workspace.yaml` is not edited.
- *First commit, a move alone:* `3d/stage` is at 676 of 700 lines, and at most 688 after M4A.0k. This unit, M4A.4a, M4A.4c and M4A.4d all add to it. So `stage/view.ts` and `stage/listener.ts`, 262 lines, move into a new module `stage/frame`, and `stage` falls to about 415. If M4A.4a or M4A.4c opens before this unit merges, it carries the same commit, and the later units drop it. Section 14 asks M4A.0s to take the move instead, which would settle the order.
- *Checks:* sections 7.3, 7.4 and 7.6. The lockfile holds the integrity of section 7.4 for 3.7.0. Hair swings and settles after a turn and does not pass through a shoulder, a ball, a capsule or a plane, under WebGPU and under WebGL2. Two captures at one tick are equal. A state hash of a game is equal with the extension and without it. The step of one figure on a reference phone is in the unit's description, in milliseconds, from `develop.monitors`. The size of one 3D game with the extension and without it is measured, as Spec A section 8.6 asks, and the build with it holds one copy of the core of `three` and no byte of its WebGL renderer.
- *Line budget:* each module of `packages/cloth` is under 400 lines.

**M4A.1ac, the cloth sheet (M).**
- *Files:* new `packages/cloth/src/sheet/node.ts`, `step.ts` and `fallback.ts`, `packages/cloth/extension.json`, `packages/cloth/tests/`, `packages/3d/src/figure-draw/render/pass.ts` (reads the storage buffer of offsets), one fixture skirt and one flag.
- *Checks:* a skirt swings on WebGPU at `medium` and hangs on chains on WebGL2 and at `low`, with `lowered` naming it. No vertex of the sheet is inside a collider after a step. GPU bytes are flat over 600 frames. A fifth sheet falls back and is named. The time of the node on a reference phone is reported.

**M4A.1ad, the old solver leaves (S).**
- *Files:* `packages/characters/src/cloth/secondary.ts`, `draw.ts` and `particle.ts` (deleted), `packages/characters/src/draw.ts`, `packages/characters/tests/secondary.test.ts` (deleted), `packages/characters/tests/cloth.test.ts`, `cover.test.ts`, `collar.test.ts` and `flexion.test.ts`, `tests/architecture.test.ts` of `characters` (the set `draw`), `packages/3d/src/vintage/settings/settings.ts:67` and `modern/materials/settings.ts:41` (the option `cloth`), `tests/characterization/api.snap`, `packages/characters/README.md:206-231`, `docs/api/characters.md` and `docs/api/3d.md`, `skills/author-a-character/SKILL.md`, and what `bun scripts/sync-skills.ts` writes from them: `packages/tools/skills/author-a-character/SKILL.md`, the four `SKILL.md` copies under `packages/create-automata/template/` and `template-3d/` (`.agents/skills` and `.claude/skills`), and `packages/tools/docs/api/`. `CHANGELOG.md`.
- *Checks:* the design reviewer has passed the motion record of section 7.7. `pnpm knip` finds no unused export. A search of `packages`, `skills`, `docs/api` and `docs/guides` for `simulateCloth` and `clothDraw` finds nothing, and the only hits in the repository are the change log and the dated specs and audits. `bun scripts/sync-skills.ts` leaves no difference. `characters/cloth` falls from 469 lines by the three files.

**M4A.4a, `Facing` and the rig (S).**
- *Files:* new `packages/core/src/requests/facing.ts`, `packages/core/src/index.ts`, `packages/3d/src/camera-rig/rig.ts`, `packages/3d/src/scene.ts`, `packages/3d/src/stage/listener.ts`, `packages/shell/src/api/make-host.ts`, tests beside each.
- *Checks:* `cameraFacing3D` gives north for a camera that looks along negative z, and east after a quarter turn to the right. It answers in a run with no renderer. A state hash is equal before and after the unit.
- *Line budget:* `core/requests` goes from 624 to about 655, a warning as today. `stage/listener.ts` gains about 8 lines. `3d/stage` may stand at 688 after M4A.0k, so this unit carries the move that unit ab names as its own first commit if ab has not merged. `camera-rig` is at 452.

**M4A.4b, the headless compass (M).**
- *Files:* new module `packages/extensions/src/compass/` (`compass.ts`, `schema.ts`), `packages/extensions/modules.json`, `packages/extensions/src/entries/goals.ts` and `catalog.ts`, `packages/extensions/tests/features/compass/`, `packages/extensions/tests/architecture.test.ts`, `packages/tools/tests/features/check/`, `packages/extensions/README.md`, `docs/superpowers/features.md`, `docs/superpowers/roadmap-details.md` (row `17-compass`).
- *Checks:* CAM-53 to CAM-59 of `#405`. Marks nearer than `gap` share a place and count in `more`. A HUD item that names a missing map is a problem with its line. The unit closes `#405` with a link, and lists each of its 42 files as `ported`, `already in main` or `not needed`.
- *Line budget:* `compass` starts at about 110 lines.

**M4A.4c, the photo request and the photo camera (M).**
- *Files:* `packages/3d/src/camera-content/requests.ts`, `camera-rig/drive.ts` and `rig.ts`, new `camera-rig/photo.ts` (the two actions), new module `packages/3d/src/cameras/photo/` (`photo.ts`), `packages/3d/modules.json`, `packages/3d/src/scene.ts`, `packages/3d/src/stage/frame/view.ts`, `packages/3d/tests/features/cameras/photo.test.ts`, the fixture `packages/3d/tests/fixtures/orbit-room/` ported from `#398`.
- *Checks:* the tests of `#398`: 1,000 seeded pushes at the edge of the sphere never leave it, and 1,000 in the room never pass a wall, a faded wall among them. A sequence with a higher priority takes the camera from a photo and hands it back. A replay opens and closes photo mode at equal ticks, and its hashes are equal with the flight and without it. `FrameView3D.photo` is true in those frames alone.
- *Line budget:* `cameras` is at 523 lines and gains none. No split: `photo.ts` starts a module `cameras/photo`, about 130 lines, and imports the sweep from `cameras`. `camera-content` is at 564 and gains one word. `camera-rig` goes from 452 to about 510. `extensions/sequence-content` (640) is not touched. If neither unit ab nor M4A.4a has merged, the first commit of this unit is the move of `3d/stage` that ab names.

**M4A.4d, the filter `colourMatrix` and the photo frame (M).**
- *Files:* new `packages/core/src/render/filters/matrix.ts`, `packages/core/src/render/filters/filters.ts` (registers `colourMatrix`), new `packages/core/src/render/shaders/colour-matrix.ts`, six files under `packages/3d/presets/filters/`, new `packages/3d/src/filters/photo.ts` (the appended entry and its node `photo`), `packages/3d/src/filters/nodes.ts`, `packages/3d/src/stage/frame/view.ts`, `packages/3d/src/look/notes.ts` (the focus note), `docs/superpowers/roadmap-details.md` (row `18a`), `docs/superpowers/features.md`. `packages/3d/src/modern/frame/graph.ts` is not changed.
- *Checks:* section 9.3. A look with no `colourMatrix` has the programs and the bytes of today. The record of pass lists does not move, with `fade` and `photo` listed as today. A frame with `photo` false skips the node, and opening photo mode builds no program. The photo entry is the last scene filter of the list and stands before every display filter. `mono` is grey on a look that snaps to a palette. A look that lists `colourMatrix` itself keeps it where the list has it. Each of the six settings is shown under `plain`, `vintage` and `modern`. A capture in photo mode has the filter in it. The unit closes `#398` with a link, and lists each of its 25 files.
- *Line budget:* `core/render/filters` goes from 243 to about 300, `core/render/shaders` from 393 to about 425 and `3d/filters` from at most 60 after M4A.0l to about 110.

### 10.4 Rollback order

Units are reverted in the reverse order of their merge. Six chains must be unwound from their end:

1. d, then a, b and c, for the move off Node.
2. i, h, g, f, e, for the bakers. A revert of f or g brings the old digests and the old built figures back in the same commit. Units k and aa are reverted before i, and aa before g and f.
3. n, l, k, j, and m before n, for garments and hair.
4. x, w, v, then u and t, then s, for clips and modifiers. A revert of x removes every clip and the section of the dataset from the notices in one commit.
5. ad, ac, ab, then aa and z, then y, for the seams and the cloth. A revert of ad brings `simulateCloth`, `clothDraw` and the option `cloth` of the looks back, with the README, the skill and its copies. The examples keep the extension, which unit ab gave them. A revert of ab removes the package and its five dependencies from the lockfile, and the three examples call `clothDraw` again. The move of `3d/stage` is a commit of its own and stays if M4A.4 has built on it.
6. M4A.4d, then c. M4A.4b, then a.

Units o, p, q and r can each be reverted alone.

---

## 11. Verification commands

```sh
pnpm install --frozen-lockfile
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts
git diff --check

# A rendering unit
pnpm test:browser:3d
node scripts/preview.ts build "$(mktemp -d)"        # from a clean checkout, then serve it and play it in WebKit
pnpm test:browser:3d:webkit                          # on a Mac with Apple WebKit, before the merge

# Single checks that this spec names
bun test tests/licences.test.ts tests/package-boundaries.test.ts tests/open-boundary.test.ts tests/declaration-types.test.ts
bun test packages/characters/tests/architecture.test.ts packages/characters/tests/standalone.test.ts
bun test packages/world-builder/tests/architecture.test.ts packages/world-builder/tests/clip-import
bun test packages/3d/tests/architecture.test.ts packages/3d/tests/features
node packages/world-builder/tests/clip-import/engines.ts && bun packages/world-builder/tests/clip-import/engines.ts   # new in M4A.1v: V8, then JavaScriptCore, one hash each
npm view @pixiv/three-vrm-springbone@3.7.0 version license dist.integrity dependencies   # 3.7.0, MIT, sha512-5mGQDK6I...Wuc/GCA==, four packages at 3.7.0 on 2026-12-27
bun scripts/sync-skills.ts && git diff --exit-code -- packages/tools/skills packages/tools/docs packages/create-automata   # the copies of a skill are written, never edited
git grep -n -E "sha256|createHash" -- packages/3d/src                                                                  # one line after M4A.1b: bakeDigest over assetDigest
git grep -n -E "from 'node:|\bBuffer\b" -- packages/characters/src packages/3d/src/bake packages/3d/src/bake-write   # nothing after M4A.1d, `figure-file/write.ts` among them
git grep -n -E "'(shirt|strap|coat|legs|waist)'" -- packages/3d/src packages/characters/src/outfit                     # nothing after M4A.1f
git ls-files | grep -i -E '\.(bvh|fbx|c3d|npz)$'                                                                       # nothing, ever
git grep -n -E "simulateCloth|clothDraw" -- packages skills docs/api docs/guides                                       # nothing after M4A.1ad
```

---

## 12. Risks and open decisions

### 12.1 Risks

| # | Risk | Likely | Cost | Fallback | How it is checked |
| --- | --- | --- | --- | --- | --- |
| K1 | The library's `Object3D` bones do not fit flat joint rows without a cost that a phone feels. | Medium | High | Fewer proxies: one chain for each lock of hair in place of each spring. Then the fallback of section 7.4, with `simulateCloth` as the provider inside the extension. | The first commit of M4A.1ab, and its milliseconds on a phone |
| K2 | Springs as offsets cannot turn a card, so long hair looks stretched. | Medium | Medium | D16: chains become real joints, which costs joints of the 128 and moves bakes. | The motion record of section 7.7 |
| K3 | About 90 check poses make the leak check or the stretch pass slower than its limit. | High | Medium | Pictures shrink, as Spec A says. Then the stretch pass reads one pose for each end of each limit of the joints that a garment is bound to, and no other. | The times of M4A.1e |
| K4 | General rules give worse pictures than the numbers for `shirt`, `coat` and `strap` that they replace. | High | Medium | The factor of rule 2 and the band share of rule 1 are tuned for all outfits at once. No number for one outfit comes back. If the owner refuses the pictures, the unit stays open. | The before and after record of f and g |
| K5 | The splat count or the bake time leaves the budget. | Medium | Medium | A lower cap of the stretch factor. `wears` is off by default. | The table of counts and times in f and g |
| K6 | The gate fails an outfit of the repository that the owner has approved. | Medium | Medium | The outfit is fixed in f or g, by its layers. The limit is not raised for it. | The first commit of M4A.1h |
| K7 | `assetDigest` or `fflate` gives a digest that differs from today's. | Low | High | Neither can, by their definitions, and `assetDigest` already checks assets in the base. If a test still fails, the unit stops, and `3d/bake` keeps Node behind a second entry. | `sha256.test.ts`, `digests.snap` |
| K8 | Authoring through an asynchronous folder leaves a manifest that lists a figure whose file was not written, when a run stops between two writes. | Medium | Medium | The model and the figure file are written first and the manifest last, as today. A journal over several files is the one of A-19. | The stop test with `memoryFolder().stopAfter` |
| K9 | The fit gives feet that slide or knees that turn in, on a template with other proportions. | High | Medium | `root: 'inPlace'` for locomotion. Foot planting stays `twoBoneIK` at run time, as A25 says. A foot lock in the importer is a later unit. | The foot test of M4A.1v, and the moving frames of M4A.1x |
| K10 | The importer's bytes differ between engines. | Low | High | A search forbids every `Math` function but `sqrt`, `floor` and `round`. If bytes still differ, the committed pack is the truth and the difference is a bug that blocks the unit. | The three-engine test |
| K11 | The licence of the dataset is not what Spec A says, or asks for more than a credit. | Low | High | The unit stops before the first clip is committed. Another dataset under CC0 is looked for, as A25 says. | Reading the source in M4A.1x |
| K12 | The pack is heavier than its budget. | Medium | Low | 30 frames a second. Then fewer gaits. | `du -sk packages/base-figures/clips` |
| K13 | A cloud from other software is no glTF with `KHR_gaussian_splatting`. | Medium | Low | It is refused with a problem that names the container. A reader for another container is a new decision (D5). | The fixture from other software in M4A.1q |
| K14 | A compute sheet reads stale offsets for one frame, or costs more than chains on a phone. | Medium | Low | The fallback is always there. The node's `when` can ask for `high`. | The frames and the times of M4A.1ac |
| K15 | A deformer with a `node` multiplies programs. | Medium | Medium | At most four node deformers on one figure. More are an error that names them. | The count of programs in `shaders-m4a-1.snap` |
| K16 | The photo entry at the end of the list is not what the audit of Revision 1 wanted, or a look folds its grade into the tone passes so that an appended scene filter has no step to run in. | Medium | Low | The place is one line of `filters/photo.ts`. If the owner decides for a place after `grade`, the entry is inserted behind the last `grade` of the list, and no constant is needed. | Section 14, and the first commit of M4A.4d |
| K17 | An action of a rule does not reach the record, or a paused scene still lets the rig move. Section 9.2 infers both and ran neither. | Medium | Medium | `photo.open` holds the camera alone, and the shell pauses as it does for its pause screen. The replay test then covers the request and not the pause. | Reading `core/src/scenes/scenes.ts` and the rules in the plan audit of M4A.4c |
| K18 | A module crosses 700 lines. | Medium | Low | Split it in the unit's first commit, as units d, i, y and ab plan already. Six other units start a module for their new files. | `bun scripts/check-line-budgets.ts` before each push |
| K19 | A unit of size L is larger than L. | Medium | Medium | The splits named in d and f. M4A.1ab parts into the provider seam and the package. | The plan audit |
| K20 | The Mac gate cannot run for a unit. | Low | High | The unit waits. No rendering unit merges without it. | `pnpm test:browser:3d:webkit` on a Mac |
| K21 | A private name or a piece of private content slips in with a fixture. | Low | High | Every fixture figure, outfit, cloud and prop is made by code or is one of the two default figures. | The check `private-names`, and the review |
| K22 | The cloth extension brings the WebGL renderer of `three`, or a second copy of its core, into a WebGPU game. | Medium | Medium | The adapter imports the core classes alone. If the bundler still keeps the renderer, the build of the extension resolves `three` to the entry that the framework uses. | The search of the built files in M4A.1ab |
| K23 | M4A.0p merges without the optional fields `_ATLAS_UV` and `_COVERED`. Its Revision 2 has them. | Low | Medium | Unit f stops and reports. Until a second change of encoding is decided, overlays reach splats for each region alone, and the wear mask works on meshes alone. | The attribute test of M4A.1f |
| K24 | The `public` folder of the 3D starter passes 700 lines with the clips. | Medium | Low | The starter lists the walk alone, and `examples-3d/figure` shows the blend. | The budget script in M4A.1x |
| K25 | A part of a mesh has triangles in two regions, and a mask of regions shows a ragged edge. | Low | Low | The discard of section 8.1 cuts at the middle of the edges. An author who wants a clean edge gives the region its own triangles. | The mask tests of M4A.1y |

### 12.2 Locked decisions

Revision 1 asked these of the owner. Each is now locked with the answer that the audit verified, and no unit waits for one. "Fallback" is what happens if the locked answer fails in its unit. A fallback that is marked *new decision* is not taken without the owner.

| # | Decision | Locked | Fallback | Unit |
| --- | --- | --- | --- | --- |
| D1 | The solver of chains | `@pixiv/three-vrm-springbone` at exactly 3.7.0, MIT, integrity `sha512-5mGQDK6IXj1OhWbG6bF6XgcTUUVwGcDMV3Czdp7AzkPQWMSycSx2/TSI4Qo5Of4UxOzfVjH0eSiOOdxWuc/GCA==`, with its four type packages at 3.7.0, in `packages/cloth` alone | `simulateCloth` moves into the extension as its provider (K1) | M4A.1ab |
| D2 | Where the cloth extension lives | A new package, `packages/cloth`, published as `@automataframework/cloth`. Spec A section 8.1 is amended to 17 package folders, and M5.0 publishes eight packages that npm does not have. `pnpm-workspace.yaml` is not edited. | None | M4A.1ab |
| D3 | Where `FolderFiles` lives | `FolderFiles`, `FolderEntry`, `checkPath` and `memoryFolder` move to a new module `core/files`. `tools` exports them again. | None | M4A.1a |
| D4 | How `3d/bake` inflates a PNG with no Node | `fflate` 0.8.4 as a dependency of `3d`, imported by `bake/read.ts` alone | An inflate of the framework's own, about 110 lines | M4A.1b |
| D5 | What a cloud from outside is | glTF with `KHR_gaussian_splatting`, and `skin4` is `JOINTS_0` and `WEIGHTS_0` as `VEC4`. The reader exists, and the unit is the checks. | A reader for another container: *new decision* | M4A.1q |
| D6 | The dataset and its clips | 100STYLE. Unit x reads the licence at its source before the first clip is committed and writes what it found into `SOURCE.md`. The neutral style in seven gaits, for both templates. | The source says anything but CC-BY 4.0, CC0 or MIT: the unit stops. Another dataset is a *new decision*. | M4A.1x |
| D7 | What solves `fabrikIK` and `retarget` | The framework's own FABRIK and `fitPose`, both in the hash. The spikes report and change nothing. | Adopting `math/ik` or `SkeletonUtils` later: *new decision* | M4A.1s, M4A.1t |
| D8 | A rig that the pose reader cannot read | It bakes with a note, as today. The gate fails only on a leak that was found. | None | M4A.1h |
| D9 | Who passes the pictures that move, and when | The rule of M4A.0 section 1.3 (its `D12`). Every rendering unit: the design reviewer of `AGENTS.md` reviews its record before the merge, and its pictures are provisional. The owner sees every record in the one batch after M4B. *Owed at the stop:* the re-baked outfits of f, g, j, k, m and n. | A picture that the owner rejects gets a fix unit, or its unit is reverted in the order of section 10.4 | All rendering units |
| D10 | Whether a splat carries its atlas UV and its covering layer | Yes, as the optional vertex attributes `_ATLAS_UV` (`VEC2`, float) and `_COVERED` (`SCALAR`, unsigned byte, 0 for none) of M4A.0p, and no JSON. Unit f hands over the first for every splat of a figure, 8 bytes each. Unit aa hands over the second for a figure that has a garment with `wears`. | M4A.0p merges without them: unit f stops (K23). A second change of encoding is a *new decision*. | M4A.0p, M4A.1f, M4A.1aa |
| D11 | The old solver after the extension | Deleted in unit ad, after the design reviewer has passed the motion record. *Owed at the stop:* the owner sees that record. | A revert of ad brings it back | M4A.1ad |
| D12 | What the photo filters are | A general public filter `colourMatrix` with six settings files. The photo entry is appended as the last scene filter of the look. | A place after `grade`: one line, if the owner decides so (K16, section 14) | M4A.4d |
| D13 | The photo screen and the compass bar | Not in M4A.4, which supplies data, a camera and a filter. Its units merge provisionally under D9. *Owed at the stop:* a mockup of each screen at real device sizes, which the owner approves before either is built, as `AGENTS.md` asks. | None | Later units |
| D14 | Where `Facing` comes from | The pose of the rig, so it works headless and is equal on two machines | None | M4A.4a |
| D15 | The budget of the starter pack | 2 MB in the package, 60 frames a second, halved if it is over | Fewer gaits (K12) | M4A.1x |
| D16 | Whether chains are offset rows or real joints | Offset rows. No bake moves, and the 128 joints stay free. | Real joints, which moves every bake: *new decision* (K2) | M4A.1ab |

---

## 13. Where the base commit differs from the planning text

1. **Names.** The code has `registerFigure`, `updateFigure`, `releaseFigure`, `findLayerLeaks`, `LayerLeak`, `BoneMap`, `HumanBone`, `SkeletonModifier`, `ClipFile` and the type `CameraRig`. Spec A and the brief write them with `3D`.
2. **There is no `packages/3d/src/extensions/`.** The brief names it as a source to inspect. Extension code is in `packages/tools/src/extensions/` and `packages/core/src/kinds/extensions.ts`.
3. **`ExtensionManifest` needs no addition for `monitors`, `inspectorActions` or `extensionTargets`.** All three exist and are checked, and `millisecond` is a unit already. Spec A's row reads as if M4A.1 added them. M4A.1 uses them, and adds `offers.deformers` alone.
4. **`FolderFiles` is in `tools`.** `characters` cannot import `tools`, so "takes `FolderFiles`" needs the type to move, or to be written twice.
5. **The way to Node goes through `3d` as well.** Spec A names `characters` and the parts of `world-builder`. `characters` also loads `@automataframework/3d/bake`, four files of which use `node:` modules or `Buffer`. And it imports the root of `world-builder`, which loads 27 files with `node:` imports, so a new entry is needed and not only a change of a few functions.
6. **There is no heavy cloth solver beside `secondary`.** Spec A drops "the cloth solver that runs on the processor" and names "the framework's own `secondary` module" as the fallback. At the base they are one file: `simulateCloth` in `cloth/secondary.ts`, 102 lines, at most 128 nodes. `drapeGarment` is the only other solver, and it runs when a figure is authored. This spec reads A24 as: `simulateCloth` leaves the framework, and is the fallback inside the extension if D1 is no.
7. **Springs move offset rows and not joints.** The chosen library moves bones. Section 7.4 bridges the two with proxies, and D16 holds the other way.
8. **Flexion at a joint shares the solver's list.** It is no secondary motion and must not leave with it. Section 7.3 keeps it in `3d`.
9. **The leak report runs at 48 by 96 pixels,** not at the 256 by 512 of Spec A section 12.9, in all three callers.
10. **The check poses are `rest` and ten bends of at most 20 degrees.** Spec A asks for every joint at its limits in every direction.
11. **The slot rules are in other files and are more than Spec A lists.** They are in `bake/sample.ts`, `bake/visibility.ts` and `bake-write/splats.ts` of `3d`, and one in `characters/src/outfit/outfit.ts`. `strap`, `waist` and `legs` are read too. One rule, `rearStrap`, reads a direction, where Spec A says that none does at the baseline.
12. **The mouth functions are in `characters`,** as `mouthShapes`, `textCues`, `markerCues` and `viseme`. Spec A writes them as `…3D` names of `3d`.
13. **"Splat Interchange 1.0" is defined nowhere in the repository.** The reader of today takes `KHR_gaussian_splatting` with four joints and four weights.
14. **`math` 0.2.0 is a dependency of `world-builder` and of `@pmndrs/klipp`, not of `3d`.** Using `math/ik` in `3d` is a new dependency edge.
15. **Bun is JavaScriptCore and Node is V8.** The brief asks for a V8 and JSC check. Both engines are at hand with no browser. The checks of unit M4A.0j in Revision 1 of the M4A.0 draft said "V8 through Bun, JavaScriptCore through the WebKit test", which is the wrong way round, and its risk K7 only pointed at that test. Its Revision 2 has the three runs right (section 14, item 2).
16. **`tests/licences.test.ts` reads every `.txt` under `packages/`** and has no notion of clip data. A CC-BY text passes it today only by chance, because it names no forbidden licence.
17. **Neither default template has a `boneMap`.** Both rely on the joint names of `humanJoints`. The importer must take the absent map as that table.
18. **`#398` and `#405` cannot be rebased.** Both have the base `main` (*measured*, `baseRefName`), and both write under `packages/*/src/features/`, which the base no longer has. `#398` carries an orbit camera that the base has as `camera-modes/orbit.ts`. `#405` carries 3D sound that the base has as `core/src/requests/sound-position-3d.ts`, with a renderer as its key where `#405` used a context.
19. **Photo mode has stubs already.** `cameras3D.photo`, `FrameView3D.photo`, which is always false, and a pass name `photo` in the Modern list that no node draws.
20. **`compassTurned` and `compassYaw` exist** in the camera modes. The compass of `#405` is otherwise absent: no `Facing`, no extension.
21. **The trim of M4A.0b said, in Revision 1 of that draft, that M4A.1 turns the report of `auditAnatomy` into a gate.** The gate of Spec A section 12.9 is `findLayerLeaks`. `auditAnatomy` is another function, in `packages/world-builder/src/anatomy/audit.ts`, and M4A.1 does not touch it. Revision 2 of the M4A.0 draft says so now (section 14, item 1).
22. **Seven parts that this spec adds to are above 500 lines already:** `tools/extensions` (700), `3d/stage` (676), the `public` folder of the 3D starter (661), `recipe` of `characters` (653), and `layer-leaks` (617), `bake` (571) and `figure-draw` (570) of `3d`. `camera-content` (564), `models` (527) and `cameras` (523) gain a word or nothing. Section 10.3 splits `tools/extensions`, `3d/stage`, `recipe` and `figure-draw` before it adds to them, and budgets the rest.
23. **The checked-out tree is at `7cc4d8e9`, not at the base.** Every file for this spec was read from `148a04d9` with `git show`. Revision 1 took its line counts from the checked-out tree by mistake. Revision 2 ran the budget script in a copy of the base, and every count in this spec is from that run.
24. **`AGENTS.md` asks for design questions before a spec.** Revision 1 held them as section 12.2. Revision 2 locks them there.
25. **`bake-write/bake.ts` does hold a `Buffer`.** The audit of Revision 1 says that only `write.ts` does. At the base, line 92 of `bake.ts` is `Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)`, so unit b still changes it.
26. **A skill is written in `skills/` at the root.** `packages/tools/skills/` is written by `scripts/sync-skills.ts`, with the four copies in `create-automata`. Revision 1 and its audit both called `packages/tools/skills/` the source.
27. **The cloth of a figure reaches a look through an option of the look,** `cloth` of `vintageLook` and `modernLook`, and not through an argument of the stage, as Revision 1 wrote.
28. **`bake/read.ts` also takes `crc32` from `node:zlib`.** `fflate` exports none for a PNG chunk, so unit b writes the table.
29. **The directive to stop after M4B is in no file of the repository.** The process note of M4A.0 Revision 2 records it as the owner's directive of 2026-12-27, and the brief for this revision names it. D9, D11 and D13 stand on it. If the owner did not give it, those three rows are open again, and no rendering unit merges before the owner has seen its record.

---

## 14. Alignment with the M4A.0 draft

M4A.1 and M4A.4 stand on M4A.0. The audit of Revision 1 named four places where the two drafts had to say the same. M4A.0 reached its Revision 2 while this revision was written, and this spec does not edit that file. The table says where each place stands now (*measured* in `docs/superpowers/specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md`, Revision 2, 2026-12-27).

| # | Place in the M4A.0 draft | What it says now | This spec | State |
| --- | --- | --- | --- | --- |
| 1 | Section 3.8, the row `auditAnatomy` of the trims | "Leaves `index.ts`. It stays in `anatomy/audit.ts` for its tests. M4A.1 does not touch it: the bake gate of Spec A section 12.9 is `findLayerLeaks`." | Section 13.21 | Agrees |
| 2 | Unit M4A.0j, its checks | "V8 through Node, JavaScriptCore through Bun, then a WebKit page" | Sections 6.1, 10.1 and 13.15 | Agrees |
| 3 | Section 7.6, the order of `late-cards` | `sortingLayer`, then the owner from far to near, then `order` within one owner. A draw with no owner is its own owner. | Section 4.2 and unit m | Agrees |
| 4a | Section 1.4 and unit M4A.0p, the splat fields | Two optional fields, `_ATLAS_UV` (`VEC2`, float) and `_COVERED` (`SCALAR`, unsigned byte, 0 for none), written only when the baker hands them over. "M4A.1f fills them." | Sections 8.3 and 8.4, D10. Unit f hands over `_ATLAS_UV`. Unit aa hands over `_COVERED`, where the M4A.0 draft names f alone. | Agrees, but for which unit fills `_COVERED`. One word of M4A.0 section 1.4: "M4A.1f and M4A.1aa fill them." |
| 4b | Section 3.6, the place of `colourMatrix` | `sceneFilterOrder` is dropped. A list keeps its order. "The photo camera of M4A.4d appends one `colourMatrix` entry, a scene filter, at the end of the look's list." | Section 9.3 follows it. | Agrees. The place that the audit of Revision 1 asked for is superseded. |

**Why 4b differs from the audit of Revision 1.** The audit of Revision 1 of this spec asked for `sceneFilterOrder = ['grade', 'colourMatrix', 'pixel', 'paletteSnap']`. The audit of the M4A.0 draft found that a fixed order of scene filters reorders the lists of looks that exist, and its Revision 2 dropped the constant. The two cannot both hold. This spec follows the parent, for three reasons:

1. M4A.4d cannot add a name to a constant that M4A.0 no longer has.
2. Before `paletteSnap`, the six photo settings would be snapped back to the palette of the game. `mono` would not be grey.
3. At the end of the list, the rule is the one that M4A.0 already has for every list: it keeps its order.

If the owner decides for the place after `grade`, no constant is needed. `filters/photo.ts` inserts the photo entry behind the last `grade` of the list in place of appending it, section 3.6 of the M4A.0 draft changes one sentence, and the check of M4A.4d "the photo entry is the last scene filter" becomes "the photo entry follows the last `grade`". Nothing else in this spec moves.

**One request to M4A.0s.** `3d/stage` is at 676 lines and M4A.0k may take it to 688. Units ab, M4A.4a, M4A.4c and M4A.4d of this spec add to it. If M4A.0s, the unit of module splits, also moves `stage/view.ts` and `stage/listener.ts` into a module `stage/frame`, the rule "whichever opens first carries the move" of section 10.3 is not needed.
