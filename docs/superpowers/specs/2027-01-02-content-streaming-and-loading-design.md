# Content streaming, memory lifecycle and loading screens (phases B2, D, E and F1)

Status: **Revision 2**, approved by the owner on 2027-01-02. Base: `main` at `2b1f92a158f0fd8e17485c2a32efd1cb00c269ce`.
Parent documents: the [queue](../../queue.md), Spec A (`docs/superpowers/specs/2026-12-22-framework-architectural-refactor-design.md`, rule S22 in its section 2.3), the [episodes and editions spec](2026-12-16-step-10-episodes-and-editions-design.md) and the [M4B spec](2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md).
Stacks on: the close of M4B and the outside bridge (`M4B.8c`, Phase A) and on Phase B1, GPU pass consolidation and WebGL2 `medium-hdr`.

Every fact is labelled. *Measured* was read in a file at the base commit on 2027-01-02. *Inferred* follows from measured code but was not run. *Planned* is a design choice of this spec that its unit must prove. Sections 4 to 14 are *planned* unless a sentence says otherwise. No code was run for this spec. Raw line counts come from `wc -l` and are higher than the counts of `bun scripts/check-line-budgets.ts`, which leaves documentation comments out.

**Names.** The spec uses the names in the code at the base commit: `AssetServer`, `loadAssetBundle`, `createLoadBoundary`, `loadEpisode`, `RenderOwner`, `gpuBytes3D`. New names use full words. A new name ends in `2D` or `3D` only where both forms exist or will exist, as in `position3D` and `velocity3D`. A name without a dimension stays unsuffixed, as in `memoryCeilingMegabytes`. The sector streamer has no 2D form, so `createSectorStreamer` carries no suffix.

**Process note.** `AGENTS.md` asks for design questions before a spec. The owner answered them before Draft 1. Section 2 records the nine answers as locked decisions `L1` to `L9`. On 2027-01-02 the owner signed off on this spec and approved the low-rework six-phase roadmap. Revision 2 records both. Section 18 holds each approval, and one row, `O9`, stays open. Section 19 lists the calls made in writing, which the owner may overrule.

**Five hard limits of this spec.**

1. No unit builds or changes `Loading.svelte` before the owner approves mockups at real device sizes (section 12.1, row `O9`). The approval is sought in Phase B2. The UI is built once, in Phase D.
2. No unit goes beyond an approval of section 18. A format, a dependency or a workflow change that no row names needs a new row and the owner's answer.
3. No state hash, replay or bake digest moves. Streaming never changes what a simulation tick computes (section 13).
4. A game that lists no packs loads exactly as it does today. Every addition is opt-in, and the test `absent means equal` holds it.
5. Each public part is built once. Phase B2 changes no public API, no UI and no example. The manifest, the scene wiring and the loading UI are built in Phase D on the structures that Phase D brings. The example is built in Phase F1 on the locked `M5.0` API.

---

## What Revision 2 changed

| # | Change | Where |
| --- | --- | --- |
| 1 | The work is split across four phases of the approved roadmap, so that no public API, UI or example is written twice. Phase B2 holds the streaming internals and the mockup approval. Phase D holds the manifest, the scene wiring and the loading UI. Phase E holds the pipeline lock and the proof on real hardware. Phase F1 holds the public example. | Hard limit 5, 1.2, 1.3, 2.1, 15 |
| 2 | Phase B2 starts after Phase B1, not directly after `M4B.8c`. The baseline of unit `S0a` is measured on the passes that B1 leaves. | Header, 1.2, 8.2, 15.2 |
| 3 | The owner's answers to rows `O1` to `O8`, `O10` and `O11` are recorded. Row `O9` stays open and gates the loading UI. | 18 |
| 4 | Unit `S0d`, which collected those answers, is closed and removed from the unit list. | 15.2 |
| 5 | Pre-warming is proved once, in Phase E, by a `waiting` count of zero after `looks.generated.json` is locked. | 11.5, 15.6 |
| 6 | The real-device gate names its five devices. | 15.6 |
| 7 | Names that Phase D brings are labelled *from the roadmap*, because the base commit has none of them. | Names note below, 20 |

**Names from the roadmap.** `StandardKits3D`, `defineScene`, the shell overlay stack, `modes`, `signal`, the auto-discovered manifest and `medium-hdr` are named by the approved roadmap. None exists at the base commit (*measured*). This spec names them only to say where its work attaches. Their own specs define them.

---

## 1. Outcome, scope and place in the order

### 1.1 Outcome

When this spec's last unit merges, a game can ship a large world and still start fast, stay inside a fixed memory ceiling and never stall a frame on a download, a decode, an upload or a shader compile.

- A player on a slow connection downloads a small boot set, reaches the menu and gets the rest by pack.
- A player who walks through a world sees neighbouring sectors arrive before the portal is crossed.
- A player on a phone never loses the page to the memory limit of the web view.
- A player who waits sees a loading screen that is deliberate, readable, accessible and recoverable.

### 1.2 The six-phase order

The owner approved the low-rework roadmap on 2027-01-02. Its rule is that each public API, each UI and each example is written once, on the structure it will keep.

| Phase | Work | What this spec does there |
| --- | --- | --- |
| A | Close M4B and the outside bridge (`M4B.8c`). | Nothing. |
| B1 | GPU pass consolidation and WebGL2 `medium-hdr`. | Nothing. Unit `S0a` measures its result. |
| **B2** | **Streaming internals, and the mockup approval.** | The `AssetStore` for the browser, Capacitor and Tauri. The hashed lazy pack format and its chunk reader. Decode off the main thread. The upload queue with progressive mips and detail levels. Reference-counted RAM and GPU memory with LRU eviction. `sectorDepths`. The owner's approval of mockups M1 to M9 at five device sizes (`O9`). |
| C | All remaining visual, world and UI features: high-end visuals, high-fidelity figures, true environmental destruction, and the Cutscenes and skip UI (`20-q`). | Nothing. Phase C produces its large PBR texture sets, characters and destructible worlds in forms the B2 internals can pack and stream. |
| **D** | **The big refactor.** | Connects the B2 packs to Phase D's auto-discovered boot-split manifest (format 2 to 3). Wires the automatic sector and portal prefetch onto Phase D's `StandardKits3D` and `defineScene`. Implements the approved `Loading.svelte` UI once, on Phase D's shell overlay stack and its `modes` and `signal`. |
| **E** | **Optimization.** | Locks `looks.generated.json`. Proves once, on real hardware, that pre-warming leaves a `waiting` count of zero on Ultra and on WebGL2 `medium-hdr`. Tunes the budgets this spec sets. |
| **F1** | **The `M5.0` release.** | Builds `examples/streaming`, in six languages, once, on the locked `M5.0` public API. |
| F2 | After `M5.0`: the `S2-world` editors. | Nothing. |

Earlier planning text called this work "Pre-3a" and "Phase B", and called the first parts of Phase C "Step 3a" and "Step 3b". This spec uses the phase names above.

### 1.3 Scope

In scope:

- **Mode A**, explicit packs. A boot-split manifest, named packs with content hashes, and pack-size budgets in `automata check` (`packages/core`, `packages/shell`, `packages/tools`).
- **Mode B**, automatic spatial streaming. A runtime streamer that follows the active sector, the portal graph and the direction of travel (`packages/3d`, `packages/worlds`).
- First-class, accessible loading screens in `packages/shell/src/loading/`.
- Decode off the main thread, a frame budget for GPU uploads and a progressive upgrade from coarse to full detail.
- Reference-counted RAM and GPU memory with deterministic LRU eviction under a ceiling for each tier.
- One `AssetStore` contract for the browser, Capacitor and Tauri.
- Shader and pipeline pre-warming for an incoming pack.
- A small public example with message files in all six framework languages.

Each item ships in the phase that section 1.2 gives it. Section 15.2 lists the units of each phase.

Out of scope:

- Authoring any Phase C content. This spec ships the pipeline and one small example.
- The Rust port of any module.
- GPU pass consolidation and WebGL2 `medium-hdr` (Phase B1).
- The design of Phase D's manifest, scene API and shell overlay stack. Their own specs define them.
- A 2D chunk streamer. The contracts of sections 5 to 9 are dimensionless, so a later 2D streamer reuses them.
- A visible streaming indicator during play. Mode B shows nothing. The inspector shows pack states for developers.

### 1.4 What stays untouched

- `loadGame`, `loadEpisode`, `episodeLoaded` and `LoadOptions.later` keep their signatures and their behavior (section 5.5).
- `createLoadBoundary` and `requestLoad` keep their signatures. Mode A uses them as they are.
- `tierBudgets` in `packages/3d/src/look-engine/quality/table.ts` is not edited (section 8.2 and row `O7`).
- Every `A-01` state hash, every replay and every bake digest.
- Every existing golden picture and every journey in `packages/shell/tests/journeys/loading-tip.spec.ts`.

---

## 2. Owner-locked decisions

The owner's nine decisions, recorded as given. A later section may add detail. No later section may weaken one.

| # | Decision |
| --- | --- |
| L1 | **Queue placement.** A dedicated phase, slotted right after `M4B.8c` and before the large PBR texture packs and destructible worlds, so that those assets stream from day 1. Section 2.1 records where the approved roadmap places it. |
| L2 | **Unified dual-mode granularity, shipped together.** **Mode A**, explicit pack, zone and episode boundaries (`packages/core`, `packages/shell`, `packages/tools`): boot-split `automata.json` manifests that separate critical boot assets (target 2 to 5 MB, hard cap 10 to 15 MB gzipped) from named, content-hashed packs (`zone`, `episode`, `biome`, `optional-wasm` such as lazy live-Boolean WASM modules). It builds on the existing `later?: boolean` and `loadEpisode` contracts, with pack-size budget validation in `automata check`. **Mode B**, automatic spatial 3D sector, portal and distance prefetching (`packages/3d`, `packages/worlds`): a runtime spatial streamer that tracks the active player or camera sector, the adjacent portal graph (`worlds/src/occlusion/` and `3d/src/scene/sectors/`), and velocity and look-ahead direction, to prefetch neighbouring sectors before the crossing, with hysteresis bands and fast-travel cancellation so that thrashing never occurs. |
| L3 | **First-class accessible loading screens** (`packages/shell/src/loading/`). Extend the existing `Loading.svelte`, `loading.ts` and `loading-art.ts` so that cold boot, explicit zone transitions and large shader pre-warms display intentional, smooth loading screens: a minimum display dwell and a fade-out to avoid flicker, deterministic stage progress across download, decode, GPU upload and shader warm, artwork and tip hooks, retry and offline error recovery, `aria-live` announcements, Reduced Motion compliance, and full phone, tablet and desktop support with touch, keyboard and gamepad. **Hard gate:** real-device-size visual mockups need the owner's approval before any new or updated `Loading.svelte` UI is implemented. |
| L4 | **Progressive mip and LOD streaming, and frame-budgeted off-thread uploads.** Decode off the main thread (`createImageBitmap` and Worker decode for textures, meshes, KTX2 and built worlds), plus a strict per-frame GPU upload budget (for example at most 2 ms a frame during active gameplay, uncapped during an active loading screen for fast transitions). A progressive upgrade path: a coarse mip or LOD renders immediately while the full-resolution KTX2 or hero mesh streams in without stalling the render loop. |
| L5 | **Strict reference-counted RAM and GPU VRAM LRU eviction, as protection for the iOS WKWebView.** It integrates directly with the tracked GPU byte counters of `packages/3d` (`textures`, `buffers`, `listeners`). Total memory ceilings for each tier protect mobile Safari and the Capacitor iOS WKWebView: Low at most 128 MB, Medium at most 200 MB, High at most 350 MB, Ultra at most 512 MB. Eviction of unpinned packs, sectors and resources is deterministic LRU. Disposal leaks nothing across repeated load and unload stress cycles. |
| L6 | **A unified `AssetStore` across browser, Capacitor and Tauri.** One pluggable storage and transport contract: persistent content-hashed Cache API and IndexedDB caching with storage-quota management and a stale-hash sweep on the web, and zero-latency local bundled or filesystem reads in Tauri desktop and Capacitor mobile, which share the same reference counts, off-thread decode and LRU eviction pipeline. |
| L7 | **Shader and pipeline pre-warming.** Pre-compile the material and look shader variants that an incoming pack declares, during loading screens or in bounded idle slices, so that entering a new room or sector never causes a compile hitch in the middle of gameplay. |
| L8 | **Framework invariants and naming.** Full-word names, with `2D` and `3D` suffixes only where both forms exist, and unsuffixed dimensionless names. Deterministic replay with injected clocks and schedulers: streaming timing must never alter the outcome of a deterministic simulation tick, so simulation state stays decoupled from presentation streaming. Zero ambient mutable globals, zero leakage of `three/webgpu` into Node entrypoints (rule S22), strict line-budget compliance, and an explicit owner-approval checklist for any manifest format bump, new dependency, UI mockup or workflow change. |
| L9 | **A phased milestone plan, S0 to S5.** Observable acceptance criteria, zero-leak load and unload stress tests, simulated slow-4G and offline-retry tests, verification gates on a real Apple M1 and on real phones and tablets, and a small standalone playable public example that demonstrates live streaming and loading-screen transitions, with complete message files in all six framework languages (`en`, `es`, `pt`, `ja`, `zh`, `ko`). |

### 2.1 Amendments of 2027-01-02

The approved roadmap changes where two decisions land. It changes no decision's content.

- **`L1`, placement.** The streaming internals are Phase B2, after Phase B1. They still land before Phase C, so Phase C's assets stream from their first day. The public parts land in phases D, E and F1.
- **`L9`, the plan.** The units keep their names `S0` to `S5`. Section 15.2 assigns each unit to a phase. "Shipped together" in `L2` holds at the `M5.0` release: Mode A and Mode B become public in the same phase, D.

---

## 3. What exists at the base commit

All rows are *measured* at `2b1f92a1`.

| Area | What is there | File |
| --- | --- | --- |
| Manifest | `automata.json` is kind `manifest`, format 2. A `content` row may name an `episode`. An `assets` row has `id`, `uid`, `kind` (`image`, `sound`, `font`, `model3D`), `path` and optional `surface`, `sha256`, `bytes` and `role`. | `packages/core/src/kinds/manifest.ts` |
| Deferred content | `loadGame(read, into, { later })` skips every row that names an episode when `later` is true. `loadEpisode(read, episode, own)` reads an episode once, shares a read in flight and forgets a failed read. | `packages/core/src/content/load-game-content.ts` |
| Shell use | The shell always loads with `later: true`. `episodeReader` puts a loading screen over the game box and removes it the moment the read ends. | `packages/shell/src/files/page.ts`, `files/episode.ts` |
| Asset server | `createAssetServer({ read, manifest })` counts references on each handle, aborts a dropped read through an `AbortController`, reports progress by group and drops an entry as soon as its count reaches zero. `Loader.size(value)` returns `{ bytes, gpuBytes }`, and nothing reads it. There is no cache, no priority and no eviction. | `packages/core/src/assets/server.ts` |
| Bundles | `loadAssetBundle(assets, name, prepare)` gives one lifetime to every asset a file pulls in, with one `release`. `loadScene` and `loadEnvironment` use it. | `packages/core/src/assets/bundle.ts`, `packages/3d/src/scene-loading/load.ts`, `packages/worlds/src/play/load.ts` |
| Load boundary | `requestLoad(simulation, id)` emits a load at a tick. `createLoadBoundary(prepare, room)` predicts it, holds the simulation and the multiplayer room at the confirmed tick, activates the prepared file and releases the previous one. `crossPortal` calls `requestLoad` for a portal to another environment. | `packages/core/src/requests/load.ts`, `packages/worlds/src/play/load.ts` |
| Loading screen | `Loading.svelte` shows its words 300 ms after it mounts, through a direct `setTimeout`. It has a picture, a word, a `Progress` bar and a tip. `Progress.svelte` has `role="progressbar"` with `aria-valuenow`. There is no live region, no minimum dwell, no fade-out and no retry. | `packages/shell/src/loading/Loading.svelte`, `parts/Progress.svelte` |
| Loading model | `createLoading(withStage)` counts arrived files against the manifest's list. With a stage it gives 90% of the bar to files and 10% to pipeline warming. The bar never moves back. | `packages/shell/src/loading/loading.ts` |
| Art and tips | The page file has `loadingArt` (`picture`, `levels`, `level`) and `loadingTips`. `loadingArtFor` picks a picture by level, then by episode. The picture fades in over 200 ms unless the player's Less motion setting (`--mo`) is 0. | `packages/shell/src/loading/art/loading-art.ts`, `art/Picture.svelte`, `formats/screen-schemas.ts` |
| Error screen | `somethingWentWrong` has **Try again** and **Main menu**. It serves a failure of the game's own code, not a failed download. | `packages/shell/src/loading/error.ts` |
| Sectors | A `sectors3D` plan has sectors, each with a `region`, and openings between two sectors. | `packages/3d/src/scene/sectors/sectors.ts` |
| Built world | `world.json` holds `sectors`, `portals` (with `from`, `to`, `position3D` and an optional `door`), `regions` (each with `dependencies` and `sectors`) and `routes`. A built mesh range may name its `region`. | `packages/worlds/src/play/read.ts`, `packages/3d/src/built-scene/read.ts` |
| Occlusion index | `createSectorOcclusionIndex(scene)` gives `visible`, `wallsBetween`, `sectorsSeenFrom` and `setBox`. `sectorsSeenFrom` floods through every open door, so it returns all reachable sectors and not a distance. | `packages/worlds/src/occlusion/index.ts` |
| Detail levels | `pickLevel` picks a level from the projected error in pixels. `blendLevel` blends two levels of a mesh. | `packages/3d/src/detail-levels/pick.ts`, `blend.ts` |
| GPU bytes | `RenderOwner.bytes()` returns `{ textures, buffers }`. `Stage3D.gpuBytes3D()` returns their sum with the back end's bytes. `keeper3D(account)` adds and subtracts bytes as a resource is kept and released. The count of `dispose` listeners is read from the renderer's internals in test code only. | `packages/core/src/render/owner/owner.ts`, `packages/3d/src/stage/inspect/inspect.ts`, `packages/3d/src/geometry/lifetime.ts`, `packages/3d/tests/lib/render-memory.ts` |
| Pipeline warming | `warm(manifest, build, progress)` builds one pipeline for each call of the global `requestAnimationFrame`. `warmLooks` gathers the built-in list, the modes and the renderer's own `pipelines.entries`. The query `?cold` skips it. | `packages/core/src/render/programs/warm.ts`, `packages/3d/src/stage/pipelines/warm.ts` |
| Tier table | `tierBudgets` gives `textureMB` 96, 192, 384, 1024, `gpuMB` 160, 320, 640, 1536 and `heapMB` 120, 160, 256, 512 for `low`, `medium`, `high`, `ultra`. | `packages/3d/src/look-engine/quality/table.ts` |
| Decode | Five call sites in `packages/3d/src` call `createImageBitmap` from the main thread. No file in `core`, `shell`, `3d`, `worlds` or `tools` creates a `Worker`, opens the Cache API or IndexedDB, or loads a KTX2 file at run time. `automata check` reads the size of a KTX2 picture from its header. | `packages/3d/src/material-draw/library.ts` and four more, `packages/tools/src/assets/check.ts` |
| Hosts | `HostPort` has `storage` (key and value), `screen`, `lifecycle` and `deliver`. It has no asset transport. `ExportTargetId` names `desktop` and `mobile`. The export tool builds `web` and `itch` only. No file names Capacitor or Tauri. | `packages/core/src/platform/host.ts`, `packages/tools/src/targets/targets.ts` |
| Export limits | `itchLimits` allows 1000 files, 500 MB in total and 200 MB a file. `checkLimits` and `budgetProblems` report a file or an asset over its limit. | `packages/tools/src/targets/limits.ts`, `packages/tools/src/assets/budgets.ts` |
| Line budgets | A module warns above 500 lines and fails above 700. `packages/3d` orders its modules in `modules.json`. In the other four packages a module is the first folder under `src`. | `scripts/check-line-budgets.ts` |
| Rule S22 | A game file runs in plain Node. `three`, and every file that imports it, loads in `openRenderer` only. A test imports every starter and example in Node and fails if a file of `three` or of `core/render` was loaded. | Spec A, section 2.3 |

---

## 4. Architecture

### 4.1 Five parts, one direction

Bytes move in one direction. Each part has one owner and one job.

```text
AssetStore           where bytes come from and where they persist      core
   |
AssetServer          references, decode, dependencies (exists today)   core
   |
ResidencyLedger      what is resident, what is pinned, what to evict   core
   |
UploadQueue          GPU uploads inside a frame budget                 core/render
   |
Stage                draws what is resident                            3d

ContentStreamer      decides which packs are wanted, and how urgently  core
   ^            ^
Mode A         Mode B
explicit       createSectorStreamer
require()      prefetch() by sector, portal and velocity
```

Mode A and Mode B are two callers of one `ContentStreamer`. A pack has one state machine, whichever mode asked for it. No second loader exists.

### 4.2 Reuse before new code

- `AssetServer` stays the one place that counts references and decodes. This spec adds a store beneath its `read` option and a ledger above its `release`.
- `loadAssetBundle` stays the lifetime of one scene or environment. A pack lease holds bundles.
- `createLoadBoundary` stays the one deterministic gate between the simulation and the host's files. Mode A transitions pass through it.
- `keeper3D` and `RenderOwner.bytes()` stay the one source of GPU byte counts.
- `warm` stays the one pipeline builder. This spec gives it an injected frame scheduler and a per-pack list.

### 4.3 The simulation set and the presentation set

Every file of a pack belongs to one of two sets.

- The **simulation set** holds what a tick can read: content files, `world.json`, `colliders.json`, paths and rules. It enters only at a load boundary, at a confirmed tick.
- The **presentation set** holds what only a frame can read: render meshes, textures, light data, sounds, splats and pipelines. It streams at any time.

Mode B streams the presentation set only. Section 13 turns this split into rules and tests.

### 4.4 Where state lives

No module holds mutable state at its top level. Each factory returns an object that the caller stores in `SimulationHost.parts` or in the renderer host's parts, as `loadedKey` does today. Two games on one page each own a store, a ledger and a streamer. The persistent cache is named by the game's `id`.

---

## 5. Mode A: the boot-split manifest and packs

### 5.1 Pack kinds

| Kind | Holds | Loaded |
| --- | --- | --- |
| `boot` | What the page needs to reach an interactive menu. There is exactly one. | Before the menu. |
| `zone` | One explicit place: its simulation set and the coarse presentation set of all its sectors. | At an explicit transition, behind a loading screen. |
| `sector` | The full presentation set of one region of a zone. The build derives it. No author writes it. | By Mode B, during play. |
| `episode` | The files of one episode. Every row that names an `episode` today belongs to that episode's pack. | When the episode is played, as today. |
| `biome` | A swappable presentation set for a zone, such as a season or a time of day. | With its zone, or by Mode B when a change is near. |
| `optional-wasm` | One WASM module and its loader chunk, such as a lazy live-Boolean module. | On first use. If a tick can read its output, at a load boundary only. |

### 5.2 What an author writes

An author adds one optional list and one optional field to the source `automata.json`.

```json
{
  "format": 3,
  "id": "streaming",
  "kind": "manifest",
  "packs": [
    { "id": "harbor", "kind": "zone" },
    { "id": "harbor-night", "kind": "biome", "needs": ["harbor"] },
    { "id": "mine", "kind": "zone" },
    { "id": "carve", "kind": "optional-wasm" }
  ],
  "content": [
    { "id": "menu", "kind": "screen", "path": "content/menu.json" },
    { "id": "harbor", "kind": "environment3D", "path": "content/harbor.json", "pack": "harbor" }
  ],
  "assets": [
    { "id": "logo", "kind": "image", "path": "assets/logo.webp" },
    { "id": "quay-stone", "kind": "image", "path": "assets/quay-stone.ktx2", "pack": "harbor" }
  ]
}
```

The three examples in this section are shortened. They leave out the manifest's other required settings and each row's optional `uid`.

- A row with no `pack` and no `episode` is in `boot`.
- A row with `episode` is in the pack `episode-<id>`. An author never lists that pack.
- `sector` packs never appear in the source. The build writes them from the built world's `regions`.
- `needs` names the packs that must be ready first. `automata check` refuses a cycle.

Phase D's manifest is auto-discovered (*from the roadmap*). This section fixes the data: which pack a row belongs to and what a pack needs. Phase D's spec decides how much of it an author writes by hand and how much the tool finds. Phase B2 fixes only the pack file of section 5.3 and its reader.

### 5.3 What the build writes

`automata export` splits the source manifest. The built `automata.json` is the boot manifest. Each pack gets its own file, named with the first eight characters of its digest.

```json
{
  "format": 3,
  "id": "streaming",
  "kind": "manifest",
  "packs": [
    {
      "id": "harbor",
      "kind": "zone",
      "file": "packs/harbor.3f9a1c2e.json",
      "sha256": "3f9a1c2e...",
      "bytes": 18234112,
      "gzipBytes": 12110984,
      "memoryBytes": { "low": 41943040, "medium": 73400320, "high": 146800640, "ultra": 209715200 },
      "needs": []
    }
  ],
  "content": [{ "id": "menu", "kind": "screen", "path": "content/menu.json" }],
  "assets": [{ "id": "logo", "kind": "image", "path": "assets/logo.webp", "sha256": "9b1d...", "bytes": 20480 }]
}
```

A pack file is a new kind `pack`, format 1.

```json
{
  "format": 1,
  "id": "harbor",
  "kind": "pack",
  "content": [{ "id": "harbor", "kind": "environment3D", "path": "content/harbor.json", "set": "simulation" }],
  "assets": [
    {
      "id": "quay-stone",
      "kind": "image",
      "path": "assets/quay-stone.ktx2",
      "sha256": "77aa...",
      "bytes": 1398101,
      "coarse": { "path": "assets/quay-stone.coarse.ktx2", "sha256": "12cd...", "bytes": 5461 }
    }
  ],
  "pipelines": ["<pipeline id>"],
  "sectors": { "quay": "harbor-quay", "market": "harbor-market" }
}
```

- In an export, every row has `sha256` and `bytes`. Both fields exist today and are optional (*measured*).
- Asset paths do not change. The digest is the cache key, so a renamed file with equal bytes is not downloaded again.
- `pipelines` holds the ids that `pipelineEntry` gives (section 11).
- `sectors` maps a sector id to its `sector` pack.
- In development no build runs. The loader reads the source manifest and treats each pack as its rows. Section 5.5 gives the one code path.

### 5.4 The format bump

The manifest moves from format 2 to format 3. The upgrade from 2 is the identity: a format 2 file has no packs, so every row is in `boot` or in an episode pack, and the game loads as it does today. The asset `kind` list gains `wasm` in the same bump. The owner approved both, and the new `pack` kind, on 2027-01-02 (row `O1`).

The bump ships in Phase D, as part of Phase D's auto-discovered boot-split manifest. The manifest then changes format once. Phase B2 adds the `pack` kind at format 1 and leaves `automata.json` at format 2.

The answer that was refused is to stay at format 2 and add the fields as optional. A runtime that does not know `pack` would read a split build as a game with missing files, and fail with a missing asset during play. Format 3 fails at the first line with the existing upgrade message.

### 5.4.1 The pack reader

`createPackReader(store)` is the chunk reader of Phase B2. A chunk is one file of a pack, addressed by its digest.

```ts
export type PackReader = {
  /** Reads and checks one pack file. The row gives its path and digest. */
  open(row: PackRow, signal: AbortSignal): Promise<Result<OpenPack>>
}
export type OpenPack = {
  readonly id: string
  readonly chunks: readonly PackChunk[]
  /** The bytes of one chunk, from the store. Nothing is read before this call. */
  read(chunk: PackChunk, signal: AbortSignal): Promise<Uint8Array>
}
```

The reader takes a pack row as an argument. In Phase B2 a test or a fixture gives the row. In Phase D the manifest gives it. The reader does not change between the two.

### 5.5 Loading a pack, and the episode contract

`loadPack(read, pack, own)` ships in Phase D with the manifest. It generalizes `loadEpisode`. It reads the pack's simulation-set content files, checks them as `loadGame` checks a file, and publishes one new snapshot.

```ts
/** Reads one pack's content files, once. Two calls share one read. A failed read is forgotten. */
export function loadPack(read: Read, pack: string, own: SimulationHost): Promise<Result<void>>
export const packLoaded: (pack: string, own: SimulationHost) => boolean
```

- `loadEpisode(read, episode, own)` keeps its signature. It calls `loadPack(read, 'episode-' + episode, own)`. Its three properties hold: a second call reads nothing, two calls share a read, and a failed read is tried again.
- `LoadOptions.later` keeps its type. With `later: true`, `loadGame` skips every row outside `boot`, which today means every row with an `episode`.
- `content(own, id)` keeps its error for a file of a pack that is not loaded, and names the pack.
- `Loaded.episodes` and `Loaded.episodesIn` become maps and sets by pack id. Both are internal.

### 5.6 The boot budget

The boot set is every file the page requests before the menu accepts input: `index.html`, the scripts and styles of the entry, the built `automata.json`, the boot rows and the largest message file of the six languages.

| Measure | Value | Result in `automata check` |
| --- | --- | --- |
| Target | 2 to 5 MB gzipped | A boot set above 5 MB is a warning that names the five largest files. |
| Hard cap | 10 MB gzipped by default | A boot set above the cap is a problem and fails the check. |
| Highest cap | 15 MB gzipped | `config/export.json` may raise a target's cap to 15 MB and no higher. |

The tool gzips each file with `node:zlib` at level 9 and adds the sizes. It needs no new dependency.

### 5.7 Pack budgets in `automata check`

Each row is a problem in the repository's form: a file, a line, a message with the number and its limit, and a fix.

| Check | Default limit | Fix the message gives |
| --- | --- | --- |
| A `zone` pack's download | 20 MB gzipped | "Move sectors into their own regions, or compress the textures." |
| A `sector` pack's download | 8 MB gzipped | "Split the region, or lower the texture dimensions." |
| An `episode` pack's download | 40 MB gzipped | "Move its zones into `zone` packs." |
| A `biome` pack's download | 15 MB gzipped | "Share textures with the base zone." |
| An `optional-wasm` pack's download | 5 MB gzipped | "Strip debug sections from the module." |
| Memory fit for each tier | `boot` plus the zone plus the two largest adjacent `sector` packs must fit the streaming budget of section 8.2 | "Lower the class of the largest assets, or split the region." |
| A boot row that names a file of another pack | none allowed | "Move the file to `boot`, or load the pack first." |
| A `needs` cycle, an unknown pack, an empty pack | none allowed | Names the rows. |
| A simulation-set file in a `sector` or `biome` pack | none allowed | "Move the file to the zone." |
| The target's file count and total size | the target's own, such as `itchLimits` | Existing message. Pack files and coarse files count. |

The defaults are *planned*. A project may lower any of them in `config/export.json`, as `targetLimits` lets it lower a target's limit today. The owner approved them (row `O8`).

---

## 6. The unified `AssetStore`

### 6.1 The contract

One contract holds transport and persistence. `AssetServer` receives it through its existing `read` option, so every loader, reference count and bundle stays as it is.

```ts
/** Where a game's bytes come from, and where they are kept between visits. */
export type AssetStore = {
  readonly id: 'web' | 'bundled' | 'memory' | (string & {})
  /** The bytes of one file. A store that persists answers from its cache when the digest matches. */
  read(file: StoreFile, signal: AbortSignal): Promise<Uint8Array>
  /** Whether a read would need no network. */
  has(file: StoreFile): Promise<boolean>
  /** Bytes kept between visits, and the room the host gives. `quota` is absent where the host does not say. */
  usage(): Promise<{ bytes: number; quota: number | undefined }>
  /** Deletes every kept file whose digest is not in `live`. Returns the bytes freed. */
  sweep(live: ReadonlySet<Sha256>): Promise<number>
  /** Deletes the least recently used kept files until `bytes` are free. Never deletes a digest in `keep`. */
  trim(bytes: number, keep: ReadonlySet<Sha256>): Promise<number>
}
export type StoreFile = { path: string; sha256: Sha256 | undefined; bytes: number | undefined }
```

In Phase B2 the store reaches `createAssetServer` through the `read` option it already has, and a function `storeSuite(makeStore)` holds the conformance checks, beside the existing `hostSuite`. In Phase D, `HostPort` gains one optional field, `assets?: AssetStore`, and a host that leaves it out gets the web store. The host contract then changes once, with the rest of Phase D's changes to it.

### 6.2 The web store

`webAssetStore({ fetch, caches, database, storage, now })` takes every browser handle as an argument. The module touches no global, so a Node entrypoint can import it (rule S22).

- **Bodies** go in the Cache API, in a cache named `automata:<game id>:assets`. The key is the digest, not the URL.
- **The index** goes in IndexedDB: one record for each digest, with its size, its pack and the time of its last use.
- **Fallbacks.** Where the Cache API is missing, bodies go in IndexedDB as blobs. Where both are missing, the store keeps nothing and reports `quota: 0`. A game still plays.
- **Integrity.** A body from the network is checked against its `sha256` with `crypto.subtle.digest` before it is kept. A mismatch is a `corrupt` failure (section 12.5). A body from the cache is trusted.
- **Quota.** The store keeps at most 60% of what `storage.estimate()` reports, and `trim` runs before a write that would pass it. The store never calls `storage.persist()` by itself. A game may call it as its own choice (row `O10`, approved as recommended).
- **The stale-hash sweep.** After the menu is interactive, the store runs `sweep` with the digests of the boot manifest and of every pack file it has kept. A digest that no current pack lists is deleted. An update that changes three textures deletes three bodies and downloads three.
- **Time.** `now` is injected. The times of last use never reach a simulation.

### 6.3 The bundled store, for Tauri and Capacitor

`bundledAssetStore({ read })` wraps one function that reads a file from the application bundle. `has` answers true. `usage` reports zero bytes kept. `sweep` and `trim` do nothing. A read has no network latency.

Everything above the store is the same object graph on all three hosts: the same `AssetServer`, the same ledger, the same decode pool, the same upload queue and the same eviction. A native host differs in one constructor argument.

The base commit has no Tauri host and no Capacitor host (*measured*). Phase B2 ships the contract, the bundled store and the conformance suite. The owner approved two small wrapper projects for the example, with their development dependencies (row `O5`). They are built in Phase F1, with the example they wrap. Until then, the proof of unit `S0b` and the gate of Phase B2 use a throwaway wrapper around a fixture page.

### 6.4 Two stores for tests and the example

- `memoryAssetStore(files)` holds bytes in a map. Unit tests use it.
- `throttledAssetStore(store, profile, clock)` delays and fails reads by a profile, on an injected clock. The named profile `slow4G` is 1.6 megabits a second down, 0.75 megabits a second up and 150 ms of latency. The profile `offline` refuses every read that `has` cannot answer. Tests get the same network on every engine, and the example gets a switch that a visitor can press.

---

## 7. Decode off the main thread, and uploads inside a frame budget

### 7.1 The decode pool

`createDecodePool({ spawn, count })` runs decode tasks in workers. `spawn` is injected, so the pool holds no global and a test passes a runner that decodes inline.

| Input | Decode | Result moved back |
| --- | --- | --- |
| PNG, WebP, JPEG | `createImageBitmap` inside the worker | An `ImageBitmap`, transferred. |
| KTX2 | Transcode to the compressed format the device supports | One `ArrayBuffer` for each mip, transferred. |
| GLB and splats | The existing `readModel`, in the worker | Typed arrays, transferred. |
| Built world | The existing `readBuiltScene`, and `JSON.parse` of `world.json` and `colliders.json` | Typed arrays and plain data. |

- The pool has one worker on `low` and `medium`, and two on `high` and `ultra`.
- A cancelled task returns nothing. The pool drops a late result by its ticket.
- The decode functions stay pure. `automata play`, `automata replay` and the tools call them inline through the same task type. The worker entry file is imported by the browser wiring only, so no Node entrypoint loads it (rule S22).
- The KTX2 transcoder needs the GPU's format list. It lives in `core/render`, which loads in `openRenderer` only.

### 7.2 KTX2 at run time

A compressed texture stays compressed in GPU memory. It takes four to eight times less memory than the same picture as RGBA8, and its upload costs less (*inferred*). It is the main way a large PBR set fits the ceilings of section 8.

- The runtime loads `.ktx2` for the `image` kind and transcodes to ASTC, ETC2 or BC7 by the device's support, with RGBA8 as the last choice.
- The transcoder binary comes from the pinned renderer library, which is already a dependency. Shipping that binary in a game's build is a new shipped file, which the owner approved (row `O3`).
- `automata prepare` may encode a source picture to KTX2 with an encoder found on `PATH`, as `automata export` finds `butler` today (*measured*, `packages/tools/src/targets/targets.ts`). A project without the encoder keeps its PNG and WebP files, and everything else in this spec still works. The owner approved the optional encoder (row `O4`).
- Unit `S0b` proves the transcoder on both back ends before any unit depends on it.

### 7.3 The upload queue

`createUploadQueue({ now })` holds upload jobs. The stage calls `drain(budgetMilliseconds)` once for each presented frame, before it draws.

```ts
export type UploadQueue = {
  add(job: UploadJob): UploadTicket
  /** Runs jobs in priority order until the next one would pass the budget. Returns what it spent. */
  drain(budgetMilliseconds: number): { milliseconds: number; jobs: number; waiting: number }
  cancel(ticket: UploadTicket): void
}
export type UploadJob = { priority: number; gpuBytes: number; estimateMilliseconds: number; run(): void }
```

- **During play** the budget is 2 ms a frame (`uploadBudgetMilliseconds: 2`).
- **While a loading screen is active** the budget is `Infinity`. The queue still returns to the page between jobs at least every 50 ms, so the bar and the live region keep updating.
- **Job size.** A texture uploads one mip at a time, smallest first. A mip above 512 pixels on a side uploads in bands of rows. A mesh buffer above 1 MB uploads in ranges. Unit `S0b` proves banded uploads on WebGPU and on WebGL2.
- **Estimates.** A job's estimate starts from its bytes and a rate for each device, and the queue corrects the rate from what each job took. The first frame after the page opens uses a low rate on purpose.
- **Overruns.** A job that cannot be split and exceeds the budget runs alone in its frame. The queue counts it. The gate of section 15.6 allows none above 4 ms on its five devices.
- `now` is injected. The stage passes the clock it already holds (`Surface.views.now`, *measured*).

### 7.4 Coarse first, full later

Each streamed asset may have a coarse form.

- **Textures.** The build writes `name.coarse.ktx2`: the same picture at 64 pixels on its longer side, with its mips. It is about 0.1% of the pixels of a 2048 pixel texture.
- **Meshes.** The coarse form is the model's last detail level, the one `pickLevel` already picks at a distance (*measured*). The build writes that level as its own small file.
- **Where coarse forms live.** Every coarse form of a zone is in the `zone` pack. After a zone's loading screen, every sector of the zone can draw. A sector that Mode B has not reached yet draws coarse. No sector draws as a hole.
- **The swap.** When the full form is uploaded, the stage swaps it in at a frame boundary and releases the coarse form. A mesh uses the existing `blendLevel`. A texture swaps with no blend in this spec.
- **Memory.** During a swap both forms are resident, and the ledger counts both.

Range requests into one KTX2 file were considered and refused. The Cache API cannot keep a partial response, so a ranged file could not be cached by digest.

---

## 8. The memory lifecycle

### 8.1 The residency ledger

`createResidencyLedger({ ceilingBytes, gpu })` knows every resident resource, its sizes, its owning packs and whether it is pinned.

- **Sizes.** `Loader.size(value)` already returns `{ bytes, gpuBytes }` and nothing reads it (*measured*). The asset server now calls it when an entry becomes ready, and each loader in `packages/3d` implements it.
- **GPU truth.** The ledger's GPU total is `RenderOwner.bytes()`, the counters that exist. The ledger does not keep a second GPU count. A test fails if the sum of the ledger's entries and the owner's fixed targets differs from `RenderOwner.bytes()`.
- **Pins.** A resource is pinned while any handle to it is held, or while a pack that owns it is required by Mode A. The boot pack is always pinned.
- **Zero references is not a drop.** Today an entry is dropped when its count reaches zero. With a ledger, it moves to the unpinned list and stays resident until the ledger needs its bytes. Walking back into a sector costs nothing. Without a ledger, `createAssetServer` behaves as it does today.

### 8.2 Ceilings for each tier

| Tier | Total memory ceiling (`L5`) | Reserve (*planned*, measured in `S0a`) | Streaming budget |
| --- | --- | --- | --- |
| `low` | 128 MB | 48 MB | 80 MB |
| `medium` | 200 MB | 64 MB | 136 MB |
| `high` | 350 MB | 96 MB | 254 MB |
| `ultra` | 512 MB | 128 MB | 384 MB |

- The **total memory ceiling** is the owner's number. It covers everything the page holds.
- The **tracked bytes** are what the ledger can count: decoded RAM of resident assets, bytes in flight, and `RenderOwner.bytes()`.
- The **reserve** is what the ledger cannot count: the engine's code, the script heap, the simulation and the web view itself. No web view reports it on iOS. Unit `S0a` measures it on real devices with the platform's memory tools and replaces the planned column.
- The **streaming budget** is the ceiling minus the reserve. The ledger keeps the tracked bytes at or under it.

The existing `tierBudgets` allows `gpuMB` of 160, 320, 640 and 1536 (*measured*). Those numbers are above the whole ceiling of each tier. This spec does not edit that table. The ledger enforces the lower of the two numbers, and Phase E decides the table's future with measurements (row `O7`, approved as recommended). Unit `S0a` measures the GPU bytes of each look at each tier with no streamed content, on the passes that Phase B1 leaves. Where a look already exceeds its ceiling, the unit reports it to the owner before `S3` starts (risk `R1`).

WebGL2 `medium-hdr` (*from the roadmap*) runs under the ceiling of `medium`. Unit `S0a` measures it as its own row.

The ceilings apply on every host, so a desktop build evicts at the same point as a phone and a bug shows on a developer's machine. No host may raise them before Phase E (row `O6`, approved as recommended).

### 8.3 Eviction

- **Order.** The ledger evicts unpinned resources in order of least recent use. Use is a counter that the ledger raises on each touch, not a time. Ties break by pack id, then by asset id. Equal calls in equal order evict equal resources.
- **When.** The ledger evicts before an allocation that would pass the streaming budget, and on `lifecycle.onPause`, when it drops every unpinned resource. A page in the background is the first one a phone ends.
- **Soft limit.** At 85% of the streaming budget, Mode B stops issuing new prefetches.
- **When pinned bytes alone exceed the budget.** The ledger never evicts a pinned resource. It asks the stage to shed the largest mip of the least recently used pinned textures, reports `memoryPressure` with the pack names to the inspector, and continues. `automata check` exists to make this case rare (section 5.7).
- **Two caches, two orders.** RAM and GPU residency follow the ledger. The bytes kept between visits follow the store's own `trim` (section 6.2). Evicting a texture from memory does not delete it from the persistent cache.

### 8.4 Disposal invariants

These hold after every release, and the stress tests of section 15.3 assert them.

1. When a pack's last lease is released and the ledger has evicted it, `RenderOwner.bytes().textures` and `.buffers` equal their values from before the pack loaded.
2. The count of `dispose` listeners, read as `packages/3d/tests/lib/render-memory.ts` reads it, equals its value from before.
3. No worker holds a transferred buffer of the pack.
4. No entry of the pack remains in the asset server, the ledger or the upload queue.
5. Releasing a lease twice is an error in development and does nothing in production.

The listener count stays a test-only read of the renderer's internals, as it is today. The ledger in a shipped game uses `textures` and `buffers` only.

### 8.5 A lost GPU device

When the renderer reports a lost device, the ledger marks every GPU resource as not uploaded and queues its upload again from its decoded copy, or from the store when the copy was dropped. The simulation does not notice.

---

## 9. The content streamer

The state machine, `prefetch`, `cancel` and the lease ship in Phase B2 as internals, because the stress tests of section 15.3 need them. `require` loads presentation sets in Phase B2. Its simulation-set step, `loadPack`, and the wiring of section 9.3 ship in Phase D.

### 9.1 Pack states

```text
idle -> fetching -> decoding -> uploading -> warming -> ready
  ^                                                       |
  +--------------------- evicted <---- released <---------+
any state before ready -> failed -> fetching (retry)
any state before ready -> idle (cancelled)
```

### 9.2 The contract

```ts
export type ContentStreamer = {
  state(pack: string): PackState
  /** Mode A. Loads a pack and what it needs, pins it and resolves when it is ready. */
  require(pack: string, signal?: AbortSignal): Promise<Result<PackLease>>
  /** Mode B. Starts a pack's presentation set with no pin. A later call replaces the priority. */
  prefetch(pack: string, priority: number): PackTicket
  cancel(ticket: PackTicket): void
  /** What the loading screen reads. */
  readonly progress: ReadableAtom<StreamProgress>
  /** Pipelines built during play for a pack that was ready. The tests expect none. */
  coldPipelines(): readonly string[]
}
export type PackLease = { readonly pack: string; release(): void }
export type StreamProgress = {
  readonly stage: 'download' | 'decode' | 'upload' | 'warm'
  readonly fraction: number
  readonly stages: Readonly<Record<'download' | 'decode' | 'upload' | 'warm', number>>
  readonly failure?: StreamFailure
}
```

- `require` loads a pack's simulation set through `loadPack` and its presentation set through the asset server.
- `prefetch` never calls `loadPack`. It cannot change what a tick reads.
- A `require` of a pack that Mode B already prefetched reuses every finished step.

### 9.3 Mode A through the load boundary

An explicit transition is a `requestLoad(simulation, id)`, as a portal to another environment is today. The host's `PrepareLoad` maps the id to its pack, calls `require`, and returns `{ activate, release }`. `createLoadBoundary` holds the simulation and the multiplayer room at the confirmed tick until the pack is ready. The shell shows the loading screen for as long as the boundary waits (section 12).

The boundary already predicts a load and discards a prediction that a rollback removes (*measured*). A predicted `require` that is discarded releases its lease.

---

## 10. Mode B: the spatial sector streamer

`sectorDepths` ships in Phase B2. The streamer of this section ships in Phase D, wired once onto Phase D's `StandardKits3D` and `defineScene` (*from the roadmap*). Its score and its bands are plain functions of positions and of the portal graph, so they do not depend on the scene API they are wired to.

### 10.1 Inputs

`createSectorStreamer({ streamer, world, now })` lives in `packages/worlds/src/streaming/`. At the base commit it would run as a prepare system, beside `sectorPresentation`. Phase D gives it its final place in a scene. Once for each presented frame it reads:

- the focus position, `position3D`, which is the player's or the camera's as the game chooses,
- the view direction, `lookDirection3D`,
- the time from the injected presentation clock.

It derives `velocity3D` from the last two focus positions. It reads a `SimulationView` and writes nothing to the simulation.

### 10.2 The portal graph

`sectorsSeenFrom` floods through open doors and returns every reachable sector (*measured*). Prefetch needs a distance. The occlusion index gains one function.

```ts
/** Each sector within `depth` portals of `sector`, with its depth. A closed door adds one to the depth. */
sectorDepths(sector: string, depth: number): ReadonlyMap<string, number>
```

A closed door does not stop prefetch, because a door opens in one tick. A sector pack also pulls the packs of its region's `dependencies`.

### 10.3 The score

The streamer gives each sector within three portals a score from four terms, all computed from the inputs of section 10.1:

- its portal depth from the focus sector,
- the distance from the focus to the nearest portal that leads toward it,
- the time to reach that portal at the current velocity,
- whether that portal lies inside a cone of 60 degrees around the direction of travel or the view direction.

The score orders prefetch. Equal inputs give equal scores. The score uses `core/numbers` and no random source.

### 10.4 Bands

| Band | Rule | Default |
| --- | --- | --- |
| Always wanted | The focus sector and every sector at depth 1. | Depth 1 |
| Enter | A sector at depth 2 or 3 becomes wanted when the time to its portal falls under the enter time, or its distance falls under the enter radius. | 2.5 s, 24 m |
| Exit | A wanted sector stops being wanted when its distance exceeds the exit radius and it has been outside for the linger time. | 36 m, 4 s |
| Minimum stay | A sector that became ready stays resident for at least this long, unless the ledger needs its bytes for a pinned pack. | 6 s |

The exit radius is 1.5 times the enter radius. A player who stands on a threshold and steps back and forth stays inside both bands, so no pack loads or unloads. A sector that stops being wanted is not evicted. It becomes unpinned, and the ledger evicts it only for bytes (section 8.3). The defaults are *planned*. Unit `S4b` tunes them on the fixture world. Phase E records the final values.

### 10.5 Fast travel and cancellation

A jump is a focus move to a sector more than three portals away, or a `requestLoad`.

1. The streamer cancels every ticket whose sector is not wanted at the new place. The asset server aborts those reads through the `AbortController` each entry already has (*measured*).
2. Finished steps stay. A texture that finished decoding is kept and becomes unpinned.
3. If the new place is in the same zone, its coarse set is resident, so play continues and the full set streams in.
4. If the new place is in another zone, the jump is a Mode A transition with a loading screen.

A cancelled download that is asked for again within two seconds counts as a thrash. The tests of section 15.4 expect a count of zero.

### 10.6 What Mode B never does

- It never blocks a tick or a frame.
- It never shows a loading screen.
- It never loads a simulation-set file.
- It never compiles a pipeline outside an idle slice (section 11.3).

---

## 11. Shader and pipeline pre-warming

### 11.1 What a pack declares

A pack file lists `pipelines`: the ids of the pipeline entries its materials and looks need. The build derives the list in two steps.

1. **From the files.** The build reads the pack's materials and the game's looks, and makes the entries as `warmMaterials` and `warmLooks` make them today.
2. **From a recording.** `automata` can record the pipelines a playtest built while each pack was active, as `looks.generated.json` was recorded (*measured*). The build adds the recorded ids.

### 11.2 When warming happens

- **At a zone's loading screen.** The `warming` state builds every pipeline of the zone pack and of all its `sector` packs. After the screen, no sector of that zone needs a compile.
- **At boot.** As today, with the built-in list.
- **In idle slices, during play.** Only a `biome` pack or a neighbouring zone's pack warms during play.

### 11.3 Idle slices

`warm` gets its frame scheduler as an argument. Today it calls the global `requestAnimationFrame` (*measured*).

```ts
export type FrameScheduler = { nextFrame(): Promise<void>; headroomMilliseconds(): number }
```

During play the warmer builds at most one pipeline in a frame, and only when the last frame left at least 4 ms of headroom. It uses the back end's asynchronous pipeline creation where the device has it. On a device that has none, a build blocks the frame, so the warmer builds nothing during play, and that device warms at loading screens only.

### 11.4 The cold pipeline report

The pack lists, the warming at loading screens and this report ship in Phase D.

The program manager records whether each pipeline is built (*measured*, the `built` field in `programManager`), so it can report a first build (*inferred*). When a build happens during play for a pack that was `ready`, the streamer records the id in `coldPipelines()`. The tests of section 15.4 walk the example's route and expect an empty list. A non-empty list names what to add to the pack.

### 11.5 The lock and the proof, in Phase E

Phase E locks `looks.generated.json` after its last change to a pass or a shader. A lock before that would be recorded twice.

The warm report gains one number, `waiting`: the pipelines of the ready packs that are not built when play begins or resumes. The proof is `waiting === 0` at every boot and every zone transition of the 3D sample's route and of the fixture route, with an empty `coldPipelines()` at the end of each. Phase F1 repeats the check on the example. It runs once, on each device of section 15.6, on Ultra where the device offers it and on WebGL2 `medium-hdr`.

---

## 12. Loading screens

### 12.1 The hard gate

**No unit creates or changes `Loading.svelte`, `Picture.svelte` or any new loading component before the owner approves mockups at real device sizes.** This is row `O9`, the one row of section 18 that is still open. The owner's sign-off on this spec does not approve the mockups, because they do not exist yet.

Unit `S0c` makes the mockups in Phase B2 and asks for the approval there. Unit `S2b` builds the UI once, in Phase D, on Phase D's shell overlay stack and its `modes` and `signal` (*from the roadmap*). `S2b` cannot start before the approval is in the approval record. Phase B2 changes no file under `packages/shell/src/loading/`.

The mockups show each state at each size, in both orientations where the game allows both.

| # | State |
| --- | --- |
| M1 | Cold boot with no art: word, bar and tip. |
| M2 | Cold boot with art and a tip. |
| M3 | Zone transition with the zone's own art. |
| M4 | Shader pre-warm, where no download is left. |
| M5 | Slow connection: the same screen after 10 s. |
| M6 | Offline, with **Try again** and **Main menu**. |
| M7 | Failed download that is not offline. |
| M8 | Each of M1 to M7 with Less motion on. |
| M9 | M2 and M6 at Bigger text 2, in Japanese and in Spanish. |

| Device size | CSS pixels |
| --- | --- |
| Small phone | 375 by 667, upright and sideways |
| Large phone | 430 by 932, upright and sideways |
| Tablet | 820 by 1180, upright and sideways |
| Desktop | 1440 by 900 |
| Wide desktop | 2560 by 1080 |

Everything in sections 12.2 to 12.7 describes behavior, in the terms of the base commit. Phase D may give a part another name or another place in the overlay stack. Where a mockup and this text disagree after approval, the approved mockup wins and the text is corrected.

### 12.2 Three kinds of screen

| Kind | Shown | Over |
| --- | --- | --- |
| `boot` | From the first frame until the menu is ready. | The empty page. |
| `transition` | While a load boundary waits for a `zone` or `episode` pack. | The last frame of the place that is left. |
| `warm` | While pipelines build and no download is left. | The last frame, or the transition's art. |

### 12.3 Stage progress

The bar reads `StreamProgress`. Each stage's fraction comes from counted work and never from time.

| Stage | Fraction | Share of the bar |
| --- | --- | --- |
| `download` | Bytes received over the bytes the manifest lists. A cached file counts at once. | 0.55 |
| `decode` | Source bytes decoded over the total. | 0.15 |
| `upload` | GPU bytes uploaded over the estimate. | 0.20 |
| `warm` | Pipelines built over the pack's list. | 0.10 |

- The bar never moves back, as today.
- A load with nothing to download gives that share to the stages that remain, so the bar still fills evenly.
- The same pack on the same cache state gives the same sequence of values. A test records the sequence.
- `createLoading(withStage)` keeps its 0.9 and 0.1 split for a game with no packs, so every existing journey passes unchanged.

### 12.4 Delay, dwell and fade

| Time | Value | Source |
| --- | --- | --- |
| Show delay | 300 ms | Exists today. A load that ends sooner shows no words (journey B54). |
| Minimum dwell | 600 ms once the words are shown | *Planned.* Today an episode that loads in 350 ms flashes its screen for 50 ms. |
| Fade-out | 200 ms | *Planned.* Equals the picture's existing fade-in. |

- Every time is multiplied by the player's Less motion setting, `--mo`. At 0 the screen appears and leaves with no fade.
- The timers come from an injected clock. The component calls no timer of its own. The existing `shell/tests/lib/hand-clock.ts` drives them in tests.
- The simulation resumes when the pack is ready. The dwell and the fade delay only the removal of the screen, and input reaches the game when the fade ends.

### 12.5 Failure and recovery

| Failure | Cause | What the player sees |
| --- | --- | --- |
| `offline` | The host reports no connection, and the store cannot answer from its cache. | The offline message, **Try again**, and **Main menu** on a transition. |
| `timeout` | No byte arrived for 20 s. | The slow-connection message, **Try again**. |
| `corrupt` | A body did not match its digest. | The failed message, **Try again**. The bad body is not kept. |
| `missing` | The server has no such file. | The failed message with the existing problem text in development. |
| `quota` | The device refused to keep a file. | Nothing. The game plays and keeps nothing between visits. |

- Before it shows a failure, the streamer retries three times, after 1 s, 2 s and 4 s, on the injected clock.
- When the host reports that the connection is back, the streamer retries at once.
- A retry downloads only what is missing. Every finished file is already kept by its digest.
- A pack that is whole in the persistent cache loads with no connection.
- **Main menu** on a failed transition cancels the load boundary and returns to the menu, which is in the boot pack.

### 12.6 Accessibility

- The screen's text region has `role="status"` and `aria-live="polite"`. It announces the loading word once when it appears, and the progress at 25%, 50% and 75% at most once every five seconds.
- The bar keeps `role="progressbar"` with `aria-valuenow`, as `Progress.svelte` has today.
- A failure is announced with `role="alert"`, and focus moves to **Try again**.
- The game's root has `aria-busy="true"` while a screen is shown.
- When the screen leaves, focus returns to the control that had it, or to the first control of the menu.
- Tips change every eight seconds. Only the first tip is announced. At Less motion 0 the tip does not change.
- Text and bar meet the contrast ratios that `shell/src/previews/measure.ts` already checks.
- Before the player's settings are read, the screen follows the device's own reduced-motion setting.
- The words follow the existing order: the device's language until the player's is known, then the player's.

### 12.7 Input, layout, art and tips

- The screen takes no input while it loads, as today.
- **Try again** and **Main menu** answer touch, Enter and Space, and the main button of a gamepad. Arrow keys and the gamepad's stick move between them. Each target is at least 44 CSS pixels on a side.
- The layout respects `platform.screen.safeArea`, Bigger text (`--ts`), the writing direction of the language and the existing line-break rule for Japanese and Chinese.
- **Art.** `loadingArt` gains an optional `packs` record, from a pack id to an image. `loadingArtFor` looks up the pack first, then the level, then the episode, then `picture`. The art of a pack must be in `boot` or in a pack that is already loaded, and `automata check` says so.
- **Tips.** `loadingTips` stays. `loadingTipsFor` is an optional record from a pack id to a list of tips, used for that pack's transition.
- Both fields are optional additions to the page file, approved with no format bump (row `O2`). They ship in Phase D with the UI that reads them.

New shell words, in all six languages, with the translator's notes file: `loadingOffline`, `loadingOfflineBody`, `loadingSlow`, `loadingFailed` and `loadingFailedBody`. The existing `loading`, `tryAgain` and `mainMenu` are reused. Stage words are added only if an approved mockup shows them.

---

## 13. Determinism and the framework rules

### 13.1 Rules

| # | Rule | How it is held |
| --- | --- | --- |
| D1 | A simulation tick never reads a pack state, a ledger value, a progress value or a clock of streaming. | The streamer, the ledger and the stores are not reachable from `Simulation` or `SimulationView`. A type test fails if a simulation module imports them. |
| D2 | Simulation-set files enter at a load boundary only. | `prefetch` cannot call `loadPack`. `automata check` refuses a simulation-set file in a `sector` or `biome` pack. |
| D3 | Presentation timing changes no state hash. | The four-schedule replay test of section 15.5. |
| D4 | Every timer, clock and frame callback is injected. | New modules take `now`, a clock or a `FrameScheduler`. A lint rule refuses `Date.now`, `performance.now`, `setTimeout`, `requestAnimationFrame` and `requestIdleCallback` in the new modules outside their wiring files. |
| D5 | Eviction is a function of the order of calls. | The ledger uses a use counter and fixed tie-breaks. A unit test replays a recorded call list and expects the same evictions. |
| D6 | An `optional-wasm` module whose output a tick can read loads at a load boundary, and a replay loads it at the same tick. | The module's pack is required through `requestLoad`. |
| D7 | No module holds mutable state at its top level. | Factories only. A test makes two stores, two ledgers and two streamers on one page and expects each to count its own. |
| D8 | No Node entrypoint loads `three` or `core/render` (rule S22). | The upload queue, the transcoder and the warmer live in `core/render`. The store, the ledger, the streamer and the pack loader are plain code. The existing Node import test gains the example and the new entrypoints. |
| D9 | Names use full words, with `2D` or `3D` only on one half of a real pair. | The API characterization snapshot, reviewed in each unit. |
| D10 | Each module stays under its line ceiling. | Section 16 and `bun scripts/check-line-budgets.ts`. |

### 13.2 Multiplayer

A load boundary already holds the room while one peer reads (*measured*). A zone transition in a room waits for every peer's pack. Mode B is local to each peer and is never synchronized, because it changes no state.

---

## 14. The public example

`examples/streaming` is a small standalone playable example that shows one thing: content arriving while you play. It is built once, in Phase F1, on the locked `M5.0` public API. Before F1, the units test against fixtures under their own packages' `tests` folders, and no public example, guide or skill teaches an API that Phase D may still change.

- **Boot.** A menu in the boot pack, under the 5 MB target.
- **Zone `harbor`.** Three sectors in a row, joined by two portals, one of them a door. Walking from the first to the third shows Mode B: the next sector sharpens before the portal is crossed.
- **Zone `mine`.** A boat at the end of the harbor travels to the mine. The travel is a Mode A transition with a loading screen and the zone's own art.
- **Biome `harbor-night`.** A lever changes the harbor to night, from a `biome` pack that was prefetched.
- **Pack `carve`.** A small presentation-only WASM module, loaded on first use. It stands in for the live-Boolean module of Phase C.
- **A developer panel.** Pack states, the ledger's bytes against the tier's budget, the upload time of the last frame, and three switches: the `slow4G` profile, the `offline` profile and "evict everything unpinned".
- **Words.** Complete message files in `en`, `es`, `pt`, `ja`, `zh` and `ko`, which `automata check` verifies.
- **Input.** Touch first, with gamepad, keyboard and mouse in the menu and in play.
- **With it.** A readme, a Site preview, an update to the [feature map](../features.md), as "What counts as done" in the queue asks, and the two wrapper projects of row `O5`.

The example's textures are generated or come from the existing MIT presets, so it adds no large binary to the repository.

---

## 15. Milestones, units and gates

### 15.1 Rules for every unit

- A unit is one pull request on its own branch, with its tests first.
- A unit names its observable result before its code.
- A unit that adds a module adds its row to section 16 and, in `packages/3d`, its line in `modules.json`.
- A unit that changes what a player sees attaches real screenshots from phone, tablet and desktop in the supported orientations.
- A rendering unit follows the "3D rendering PRs" rules of `AGENTS.md`, including flat GPU bytes and listener counts.
- No unit publishes, tags or deploys.

### 15.2 The units, by phase

The units keep the names `S0` to `S5` of decision `L9`. The number says what a unit belongs to. The phase says when it runs. Unit `S0d`, the owner's answers, closed on 2027-01-02 (section 18).

| Unit | Work | Needs | Observable result |
| --- | --- | --- | --- |
| **Phase B2** | **Streaming internals and the mockup approval. No public API, UI or example changes.** | | |
| S0a | Baseline report: boot bytes of each public example, GPU bytes of each look at each tier and on `medium-hdr`, the reserve on real devices, upload time for each texture size, and every compile during a walk of the 3D sample. | Phase B1 | A report under `docs/superpowers/audits/streaming/`, with the reserve column of section 8.2 filled. |
| S0b | Four proofs, each a throwaway branch and a page of results: KTX2 on WebGPU and WebGL2, banded uploads, a Worker under the project's bundler with the Node import test still passing, and the Cache API inside an iOS WKWebView. | Phase B1 | Each proof states yes or no with its measurement. A no changes the matching section before the unit that depends on it. |
| S0c | Loading-screen mockups M1 to M9 at the five device sizes. | Phase B1 | The owner's approval of row `O9` in the approval record. |
| S1b | `AssetStore`, `memoryAssetStore`, `throttledAssetStore` and `storeSuite`. | S0b | The suite passes on the memory store. |
| S1c | `webAssetStore`: Cache API, IndexedDB, integrity, quota, sweep and trim. | S1b | A second visit of the fixture downloads no pack byte. After a change of three files, three bodies are deleted and three are fetched. |
| S1d | `bundledAssetStore`. | S1b | The fixture plays from a folder with no server and no cache, and passes `storeSuite`. |
| S1f | The `pack` kind at format 1, `createPackReader`, and a pack writer in the tools that hashes files, writes coarse forms and records sizes. | S1b | A written pack reads back with equal digests. A changed byte fails the read with `corrupt`. |
| S3a | `createResidencyLedger`, `Loader.size` in use, ceilings and LRU eviction. | S1f | The ledger's total equals `RenderOwner.bytes()` plus counted RAM. The recorded-call test gives equal evictions. |
| S3b | `createDecodePool` and worker decode for pictures, models and built worlds. | S3a | No decode task longer than 4 ms runs on the main thread during play, measured on the fixture. |
| S3c | `createUploadQueue` with the frame budget, and banded uploads. | S3a | Upload time for each frame on the Mac of Gate B2: 99th percentile at most 2 ms, none above 4 ms. Phase E repeats the measurement on all five devices. |
| S3d | KTX2 at run time, coarse forms and the swap. | S3b, S3c | A fixture sector draws coarse in the first frame and full after its pack arrives. No frame waits. |
| S3e | Trim on pause, and recovery from a lost device. | S3a | After a pause, unpinned bytes are zero. After a forced device loss, the scene returns with equal bytes. |
| S3f | The `ContentStreamer` state machine: `require` for presentation sets, `prefetch`, `cancel` and the lease. | S3a, S1f | The pack cycle and the cancel storm of section 15.3 pass on fixture packs. |
| S4a | `sectorDepths` on the occlusion index. | none | Unit tests on a built world of the 3D examples, including closed doors. |
| **Gate B2** | | All B2 units | The zero-leak stress tests pass on Apple WebKit on a Mac. The API snapshot shows no changed public name. `O9` is approved, or the report says it is still open. Phase C may start when the stress tests pass. It does not wait for `O9`. |
| **Phase D** | **The public parts, each built once on Phase D's structures.** | | |
| S1a | Manifest format 3 in Phase D's auto-discovered boot-split manifest, `loadPack`, and `loadEpisode` on top of it. | Gate B2, Phase D's manifest | Every existing episode journey passes. A format 2 game loads with equal content and equal state hashes. |
| S1e | `automata export` writes split manifests. `automata check` reports the budgets of sections 5.6 and 5.7. | S1a | A fixture over each limit fails with its message. |
| S1g | `HostPort.assets`. | S1a | A host with no `assets` gets the web store. A host with the bundled store makes no request. |
| S2a | The loading model: stages, delay, dwell, fade, retry and failure, on an injected clock, as state on Phase D's `modes` and `signal`. | S1a, Phase D's overlay stack | Unit tests record the progress sequence and every timer. |
| S2b | `Loading.svelte` and its parts, once, as the approved mockups show them. | S2a, `O9` approved | Screenshots at the five sizes match the mockups. The accessibility checks of section 12.6 pass. |
| S2c | Zone and episode transitions through the load boundary. | S2a | A transition holds the simulation at one tick, shows the screen and resumes. A replay gives equal hashes. |
| S2d | Offline and retry journeys on the `slow4G` and `offline` profiles. | S2b, S2c | Section 15.4, rows 1 to 5. |
| S4b | `createSectorStreamer`, wired onto `StandardKits3D` and `defineScene`: score, bands, cancellation. | S2c, Phase D's scene API | A walk of a fixture world has every next sector ready before its portal. The threshold test loads nothing twice. |
| S4c | Pack `pipelines` lists, warming at loading screens and in idle slices, `coldPipelines()` and the `waiting` count. | S2c | The fixture route reports no cold pipeline. |
| S4d | The zero-thrash and zero-hitch tests, and the four-schedule determinism test. | S4b, S4c | Section 15.4, rows 6 to 9, and section 15.5. |
| **Gate D** | | All D units | The owner reviews the loading screens on real devices. The public names of this spec are part of the API that Phase D locks for `M5.0`. |
| **Phase E** | **The lock and the proof, once.** | | |
| S5c | Lock `looks.generated.json`. Run the real-device gate of section 15.6, with the proof of section 11.5. Tune the budgets of sections 7.3, 8.2 and 10.4 and record the final values. | Gate D, Phase E's last pass change | A report with numbers and screenshots from each device. `waiting === 0` on each. |
| **Gate E** | | S5c | Every number of section 15.6 is at or under its limit on every device. |
| **Phase F1** | **The public example, once, on the locked `M5.0` API.** | | |
| S5a | `examples/streaming`, its readme, its six message files and the two wrapper projects. | Gate E, the `M5.0` API lock | `automata check` passes. The example plays on touch, gamepad, keyboard and mouse. |
| S5b | The stress, slow-4G, offline and determinism suites on the example, as commands a contributor can run. | S5a | Section 17. |
| S5d | Guides, the API reference, the feature map, the skills and the Site preview. | S5b | The docs checks pass. |
| **Gate F1** | | S5a, S5b, S5d | The owner's review, before `M5.0`. |

Inside Phase B2, `S4a` needs nothing and the `S3` units need `S1f` only. A late answer to `O9` delays no unit of Phase B2.

### 15.3 Zero-leak stress tests

The tests run on fixture packs at Gate B2 and again on the example in Phase F1. "The harbor" and "the mine" are the two zones of either. The zone ping-pong and the sector walk need the transitions and the streamer of Phase D, so they first run at Gate D. The soak runs in Phase E.

| Test | Steps | Expects |
| --- | --- | --- |
| Pack cycle | Require and release each pack 100 times, with an eviction after each release. | `textures`, `buffers` and the listener count equal their first values exactly. The asset server, the ledger and the queue are empty of the pack. |
| Zone ping-pong | Travel between `harbor` and `mine` 50 times. | The same, measured in the harbor each time. |
| Sector walk | Walk the harbor end to end 100 times at the `low` ceiling. | Tracked bytes never exceed the streaming budget. No pinned resource is evicted. |
| Cancel storm | Start and cancel each prefetch 200 times at random points, from a seed. | No worker holds a buffer. No entry remains. Bytes equal the baseline. |
| Persistent cache | Run the pack cycle across 20 page reloads. | The bytes kept do not grow after the first reload. |
| Soak | Play the route for 30 minutes on each device of section 15.6. | Tracked bytes plus the reserve stay under the tier's ceiling. The page is not ended by the system. |

### 15.4 Network, thrash and hitch tests

The throttled store gives the same network on Chromium, Firefox and WebKit. The tests run on a fixture game in Phase D and again on the example in Phase F1.

| # | Test | Expects |
| --- | --- | --- |
| 1 | Cold boot on `slow4G`. | The screen shows its words after the delay. The bar never moves back. The menu appears when the boot set is in. |
| 2 | Warm boot on `slow4G`. | No request for a pack byte. No loading words for a load under 300 ms. |
| 3 | The connection drops halfway through a zone. | Three retries on the clock, then the offline screen. **Try again** after the connection returns finishes the load and downloads only the missing files. |
| 4 | A body with a wrong digest. | The body is not kept. The failed screen shows. A retry with the right body succeeds. |
| 5 | Offline with the zone already kept. | The transition succeeds with no request. |
| 6 | Step across one portal 100 times. | No download, no upload and no eviction after the first crossing. The thrash count is zero. |
| 7 | Fast travel across the harbor while three prefetches are in flight. | The three reads are aborted. The destination draws coarse at once and full within the time the gate records. |
| 8 | Walk the route on each look and tier. | `coldPipelines()` is empty. |
| 9 | The same walk with frame times recorded. | No frame over 33 ms that the queue, the decode pool or the warmer caused, on the devices of section 15.6. |

### 15.5 Determinism tests

One recorded input file of the fixture world runs under four schedules. Phase F1 adds a recorded file of the example.

| Schedule | Streaming |
| --- | --- |
| Eager | Every pack is resident before the first tick. |
| Streamed | The default. |
| Throttled | The `slow4G` profile. |
| Adversarial | Random delays and forced evictions from a seed. |

The state hash at every tick is equal across the four. The test also runs in plain Node with `automata replay`, where no renderer loads.

### 15.6 Real-device gates

Emulation cannot establish device performance, as `AGENTS.md` says. The full gate runs once, in Phase E, on five devices. Gate B2 runs its stress tests on the Mac alone.

| Device | Checks |
| --- | --- |
| A Mac with an Apple M1, in Apple WebKit | `pnpm test:browser:3d:webkit`, the stress tests, the walk with camera motion, flat GPU bytes and listener counts, and the proof of section 11.5 on Ultra and on WebGL2 `medium-hdr`. |
| An iPhone SE | The smallest memory of the set. The soak at the `low` ceiling, the upload budget, the transition time with a warm cache, and the loading screens in both orientations. |
| An iPhone Pro Max | The same checks at the tier the device selects, in mobile Safari and in a Capacitor iOS WKWebView with the bundled store. The system does not end the process. |
| A Samsung S25 | The same checks in the device's own browser, and the proof of section 11.5 on WebGL2 `medium-hdr`. |
| A sixth-generation iPad Mini | The walk, the screens upright and sideways, and the soak. |

The bundled store in a Tauri window runs the pack cycle and the walk on the Mac.

The gate report states each number beside its limit: the boot size, the transition time, the upload percentiles, the peak tracked bytes, the reserve and the `waiting` count.

---

## 16. Line budgets and modules

Counts are estimates of lines added, as the budget script counts them. The ceiling is the limit each unit must stay under, which is below the script's warning of 500.

| Module | Package | Exists | Adds | Ceiling | Units |
| --- | --- | --- | --- | --- | --- |
| `kinds` (`manifest.ts`) | core | yes | 80 | as today plus 80 | S1a |
| `content` (`load-game-content.ts`, new `load-pack.ts`) | core | yes, 757 raw lines | 60 net | no growth in `load-game-content.ts` | S1a |
| `asset-stores` | core | new | 380 | 450 | S1b, S1c, S1d |
| `packs` (`pack.ts`, the reader) | core | new | 160 | 250 | S1f |
| `residency` | core | new | 260 | 350 | S3a, S3e |
| `streaming` | core | new | 320 | 400 | S3f, S2c, S4c |
| `decode-pool` | core | new | 180 | 250 | S3b |
| `assets` (`server.ts`) | core | yes, 473 raw lines | 40 | 480 | S3a |
| `render/uploads` | core | new | 220 | 300 | S3c |
| `render/programs` (`warm.ts`) | core | yes | 40 | as today plus 40 | S4c |
| `render/compressed-pictures` | core | new | 200 | 280 | S3d |
| `loading` | shell | yes, 228 raw lines | 240 | 480 | S2a, S2b |
| `files` (`episode.ts`) | shell | yes | 30 | as today plus 30 | S2c |
| `progressive-detail` | 3d | new, listed in `modules.json` after `detail-levels` | 220 | 300 | S3d |
| `occlusion` | worlds | yes, 327 raw lines | 60 | 400 | S4a |
| `streaming` | worlds | new | 330 | 420 | S4b |
| `packs` | tools | new | 360 | 450 | S1f, S1e |
| `targets` (`build.ts`) | tools | yes, 357 raw lines | 40 | 420 | S1e |

`content` is the one module already near its limit by raw count. Unit `S1a` measures it with the budget script first. If `loadPack` would pass the warning, the unit moves the episode and pack code into `load-pack.ts` in its first commit, with no behavior change, before it adds anything.

The folders are those of the base commit. Phase D may move a module when it redraws package boundaries. A move changes no contract of this spec, and Phase D's spec records it.

Rollback is the reverse of the Needs column. Each milestone is opt-in at run time: a game that lists no packs, with no ledger passed to the asset server, runs the code paths of the base commit.

---

## 17. Verification commands

```sh
# Every unit
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts
git diff --check

# Phase B2: stores, packs, memory, decode and uploads
pnpm test:pkg core
pnpm test:pkg tools
pnpm test:browser:3d
pnpm test:browser:3d:webkit

# Phase D: manifest, loading screens, transitions and the sector streamer
pnpm test:browser loading-tip loading-screens transitions offline-retry

pnpm test:browser:3d
pnpm test

# Phase E: the lock and the proof, on each device of section 15.6
pnpm test:browser:3d:webkit
node scripts/preview.ts build <empty-output-directory>

# Phase F1: the example
(cd examples/streaming && node ../../packages/tools/dist/bin.js check)
node scripts/preview.ts build <empty-output-directory>
```

The scripts exist at the base commit (*measured*, the root `package.json`). The journey names after `loading-tip` are *planned*, and each unit writes the file it names. The four-schedule test and the Node import test run inside `pnpm test`.

---

## 18. The owner-approval checklist

The owner answered ten of the eleven rows on 2027-01-02. Row `O9` is open. An approval covers what its row says and nothing more.

| # | Subject | Status | What was approved | Ships in |
| --- | --- | --- | --- | --- |
| O1 | **Manifest format 2 to 3**, the new `pack` kind, and `wasm` as an asset kind (section 5.4). | **Approved 2027-01-02** | The bump, with the identity upgrade from format 2. | `pack` kind: B2. Format 3 and `wasm`: D. |
| O2 | **Two optional fields in the page file**: `loadingArt.packs` and `loadingTipsFor` (section 12.7). | **Approved 2027-01-02** | Both fields, with no page format bump. | D |
| O3 | **The KTX2 transcoder binary** from the pinned renderer library, shipped in a game's build (section 7.2). | **Approved 2027-01-02** | Shipping the binary. No package is added. | B2 |
| O4 | **An optional KTX2 encoder found on `PATH`** for `automata prepare` (section 7.2). | **Approved 2027-01-02** | The optional encoder, found as `butler` is found. No package is added. | B2 |
| O5 | **Two wrapper projects for the example**, Capacitor and Tauri, with their development dependencies (section 6.3). | **Approved 2027-01-02** | Both wrappers and their development dependencies. Each dependency is named in the pull request that adds it. | F1 |
| O6 | **Ceilings on desktop hosts** (section 8.2). | **Approved 2027-01-02**, as recommended | One ceiling on every host. No host raises it before Phase E. | B2 |
| O7 | **The existing `tierBudgets` table**, which allows more GPU memory than the whole ceiling of each tier (section 8.2). | **Approved 2027-01-02**, as recommended | The table stays. The ledger enforces the lower number. Phase E decides the table with the measurements of `S0a`. | B2, then E |
| O8 | **The boot budget and the default pack budgets** (sections 5.6 and 5.7). | **Approved 2027-01-02**, as recommended | Warn above 5 MB gzipped. Fail above 10 MB. A project may raise the cap to 15 MB and no higher. The pack defaults of section 5.7. | D |
| O9 | **The loading-screen mockups** M1 to M9 at the five device sizes (section 12.1). | **Open. Gated on the owner's visual approval.** | Nothing yet. The mockups are made in unit `S0c`. No `Loading.svelte` work starts in Phase D before this row is approved. | Approval: B2. UI: D. |
| O10 | **`storage.persist()`**, which can show a prompt in some browsers (section 6.2). | **Approved 2027-01-02**, as recommended | The store never calls it by itself. A game may call it as its own choice. | B2 |
| O11 | **The queue edit.** `docs/queue.md` names the six phases, with B1, B2, F1 and F2, and links this spec. This spec changes no workflow file. | **Approved 2027-01-02** | The queue edit. It lands in the pull request that adds this spec. | With this spec |

A need that no row covers gets a new row and waits for the owner. That includes any other dependency, any workflow file, any other format and any picture that replaces an approved one.

---

## 19. Risks and calls made in writing

### 19.1 Risks

| # | Risk | Response |
| --- | --- | --- |
| R1 | A look at a tier already uses more GPU memory than its ceiling, before any streamed content. | `S0a` measures every look and tier first. The owner decides before `S3` whether the look's targets shrink or the tier is not offered on that device class. |
| R2 | The reserve cannot be measured well, because no web view on iOS reports its own memory. | `S0a` measures from outside the page with the platform's tools. The soak of section 15.3 is the proof that matters: the process survives. |
| R3 | A single upload cannot be split on one back end. | `S0b` proves banded uploads. If one back end fails, that back end caps streamed textures at the size one band can hold, and `automata check` says so. |
| R4 | The Cache API is missing inside a web view that serves the game from a custom address. | `S0b` tests it. The bundled store needs no cache. The web store falls back to IndexedDB, then to nothing. |
| R5 | A synchronous pipeline build during play on a device with no asynchronous creation. | Those devices warm at loading screens only (section 11.3). The zone pack lists the pipelines of all its sectors. |
| R6 | A pack's pipeline list misses a variant. | `coldPipelines()` names it in the test of the route. A recording adds it. |
| R10 | A structure of Phase D differs from what this spec assumes of it. | The B2 internals take their inputs as arguments: a pack row, a store, a clock, positions and a graph. They name no Phase D type. Only the Phase D units of section 15.2 attach to Phase D's structures, and they are written after those exist. |
| R11 | Phase C content is produced before packs are public. | Phase C writes its assets in the source forms the pack writer of `S1f` reads. The packing itself runs in Phase D, with no change to an asset. |
| R7 | The minimum dwell makes a fast transition feel slow. | The dwell applies only after the words showed, which already means the load took over 300 ms. The mockup review sets the final value. |
| R8 | A file added to `boot` by mistake grows the first download. | The boot budget fails the check, and the message lists the five largest files. |
| R9 | Phase C needs a pack kind that is not listed. | The kind list is one enum in one file. A new kind is a reviewed addition, not a format bump. |

### 19.2 Calls made in writing

Each is the writer's call. The owner may overrule any.

1. **Packs are the one unit of residency.** Mode B streams `sector` packs that the build derives from regions. It does not stream single assets by distance. One state machine serves both modes.
2. **Coarse forms are separate small files, not ranges into one file.** A ranged response cannot be kept in the Cache API.
3. **A sector that is no longer wanted is unpinned, not evicted.** Only the ceiling evicts. Walking back costs nothing.
4. **"Uncapped" during a loading screen means no 2 ms budget.** The queue still returns to the page at least every 50 ms so that the screen updates.
5. **The zone pack warms the pipelines of all its sectors.** Play inside a zone needs no compile.
6. **The ceilings of `L5` are total memory, and the ledger enforces the ceiling minus a measured reserve.**
7. **The listener count stays a test-only read.** Production code does not read the renderer's internals.
8. **The web store takes browser handles as arguments and lives in `core`.** A game with no shell can use it.
9. **The store contract ships without a native host in the repository.** The bundled store is the whole native difference.
10. **Textures swap from coarse to full with no blend.** A blend needs a sampler change that belongs to Phase E.
11. **The `ContentStreamer` state machine is a Phase B2 internal.** The roadmap's list for B2 does not name it. The stress tests of Gate B2 cannot require and release a pack without it. Its public wiring waits for Phase D.
12. **The pack kind ships at format 1 in Phase B2, before the manifest bump.** A pack file is new, so it needs no upgrade. The manifest changes once, in Phase D.
13. **`waiting` is a new number on the warm report.** The base commit has no such count.
14. **Phase C may start when the Gate B2 stress tests pass.** It does not wait for the mockup approval, which gates only unit `S2b`.

---

## 20. Where the base commit differs from the planning text

| Planning text | Base commit | What this spec does |
| --- | --- | --- |
| "Pre-3a", "Step 3a" and "Step 3b". | The queue has no step with those names. | Uses the six phase letters and records the older names once, in section 1.2. |
| Tracked GPU counters `textures`, `buffers` and `listeners`. | `RenderOwner.bytes()` gives `textures` and `buffers`. Listener counts are read in test code only. | Sections 8.1 and 8.4. |
| A per-tier memory table to integrate with. | `tierBudgets` allows more than the new ceilings. | Section 8.2 and row `O7`. |
| The portal graph of `worlds/src/occlusion/`. | `sectorsSeenFrom` gives reachability, not distance. | Section 10.2 adds `sectorDepths`. |
| Worker decode and KTX2 as things to extend. | Neither exists at run time. | Units `S0b`, `S3b` and `S3d` build them. |
| Capacitor and Tauri hosts. | No host for either exists. `HostPort` names `desktop` and `mobile` only as target ids. | Section 6.3 and row `O5`. |
| `Loader.size` as a working measure. | Declared and never read. | Unit `S3a` puts it to use. |
| `StandardKits3D`, `defineScene`, the shell overlay stack, `modes`, `signal`, the auto-discovered manifest and `medium-hdr`. | None exists. | Labels each *from the roadmap* and attaches to it only in a Phase D or Phase E unit. |
| A `waiting` count for pre-warming. | `warm` returns the number built. No count of what is left exists. | Section 11.5 adds it. |
| Injected clocks in loading and warming. | `Loading.svelte` calls `setTimeout` and `warm` calls `requestAnimationFrame`. | Units `S2a` and `S4c` inject both. |
