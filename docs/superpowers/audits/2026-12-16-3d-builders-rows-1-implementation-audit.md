dd4430e PASS

# Review: 3D builders rows (Framework #231), round 1

- Task: review docs-only draft #231 (Opus 5.5 medium, owner 02:32 UTC 12-16: "Opus for small doc reviews").
- Last commit: this audit file only (recheck at dd4430e).
- Next step: none; the builder cherry-picks this file.
- Open decisions: none.

## Recheck at dd4430e

Old line 1: `dfb8a89 FAIL: 1 important`. Read only the fix diff, `git diff 288a464 dd4430e` (queue.md and owner-rules.md).

- I1 fixed: 15-bake waits on `15-surf and 15a`; 15a ships `automataBase3D` as a glTF with a skin and clips, and says
  "15-bake bakes its splat file". No cycle: 15a waits on 15-surf and 15-look, neither waits on 15-bake.
- N1 fixed: 15-surf "Built in step 15 together with row 15". N2 fixed: figure defaults to `"splat"`, world piece to `"mesh"`.
  N3 fixed: Pre-15's findings name none of the private code, files or names. N4 fixed: 15a waits on 15-look.
  N5 fixed: the five 12-16 lines moved by time, text unchanged (5 removed, 5 added, same words). N6 fixed: "its package name"
  added to what step 15's plan checks.
- New Nit N7: 15a's example "One figure, two ways" and "drawn as a mesh and as splats" need a splat file, which now comes from
  15-bake after 15a. All are in step 15, so the example's splat half lands with 15-bake; say so when step 15 is planned. Not
  blocking.
- Private names at dd4430e: `git grep -i -c -E "pancake|snekprty|snek|last light|figurebuilder|environmentbuilder"` on both
  files: no hits.

## What was read

- `REVIEW.md` and this review skill; the diff `origin/main...dfb8a89`: `docs/superpowers/queue.md` (+8 rows changed or added) and
  `docs/superpowers/owner-rules.md` (+8 lines). The full queue rows it depends on: Pre-15, 15, 15-hint, 15-scene, 16, 16a,
  14-map, 14-director, 14c, 20-t, 11-scene, S2-world.
- Graphify (AutomataFramework/AutomataFramework, ready): no 3D or glTF code on `main` (searches "gltf", "3D" return only CI
  action pins), so the diff reaches no code, callers or tests. 3D code lives on #72's branch, which the rows already name.
- Lane: 1 (docs only). No CI or checks change.

## Owner decisions against the rows

| Decision (12-16) | Where in the rows | Result |
|---|---|---|
| WebGPU and WebGL both | 15-surf (one renderer, WebGPU first, WebGL2 fallback, shared colour/depth/owner on both), 15-look (both backends) | PASS |
| World queries on Rapier | 16c ("a thin layer over Rapier, one physics engine"), 16b (feet through Rapier) | PASS |
| Owner's look in their private package | 15-look ("no look of theirs is in this repo") | PASS |
| glTF clips plus pose solver, layered | 15a (clips into `pose3D`), 16b (layer over a clip or alone, same `pose3D`) | PASS |
| Automata's own public base figure and look | 15a (`automataBase3D`, original, freely licensed), 15-look (`automataLook3D`) | PASS |
| Look swaps with one line | 15-look (`"look3D"` in `automata.json`, default `automata`, test for the line) | PASS |
| Real 3D figures drawn like 64-pixel pixel art | 15-look (one low pixel grid, ~64 px, outline, five light steps, Resurrect 64, any angle) | PASS |
| Figures uploaded as models, baked to splats | 15-bake | PASS, but see I1 (order) and N2 (default) |
| Hard pieces meshes; figures, trees, sky splats | 16c, owner-rules 03:24 line | PASS |
| Ink Studio and Anatomy | 15-surf, 15-bake (Ink Studio), 16c (Anatomy), owner-rules 03:27 line | PASS |

Other changes: Pre-15 waits on step 14c (matches main); 15-scene now points at 14-director, which matches 14-director's and
20-t's rows (part 64 moved to step 14). 16c round-trips with 14-map: 14-map is built in step 14, before 14c and Pre-15, so it is
done first. 16b waits on 16a and 15a, and 16a waits on 16, so Rapier is there first. 16c waits on 16 (so on step 15) and 15-scene.

## Private names

`git grep -i -E "pancake|snekprty|snek|last light|figurebuilder|environmentbuilder"` over both changed files at dfb8a89: no
hits. The rows say "the owner's figure builder", "the owner's world builder", "the owner's PixiJS 3D experiment" and "the owner's
Splat interchange 1.0 format": generic, no game, studio or org name. PASS.

## Findings

### I1. 15-bake can start before the rig and clips it keeps exist

- UNIT: `docs/superpowers/queue.md`, rows 15-bake and 15a.
- TAG: Important.
- REQUIREMENT: the brief asks that dependencies are right; owner 03:23 UTC "we upload them as 3D models and they're converted
  into splats".
- REASON: 15-bake keeps "the skin's joints and weights so the splats move with the same rig and clips" and its test is "the
  baked figure follows a clip like the mesh does", but it waits only on 15-surf. Skins, clips, the bone-name map and `rig3D`/
  `pose3D` arrive in 15a ("the glTF reader learns skins and animation clips (#72's reads static meshes only)"). Also, 15a ships
  `automataBase3D` "as a splat file", while 15-bake says the baked file "is made, never hand-edited": under the 03:23 decision
  that splat file comes from the bake, which 15a does not wait on.
- EVIDENCE: queue.md at dfb8a89, row 15-bake "Waits on" = `15-surf`; row 15a "Waits on" = `15-surf`.
- EXPECTED: the bake is built after the skinned glTF reader and rig exist, and the base figure's splat file is the bake's output.
- FIX: in `docs/superpowers/queue.md` only: 15-bake waits on `15-surf and 15a`; in 15a, change "and as a splat file" to say its
  splat file is baked by 15-bake (or move that clause into 15-bake: "it bakes `automataBase3D` into the shipped splat file").

### N1. Rows 15 and 15-surf both wait only on Pre-15 and change the same 3D drawing

- UNIT: queue.md rows 15, 15-surf. TAG: Nit.
- REASON: 15 copies #72's 3D drawing; 15-surf replaces it with one WebGPU/WebGL2 renderer. 15-surf says "With the step 15
  example", which suggests one step, but nothing stops two builders taking them side by side.
- FIX: in 15-surf, say "built in step 15 with row 15" (as 16a-t and 17-t do), or wait on `15`.

### N2. "Figures are baked to splats by default" is only in owner-rules

- UNIT: queue.md rows 15-surf, 15a. TAG: Nit.
- REASON: owner-rules 03:24 line says "figures are baked to splats by default, and a model can still be drawn as a mesh";
  15-surf names the `"surface"` word but no default, and 15a's "one switch in its file" has none either.
- FIX: add "a figure's default is `splat`" to 15a (or 15-surf).

### N3. Pre-15 reads private code, and its audit file lands in this public repo

- UNIT: queue.md row Pre-15. TAG: Nit.
- FIX: add "its findings name no private code, files or names" to the row.

### N4. 15a's example uses 15-look's look but does not wait on 15-look

- UNIT: queue.md row 15a. TAG: Nit.
- REASON: "its look is 15-look's approved mockup", yet Waits on is `15-surf` only.
- FIX: wait on `15-surf and 15-look`, or drop the clause (the figure is still drawn by whatever look is set).

### N5. owner-rules lines out of time order

- UNIT: `docs/superpowers/owner-rules.md`. TAG: Nit.
- REASON: the 02:42, 02:52-02:54 and 03:12-03:19 lines sit above the 02:31 and 02:32 lines.
- FIX: move the five new 02:42-03:19 lines below the 03:22 line (or after the 02:35 line), keeping the 03:23-03:27 lines last.

### N6. Ink Studio's package name is not checked

- UNIT: queue.md row 15-surf. TAG: Nit.
- REASON: `@shapeshift-labs/ink-studio` could not be read from this session (GitHub refuses siliconjungle/
  shapeshift-labs-ink-studio here). The row already says its commit and backends are checked when step 15 is planned; add
  "and its package name" there.

## Verdict

Round 1: dfb8a89 FAIL: 1 important (I1). Recheck: dd4430e PASS (I1 and N1 to N6 fixed; N7 noted).
