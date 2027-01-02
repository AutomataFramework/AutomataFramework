# `@automataframework/rust`: runtime simulation kernels, hybrid environmental destruction and the offline builder

**Date:** 2027-01-02
**Status:** Approved by the owner on 2027-01-02, together with the low-rework six-phase roadmap (`D9`). Section 15 records each decision. Nothing in this document is implemented.
**Base:** `origin/main` at `2b1f92a158f0fd8e17485c2a32efd1cb00c269ce`.
**Supersedes:** `packages/rust-baker` (`@automataframework/rust-baker`, private, never published).
**Stacks on:** [M4B](2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md) (baker seam of section 7.6, fracture of 12.7, steering of 12.5, navigation of 12.4) and the [feel dynamics specification](2026-12-29-feel-dynamics-unified-camera-and-architecture-design.md) (graded strand solver of section 4.6).
**Roadmap:** `packages/rust` is built once, as one Cargo workspace, in Phase D. Phase E tunes and gates it. Phases A, B, C, F1 and F2 hold no unit of this document. Section 16 maps every unit.

Every factual statement carries one of three labels.

- *measured*: read in a file at the base commit, read in a third-party crate at its published tag, or produced by a command run on 2027-01-02. Crate versions, licences and dependency trees were resolved with `cargo info` and `cargo tree` against the public registry on that date, without building any third-party code.
- *inferred*: a conclusion drawn from measured facts that the named unit must confirm in its first step.
- *planned*: a design decision of this document.

Line counts are raw (`wc -l`) unless marked otherwise. Budget figures come from the audits under `docs/superpowers/audits/` and from the graphics gap and budget audit that defines Step 3a and Step 3b.

**Process note.** `AGENTS.md` asks for design questions before a specification and for the owner's approval before any change to dependencies or workflows. The owner locked decisions `D1` to `D9` (section 1.2) and ruled on the questions of section 15 on 2027-01-02. Two rows stay gated until they are reached: prebuilt builder binaries (`E3`) and the first npm publish (`E5`).

**Three hard limits.** No existing bake digest moves. Every new build output is opt-in, so a plan that sets nothing new produces the bytes of today (`absent means equal bytes`, M4B section 1.6). `packages/physics` and its two Rapier packages are not edited in Phase 1.

---

## 1. Outcome, scope and locked decisions

### 1.1 Outcome

One public MIT package, `@automataframework/rust` in `packages/rust`, holds one Cargo workspace with three compilation outputs over a shared deterministic core.

| Output | Artefact | Hosts | Contents |
| --- | --- | --- | --- |
| 1. Runtime simulation | `automata-simulation.wasm`, its SIMD128 twin, and a separate lazy `automata-carve.wasm` (`wasm32-unknown-unknown`) | Browsers, Capacitor WebView and WKWebView, Tauri WebView | Destruction kernels (R1), cloth, strands, solvers and morphs (R2), agents, navigation, senses and CPU culling (R3) |
| 2. Offline builder | `automata-builder` native command with `rayon` | macOS arm64, Linux x64, Windows x64 | Lightmaps, L2 probes and 4-bounce albedo (absorbed from `automata-light-baker`), non-convex pre-fracture with `support` graphs, unwrap and atlas, coplanar, collision, repair, levels of detail, navigation and picture preparation |
| 3. Native bridge | `automata-native` library | Tauri desktop, headless hosts, test runners | The same `core`, `simulation` and `carve` kernels without WebAssembly |

Every consumer package keeps working with no WebAssembly module and no native binary. The TypeScript code that exists today stays as the reference and the fallback.

Delivery follows the roadmap of `D9`. The whole workspace, destruction included, is built once in Phase D, so no crate, job or lock file is created in one phase and reshaped in the next. The SIMD128 twin, final size ceilings, timing gates on real hardware and the Phase 2 gate close in Phase E.

### 1.2 Locked decisions

The owner fixed these. The sections named in the last column hold the design.

| # | Decision | Where |
| --- | --- | --- |
| `D1` | **Package.** Public MIT `@automataframework/rust` in `packages/rust` supersedes `packages/rust-baker`, with an exact migration plan for `createRustBaker`, `rustBaker`, `scripts/check-rust-baker.ts` and the `baker` job of `ci.yml`. | 5, 13, 14 |
| `D2` | **One Cargo workspace, three outputs over a deterministic `crates/core`.** Output 1 is a `wasm32-unknown-unknown` runtime module with a zero-copy typed-array linear-memory interface, deterministic replay, an optional SIMD128 build with a scalar fallback and a strict gzip ceiling, and the split of a live-CSG carve module is evaluated on bundle weight. Output 2 is the native multi-threaded builder that absorbs `automata-light-baker` and adds offline asset-build commands behind `@automataframework/world-builder` seams. Output 3 is an optional native bridge crate for Tauri that runs the same kernels natively with bit-identical or bounded-epsilon results. | 5, 6, 10, 11 |
| `D3` | **Phased runtime simulation and hybrid destruction on WebGPU and WebGL2.** Phase 1 leaves the two Rapier packages of `packages/physics` untouched and ports CPU hotspots in deterministic, benchmarked phases with full TypeScript fallback parity: R1 (Tier A pre-fractured structural collapse under 0.2 ms and Tier B live Boolean carving with guardrails a to f), R2 (cloth, strands, secondary motion, solvers, morphs) and R3 (agents, navigation, steering, senses, WebGL2 CPU culling). Phase 2 is an evaluation gate for embedding Rapier with measurable criteria. | 7, 8, 9, 12 |
| `D4` | **Builder scope.** Clean seams under `packages/world-builder` in the proven `LightBaker` pattern for light and probe baking, hierarchical fracture, lightmap unwrap and atlas, coplanar, navigation, collision, levels of detail and texture preparation, with byte or hash parity tests against the TypeScript fallbacks where exactness is required. | 10 |
| `D5` | **Invariants and names.** Full words, `2D` and `3D` only where both forms exist, injected clocks and explicit seeds for replay across TypeScript, WebAssembly (WebKit and Chromium) and native (macOS arm64, Windows, Linux), no ambient mutable globals, explicit handle lifecycles, no `three/webgpu` leakage, line-budget compliance, MIT or Apache-2.0 crates only. | 3 |
| `D6` | **Owner-approval checklist** for every crate (including `crater-mesh = "1.2.1"` with `default-features = false` and its transitive tree), npm dependency, toolchain component, workflow change and packaging decision. | 15 |
| `D7` | **Milestones R0 to R5**, slotted into Step 3a and Step 3b, with verification commands, parity and determinism checks, gzip ceilings and real-hardware timing gates. `D9` replaces the slotting. | 16, 17 |
| `D8` | **Crate-first policy.** Prefer existing, actively maintained, MIT or Apache-2.0 crates wherever a clean, engine-agnostic, `wasm32-unknown-unknown`-compatible crate exists. Write custom Rust only for thin glue, for Automata data contracts and the binary interface, and where no suitable deterministic crate without an entity-component framework exists. A complete crate selection matrix is required. | 4 |
| `D9` | **Low-rework six-phase roadmap.** Phase A closes M4B and the outside bridge (`M4B.8c`) and ends with the hygiene unlock (the `modern/src` and `shared/src` split, and three specifications already on `main`). Phase B splits into `B1` (GPU pass consolidation and WebGL2 `medium-hdr`) and `B2` (streaming internals and mockup approvals). Phase C builds the pure visuals and figures engine core. Phase D is the big refactor: the unified `packages/rust` workspace, built once, with `R0`, `R1` (Tier A and Tier B), `R4m` (which supersedes `packages/rust-baker`), `R2`, `R3`, the builder stages and the native bridge, beside destruction, the public streaming and UI wiring, and one full refresh of `create-automata` and `skills/`. Phase E is optimisation on real hardware: SIMD128, module gzip size tuning, the timing gates, the Phase 2 Rapier-embedding benchmark gate, and the `waiting === 0` warm-up lock. Phase F splits into `F1` (the `M5.0` release: examples in six languages, `RL-8` and Gate RL, Site v2, the golden lock, the fresh-agent check and the npm publish) and `F2` (the `S2-world` editors after `M5.0`). Phases A, B, C, `F1` and `F2` hold no `packages/rust` unit. | 13, 16 |

**Two uses of the word "phase".** "Phase 1" and "Phase 2" are the runtime phases of `D3`: Phase 1 keeps the existing Rapier packages, and Phase 2 is the gate for embedding Rapier. Lettered phases A to F are the roadmap of `D9`. All of Phase 1 is delivered in roadmap Phase D, and the Phase 2 gate is measured in roadmap Phase E.

### 1.3 Out of scope

- A WebGPU-only live Boolean. `crater-mesh` offers one behind its `gpu` feature (*measured*, upstream `crates/crater-bind/src/gpu_live.rs`). It would pull `wgpu` into the module and split WebGPU from WebGL2, so it is deferred past Phase 1. Guardrail (f) keeps `default-features = false` everywhere.
- Any edit to `packages/physics`, a Rapier version change, or Rapier inside `crates/simulation`. Section 12 only defines the gate.
- WebAssembly threads. No module needs `SharedArrayBuffer`, so no page needs cross-origin isolation. Parallel work uses separate worker instances.
- A software occlusion rasteriser, meshlets, and ray tracing.
- The renderer side of the events R1 emits: the instanced draw command, bounded dirty-probe relighting and the `staticSunShadow` refresh belong to `packages/3d` and land with destruction in Phase D. This document fixes only their data contracts.

### 1.4 Five findings and the owner's rulings

These surfaced during inspection. The owner ruled on each (section 15).

1. **Licences.** `D5` allows MIT and Apache-2.0 only. The CPU-only tree of `crater-mesh` 1.2.1 holds `xxhash-rust` 0.8.21 under **BSL-1.0** (a direct, non-optional dependency) and `foldhash` 0.2.0 under **Zlib** (through `spade` and `hashbrown`) (*measured*). `parry3d` carries the same `foldhash`, and `rerecast` carries `slotmap` under Zlib. The owner granted the exception for all three (`F1`).
2. **`crater-mesh` imports a clock on `wasm32`.** Its only `wasm32` dependency is `web-time`, which pulls `js-sys` and `wasm-bindgen` (12 packages) and reads `performance.now()` for statistics (*measured*). A module that links it cannot be import-free without either the `wasm-bindgen` tool or a small patched stub. The owner approved the stub (`C3`). This alone justifies a separate carve module.
3. **A worker's completion time cannot be replayed.** Guardrail (a) puts every Boolean off the main thread, so the carved mesh arrives at an unpredictable frame. Section 7.6 keeps the simulation's truth synchronous and independent of that mesh.
4. **A WebView cannot call native code synchronously.** Tauri's bridge is asynchronous message passing. Section 11 gives the native bridge the work that is already asynchronous and keeps per-frame kernels on WebAssembly inside a WebView unless a measured gate says otherwise.
5. **No pure-Rust Basis Universal encoder passed the adoption criteria**, and no KTX2 code exists at the base commit (*measured*: no path in the tree matches `ktx` or `basis`). The owner chose an optional external encoder found on `PATH`, with no C++ linked into Rust (`G6`).

---

## 2. What exists at the base commit

### 2.1 The baker being superseded (*measured*)

- `packages/rust-baker/package.json`: `"private": true`, version `0.0.1`, one export, dependency `@automataframework/world-builder`, development dependency `@automataframework/3d`.
- `src/index.ts` (58 lines) exports `RustBakerOptions`, `resolveRustBakerBinary(binary?)`, `createRustBaker(options)` and `rustBaker`. The baker's identity is `name: 'rust'`, `version: '1'`, `settings: JSON.stringify({ revision: 2, bounces, albedoBounce })`. The default binary is `../native/target/release/automata-light-baker` with `.exe` on Windows.
- `native/`: crate `automata-light-baker` 0.1.0, edition 2024, `publish = false`, `#![forbid(unsafe_code)]`, 13 Rust files of 67,659 bytes, dependencies `serde` 1 (`derive`), `serde_json` 1 (`float_roundtrip`), `rayon` 1 and `sha2` 0.11. Its lock file names 27 third-party packages.
- The command takes `--scene --geometry --out --threads --seed --bounces --hash --albedo-bounce`, seeds its digest with the bytes `rust:1:2`, and writes `light.bin` and `report.json` through a temporary file and a rename.
- Its sampler is a 32-bit linear congruential stream (`state * 1664525 + 1013904223`, seeded per index with the multiplier `2654435761`) over `f64` vectors. It matches the TypeScript tracer byte for byte in the neutral room.
- `scripts/check-rust-baker.ts` runs `streams()`, `measure(5)` and `checkAlcove()`. They pin the digests `fd845b0729da330d7b27f30bc0f0e5983413eab276d9e62b5f7f95711be7f0c3` (room) and `d156fe4c8986c287d34a9966c950ba3a8abd56942246966f69c8ddbf0412a31d` (alcove) at one, four and all workers, and require a wall speedup of at least 6 on four workers.
- `m4b-2-rust-baker.md`, eight-core Apple M1, 21,335,370 rays: wall speedup 4.48 at one worker, 15.44 at four and 20.39 at eight, tracer speedup 4.57, 16.95 and 23.13.

### 2.2 Runtime hotspots (*measured*)

| Area | Files at the base commit | Raw lines | Notes that shape the port |
| --- | --- | ---: | --- |
| Fracture draw | `packages/3d/src/stage/shards/shards.ts` | 52 | One `queue(...)` call per shard and material. UVs are the local `(x, y)` of each vertex, which stretches cut faces on two of three axes. |
| Loose bodies | `packages/worlds/src/loose/` | 244 | A presentation world stepped on renderer time. Caps are 8, 16, 32 and 64 bodies by tier. Bodies are balls. |
| Break fact | `packages/worlds/src/facts/break.ts` | 18 | `breakPiece3D` appends an id to the shared atom `worlds:broken` and removes the whole body. |
| Spring chains | `packages/cloth/src/chains/` | 351 | Built on `@pixiv/three-vrm-springbone` and `three/webgpu` vectors. |
| Strands | `packages/cloth/src/strands/` | 361 | Own solver, four substeps per tick, `Float32Array` state with `Float64Array` rest history. |
| Cloth sheet | `packages/cloth/src/sheet/`, `sheet-step/` | 431 | A GPU compute step plus a CPU fallback that reuses the chain actor. |
| Figure cloth and deformers | `packages/3d/src/figure-draw/cloth/`, `deform/` | 766 | At most 128 secondary nodes per figure. `writeMorphs` loops over every vertex of every weighted target on the CPU each frame. `flexion` uses `arcCosine` of `core`. |
| Solvers | `packages/3d/src/animation/solvers/` | 437 | `fabrik` (8 iterations), `spline`, `physical-bone`, `turn`, `retarget`, `constraint`, dispatched by `table.ts`. |
| Agents | `packages/worlds/src/agents/` | 707 | `steer` gives each walker avoidance planes from its eight nearest neighbours within four metres, then a half-plane solve. `sees` and `hears` end in a `query.sight` call. |
| Navigation | `packages/worlds/src/navigation/` | 370 | Own A* and funnel over baked polygons, with `closedLinks` indices for doors. |
| Occlusion | `packages/worlds/src/occlusion/` | 327 | `wallsBetween`, `sectorsSeenFrom` and `setBox(id, open)` over sectors and portal boxes. |
| GPU culling | `packages/3d/src/visibility/cull/` | — | A compute kernel on WebGPU. WebGL2 and Low fall back to the CPU. |

The framework already owns deterministic numerics in `packages/core/src/numbers/`: `sine`, `cosine`, `angleOf` and `arcCosine` are fixed series "on every platform", and `seededRandom` is a 32-bit stream (`seed += 0x6d2b79f5`, two multiply-xor rounds). `ticksPerSecond` is 60, state hashes are checked every 30 ticks and rollback reaches 12 ticks.

### 2.3 Builder modules (*measured*)

| Module of `packages/world-builder/src` | Raw lines | State |
| --- | ---: | --- |
| `light-bake/` with `seam/` | 702 | The `LightBaker` seam: a file job (`scene.json`, `geometry.bin`, `out`, `threads`, `seed`, `hash`) and a report with a SHA-256 digest. `lightHash` adds a baker's name and version only when it is not `typescript`. |
| `fracture/` | 306 | Voronoi cells of one closed convex mesh, 4 to 64 cells, seeded. `cells.ts` throws `Expected a convex piece with outward faces.` Output is `shards.<id>.bin` (`SHRD` version 1, `f64` vertices). |
| `surfaces/` | 590 | Planar spans, a shelf packer at 16 or 8 texels per metre into 2048 px atlases with a 2 px gutter. No general mesh unwrap. |
| `coplanar/` | 189 | Exact polygon subtraction and T-junction stitching with `1e-8` and `1e-12` tolerances. |
| `asset-collision/` | 206 | `fitCollision` and placed meshes. |
| `asset-shape/` | 477 | `meshoptimizer` 1.3.0 `simplifyWithAttributes` with `LockBorder`. Skinned meshes are left untouched. |
| `navigation/` | 75 | `navcat` 0.5.0 `generateSoloNavMesh`. |
| `pictures/` | 313 | Box downscale, gutter dilation and an own PNG writer. No KTX2. |

### 2.4 Toolchain, checks and workflows (*measured*)

- `rust-toolchain.toml`: channel `1.95.0`, profile `minimal`, no extra target or component.
- `pnpm-workspace.yaml`: `packages/*`, with overrides for `math` and `meshoptimizer`.
- `ci.yml`: the `baker` job caches `~/.cargo` and `packages/rust-baker/native/target`, runs `cargo test` and `cargo build --release` with `--locked`, builds the package and runs the check script. The `gate` job asserts an exact map of job results that names `baker`.
- `publish.yml`: runs after `ci` on `main`, holds `id-token: write`, installs with `--ignore-scripts`, uses no dependency cache, runs `pnpm build` and `scripts/publish-preview.ts`. A package that npm has never seen is left out until the owner publishes its first version.
- `scripts/check-line-budgets.ts` counts `src/**/*.{ts,svelte,js,json,html,yml,css}` per package, warns at 500 and fails at 700 lines per module. It does not count Rust.
- `knip.json` has an entry for `packages/rust-baker`.

### 2.5 Budgets this work answers (*measured*, Apple M1, Metal)

| Tier | Frozen CPU ceiling (M4B.0a) |
| --- | ---: |
| Low | 2.152 ms |
| Medium | 3.092 ms |
| High | 5.000 ms |
| Ultra | 8.820 ms |

Station 8's broken gate at Ultra and 1280×720 measured **17.165 ms CPU**, a 177.360 ms overlapping GPU sum and 224,007,536 bytes. It exceeded the CPU ceiling in all 20 tier and viewport pairs (`m4b-7-budget.md`). No physical phone or tablet frame time exists yet.

### 2.6 `crater-mesh` 1.2.1 (*measured* at tag `v1.2.1`, commit `315c78bdaedbf9a48c297f10225235b566f1ee40`, equal to `main` on 2027-01-02)

- Package `crater-mesh`, library name `crater`, MIT, edition 2024, `rust-version = "1.93"`, first published 2026-12-22. Repository `https://github.com/UverseLabs/crater`.
- Features: `default = ["gpu"]`, `gpu = ["dx12", "gles", "metal", "vulkan"]`, `gpu-core`, `wasm-threads`. With `default-features = false` the optional `wgpu`, `pollster`, `futures-channel`, `windows`, `ash` and `objc2` dependencies are absent and every `gpu_*` module is compiled out.
- Signatures used by this design:

```rust
pub fn Engine::boolean(&self, a: &Mesh, b: &Mesh, request: BooleanRequest) -> Result<BooleanResult>
pub fn Engine::boolean_instances(&self, a: MeshInstance<'_>, b: MeshInstance<'_>, request: BooleanRequest) -> Result<BooleanResult>
pub struct BooleanRequest { algorithm, operation, fill_rule_a, fill_rule_b, backend, resolution }   // defaults: Surface, Difference, EvenOdd, EvenOdd, Auto, 48
pub struct BooleanResult { mesh: Mesh, triangle_provenance: Option<TriangleProvenanceMap>, stats, diagnostics }
pub struct TriangleProvenance { operand: BooleanOperand /* A | B */, source_triangle: u32, material_id: Option<u32> }
pub fn EngineBuilder::{cache_capacity_bytes, cpu_threads, parallel_extraction, parallel_validation}(self, ..) -> Self
pub fn MeshComponents::analyze(mesh: &Mesh, connectivity: ComponentConnectivity /* Edge | Vertex */) -> MeshComponents
pub fn MeshComponents::{component_count, triangle_components, component_mesh, split}
pub fn convex::convex_hull_3d(points: &[[f32; 3]], options: ConvexHullOptions) -> ConvexHullResult<ConvexHull3d>
pub fn PreparedPlaneSlicer::new(mesh: &Mesh) -> Self      // slice(plane, options) -> Result<SliceResult, SliceError>
pub fn split_mesh_by_plane(mesh: &Mesh, plane: SlicePlane, options: PlaneSplitOptions /* cap, cap_material */) -> Result<PlaneSplit, SliceError>
pub fn cleanup_mesh(mesh: &Mesh, options: MeshCleanupOptions) -> Result<MeshCleanupResult>
pub fn repair::repair_mesh(mesh: &Mesh, options: MeshRepairOptions) -> Result<MeshRepairResult, RepairError>
pub fn simplify_mesh(mesh: &Mesh, options: MeshSimplifyOptions) -> Result<MeshSimplifyResult>
```

- `Mesh` holds `f32` positions, `u32` triangles, optional normals, tangents, `tex_coords_0`, `colors_0` and per-triangle materials. The Surface algorithm keeps source triangles unchanged away from the cut, interpolates retained attributes on it and rounds each constructed point to `f32` once. Component ids are assigned by the lowest source triangle index.
- Capping a plane split requires a closed manifold source and simple, non-nested contours. A hollow room yields nested contours, so hollow pieces need the Boolean instead of a capped split.
- On `wasm32` without `wasm-threads` the parallel paths are compiled out, except `PreparedPlaneSlicer::new`, which calls `rayon` unconditionally. This design uses the slicer only in the native builder.
- CPU-only dependency tree on `wasm32-unknown-unknown`: 42 packages including the crate itself, plus two at build time (`autocfg`, `rustversion`). Twelve of the 42 exist only on `wasm32` (`web-time`, `js-sys`, `wasm-bindgen` and its three helpers, three `futures-*` crates, `pin-project-lite`, `slab`, `bumpalo`). Native targets resolve 30 shared packages and one platform crate (`libc` or `windows-link`). `wgpu` is absent in both.
- The upstream JavaScript package's CPU module, which binds 85 operations, is 2.1 MB with gzip and its GPU module 3.4 MB (upstream `packages/js/README.md`). This design links three entry points, so its module will be smaller. How much smaller is not known until R0 measures it.

---

## 3. Invariants

### 3.1 Names

Full words everywhere, including Rust identifiers, type parameters, exported symbols and file names. `2D` and `3D` close a name only where both forms exist or will exist (`steerWalkers3D` has no 2D twin today and stays `steerWalkers`. `structure3D` is a content kind and keeps the suffix like `fracture3D`). Crate names are `automata-core`, `automata-simulation`, `automata-carve`, `automata-simulation-wasm`, `automata-carve-wasm`, `automata-builder` and `automata-native`. Exported WebAssembly symbols start with `automata_`.

### 3.2 Parity classes

| Class | Meaning | Applies to |
| --- | --- | --- |
| **E (exact)** | The TypeScript reference, the scalar module, the SIMD128 module and the native build produce the same bytes for the same inputs. | Everything that writes simulation state, feeds a state hash, or writes a build output that already has bytes: the collapse solver, paths, steering, senses, skeleton solvers, coplanar resolution, the neutral light field, picture resampling. |
| **B (bounded)** | All Rust builds agree bit for bit with each other. Against the TypeScript reference the largest absolute difference of one step from identical inputs is at most 2⁻¹⁶ m (about 1.5 × 10⁻⁵). | Presentation only: spring chains, the sheet's CPU fallback, strands if the unit cannot reach E, debris packing. |
| **P (pinned)** | No TypeScript counterpart exists. One digest is pinned for macOS arm64, Linux x64 and Windows x64 at one, four and all workers. | Non-convex pre-fracture, the carved mesh, new unwrap layouts, Rust navigation meshes. |

Class B is checked by teacher forcing: both implementations replay one recorded stream of inputs and prior states, and each step's output is compared, so a chaotic system cannot accumulate error into the comparison.

A kernel that a crate implements can be class E only if the crate's output is proven bit-equal to the TypeScript reference. Otherwise the kernel is a thin Rust mirror of the reference. This is the reason several well-known crates are not adopted for runtime work (section 4.4).

### 3.3 Numeric rules

1. Class E kernels compute in `f64` in the reference's operation order and store `f32` at the same points the reference does. They use only `+ - * /`, `sqrt`, comparisons and the series of `automata-core::angles`, a line-for-line port of `core/numbers/angles.ts`.
2. No call reaches a platform math library. `f32::sin`, `f64::powf`, `mul_add` and their relatives are listed in `clippy.toml` under `disallowed-methods` for `automata-core` and `automata-simulation`. `glam` is built with its `libm` feature so any transcendental inside it is the same software routine on every target.
3. No fast-math, no fused contraction, no reordering of sums. SIMD128 code is written lane for lane, so the SIMD module equals the scalar module bit for bit. `relaxed-simd` is never enabled.
4. Class E code uses only the scalar `f64` types of `glam` (`DVec2`, `DVec3`, `DQuat`, `DMat3`, `DMat4`). The SIMD-backed `f32` types (`Vec3A`, `Vec4`, `Quat`, `Mat4`) are allowed in class B and builder code.
5. Two seeded streams exist and both are kept exactly: the stream of `seededRandom` and the baker's linear congruential stream. Both live in `automata-core::random`. Nothing reads entropy.
6. No kernel reads a clock. A tick index or a duration is an argument. Benchmarks inject `performance.now` in the harness.
7. Worker count and thread scheduling never change bytes. Parallel loops collect in index order.

### 3.4 State and lifecycles

- No `static mut`, `thread_local`, lazily initialised static or interior-mutable static in any crate of the workspace. `scripts/check-rust.ts` greps for them.
- A WebAssembly instance is owned by one handle. `loadSimulationKernels` returns it and `dispose()` drops every view and the instance. Kernel objects created from it expose `dispose()`. The generated low-level bindings call the matching `automata_*_release`.
- Handles that cross the interface are 32-bit slot indices with a generation, never raw pointers, so a stale handle is rejected instead of read.
- **Simulation kernels are pure.** They retain only immutable prepared data (a support graph, navigation polygons) and take state in and give state out. Simulation state stays in the framework's stores as plain data, so rollback and state hashing work unchanged and are equal on every executor.
- **Presentation kernels may retain state** in linear memory (particles, the debris pool) and expose zero-copy views. They reset with the existing `reset()` paths and never feed a hash.
- TypeScript holds no module-level mutable state (`scripts/lint-stores.ts`).

### 3.5 Trust boundaries

Files, worker messages and interface arguments are parsed once at the boundary: magic, version, counts, index ranges, finite numbers and size limits. Inside the kernels types are trusted. `unsafe` exists only in `automata-simulation-wasm` and `automata-carve-wasm`, where the interface turns offsets into slices after bounds checks. Every other crate carries `#![forbid(unsafe_code)]`. A panic aborts. A trapped instance is discarded and rebuilt, and the affected feature falls back (section 6.4).

### 3.6 Boundaries between packages

- `packages/rust` has no `three` dependency and no import that matches `three`. A check enforces it.
- Consumer packages do not depend on `@automataframework/rust`. Kernels reach them through symbol-keyed host parts, the pattern `break.ts` already uses for `@automataframework/physics/removePiece`.
- `@automataframework/world-builder` does not depend on `@automataframework/rust`. The builder entry of the Rust package implements seams that world-builder defines, as `rust-baker` does today.

### 3.7 Line budgets

`packages/rust/src` gets a `modules.json` and the default 500 and 700 line thresholds. `R0c` extends `scripts/check-line-budgets.ts` to count `packages/rust/crates/*/src/**/*.rs`, one row per crate module, at the same thresholds. Integration tests live in `crates/*/tests/` outside `src`, as TypeScript tests do. The generated layout file is reported separately by the script's existing `generated` rule. The largest Rust file of the baker today is 10,436 bytes, so the move starts inside the budget (*measured*).

---

## 4. Crate-first policy and the crate selection matrix

### 4.1 Adoption criteria

A crate is adopted only if every criterion holds for its resolved tree on the target where it will run.

| # | Criterion | How it is checked |
| --- | --- | --- |
| `C-1` | Licence is MIT or Apache-2.0, alone or in a dual licence, for the crate and every transitive crate. Anything else needs a named owner exception. | `scripts/check-rust.ts --licences` reads `cargo metadata`. |
| `C-2` | Pure Rust: no `cc`, `cmake`, `bindgen`, `*-sys` or prebuilt object in the tree. | Same script. |
| `C-3` | Resolves and builds for the target. Runtime crates must build for `wasm32-unknown-unknown` with no JavaScript import. | The `rust` job. |
| `C-4` | Engine-agnostic: no entity-component or application framework in the tree. | Same script (engine crate prefixes fail). |
| `C-5` | Deterministic: no entropy, no clock, bytes stable across targets and worker counts, or configurable to be so. | Digest tests. |
| `C-6` | Maintained and established: a release within 12 months and first published at least 6 months ago. A younger crate goes on the watch list unless the owner waives the age. | Registry dates. |
| `C-7` | Compatible with the kernel's parity class (section 3.2). | Parity tests. |
| `C-8` | Fits the module's gzip ceiling. | `R0e` measures. |

### 4.2 The matrix

Versions, licences and package counts are *measured* on 2027-01-02. "Tree" is the number of packages `cargo tree --target wasm32-unknown-unknown -e normal,build` resolves for the crate with default features unless noted. Size impact is *inferred* from the tree and is measured before any ceiling is frozen: by `R0e` for the modules and by each later unit for the crates it adds.

**Group 1. Math, zero-copy, random streams, parallelism, serialisation**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `glam` | 0.33.x (latest is 0.34.4) | MIT OR Apache-2.0 | Pure Rust | 1 (2 with `libm`) | Small, monomorphic | Scalar `f64` types are plain arithmetic. SIMD-backed `f32` types may order sums differently per backend. | **Adopt**, pinned to 0.33 because `crater-mesh` and `parry3d` both resolve 0.33.12 and `crater` re-exports `glam` types. Built with `libm`. Rules 3.3.2 and 3.3.4 apply. |
| `bytemuck` | 1.25.2 | Zlib OR Apache-2.0 OR MIT | Pure Rust, one derive macro | 1 | Negligible | Not applicable | **Adopt** for `Pod` layouts and slice casts at the interface and in file records. Taken under MIT or Apache-2.0. |
| `rand_chacha` | 0.10.1 | MIT OR Apache-2.0 | Pure Rust | 4 | Small | Deterministic, but a different stream | **Reject.** Replay depends on the two streams that exist (section 3.3.5). A third generator would give one seed two meanings. The port is eight lines. |
| `rand_xoshiro` | 0.8.2 | MIT OR Apache-2.0 | Pure Rust | 2 | Small | As above. It offers SplitMix and Xoshiro, not the stream of `seededRandom`. | **Reject**, same reason. |
| `sha2` | 0.11.3 | MIT OR Apache-2.0 | Pure Rust | 8 | Builder only | Deterministic | **Keep** (already used). Builder and native only. The runtime module does no hashing. |
| `rayon` | 1.12.0 | MIT OR Apache-2.0 | Pure Rust | Builder only | Builder only | Deterministic when results are collected in index order | **Keep** (already used). Builder and the native carve pool only. Never a direct dependency of a runtime crate. |
| `serde`, `serde_json` | 1.0.230, 1.0.158 | MIT OR Apache-2.0 | Pure Rust | Builder only | Builder only | `float_roundtrip` is already pinned | **Keep** (already used) for `scene.json` and reports. Not in runtime crates. |
| `rkyv` | 0.8.18 | MIT | Pure Rust | 17 | Medium | Deterministic | **Reject.** `support` and `structure` files are read by TypeScript loaders and the TypeScript fallback. An archive layout of relative pointers tied to a Rust version is not a cross-language contract. |
| `bincode` | 3.0.0 | MIT | Pure Rust | 1 | Small | Deterministic | **Reject.** Same cross-language reason, and its maintenance state is unverified (last release 2025-12-16, no dependencies). |
| `postcard` | 1.2.0 stable | MIT OR Apache-2.0 | Pure Rust | 10 | Small | Deterministic | **Reject.** Variable-length integers need a second decoder in TypeScript for no gain over the fixed little-endian records the repository already uses (`SHRD`, `AFLB`, `LITE`). |

Binary slabs are therefore hand-specified fixed layouts, `#[repr(C)]` with `bytemuck` in Rust and `DataView` in TypeScript, like the three records that exist.

**Group 2. Mesh Booleans, fracture, slicing, components, repair, simplification**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `crater-mesh` (`default-features = false`) | =1.2.1 | MIT. Tree holds BSL-1.0 (`xxhash-rust`) and Zlib (`foldhash`). | Pure Rust | 42 (31 with the clock stub of `C3`) | The largest single item. Upstream's full binding is 2.1 MB with gzip. | Exact predicates, lowest-index component ids. Equality across targets is *inferred* and proven by `R0e`. | **Adopt** as the one mesh engine: non-convex pre-fracture, live carving, `MeshComponents`, `TriangleProvenance`, `convex_hull_3d`, `cleanup_mesh`, `repair_mesh`, and `simplify_mesh` as a candidate. Exception `F1` and the age waiver for criterion `C-6` (`A2`) are granted. It was published 11 days before this document. |
| `meshopt` | 0.7.0 | MIT OR Apache-2.0 | **C++ through `cc`** | 14 | Not applicable | Deterministic | **Reject.** Fails `C-2`. A C++ toolchain on three runners and no `wasm32-unknown-unknown` build. |
| `meshopt-rs` | 0.2.0 | MIT | Pure Rust port | 2 | Small | To be measured | **Evaluate in `R4c`** against `simplify_mesh` and the npm `meshoptimizer` 1.3.0 in use. It is adopted only if it reproduces today's level-of-detail bytes, which would make it a drop-in class E accelerator. |

**Group 3. Bounding hierarchies, spatial queries, convex decomposition, colliders, culling**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `parry3d` | 0.31.1 | Apache-2.0. Tree holds Zlib (`foldhash`). | Pure Rust | 40 (42 with `enhanced-determinism`) | Medium to large in a runtime module (*inferred*) | `enhanced-determinism` feature | **Adopt in the builder** for VHACD convex decomposition, hulls and offline queries. Resolves the same `glam` 0.33.12. **Defer in the runtime module** to the rule of section 8.4: it enters only if the probe that opens `R2a` measures a gzip delta of at most 64 KiB, or Phase 2 embeds Rapier, which links it anyway (`rapier3d` 0.36.1 resolves `parry3d` 0.31.1). |
| `parry2d` | 0.31.1 | Apache-2.0 | Pure Rust | 34 | As above | As above | **Not needed in Phase 1.** No 2D kernel is ported. It returns with the Phase 2 gate. |
| `bvh` | 0.13.0 | MIT | Pure Rust | 29 | Medium | Deterministic | **Reject.** It brings `nalgebra` 0.35 as a second linear algebra library beside `glam`. `parry3d` and `crater`'s `MeshQuery` already cover hierarchies. |
| `rstar` | 0.14.0 | MIT OR Apache-2.0 | Pure Rust | 10 | Small | Order of equal-distance neighbours is unspecified | **Reject.** Steering's neighbour choice is class E and needs the reference's tie order. A uniform grid in index order is 40 lines. |

The baker keeps its own 12-bin surface-area hierarchy. It is byte-pinned and replacing it buys nothing.

**Group 4. Navigation meshes, path search, crowd steering**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `rerecast` | 1.0.0 | MIT OR Apache-2.0. Tree holds Zlib (`slotmap`). | Pure Rust, no engine in the core crate | 14 | Builder only | To be measured across three systems | **Adopt in the builder** (`R4d`) as an opt-in navigation baker. It resolves `glam` 0.33.12. Its mesh is not the `navcat` mesh, so it is class P behind a plan setting. |
| `landmass` | 0.9.4 | MIT OR Apache-2.0. Tree holds ISC (`earcutr`) and Zlib. | Pure Rust | 58 | Large | Depends on `rand` through `dodgy_2d` | **Reject for Phase 1.** Paths and steering write simulation state and are class E against references that exist. It also resolves `glam` 0.29 and 0.30 beside 0.33, pulls `rayon`, and reaches `getrandom`, which needs a JavaScript backend on `wasm32-unknown-unknown` (*inferred*). Revisit only if the owner makes WebAssembly the single reference for agents. |
| `dodgy_2d` | 0.5.5 | MIT OR Apache-2.0 | Pure Rust | 9 | Small | Depends on `rand` | **Reject.** Same parity reason. The reference's solve is already a half-plane method of 37 lines. Last release 2025-04-24. |
| `polyanya` | 0.18.0 | MIT OR Apache-2.0. Tree holds ISC and Zlib. | Pure Rust | 54 | Large | Not evaluated | **Reject.** Same parity reason. Any-angle paths differ from the A* and funnel reference. |
| Engine adapters for navigation and mesh baking | 0.13.0, 0.6.1 | MIT OR Apache-2.0 | Pure Rust | Not resolved | Very large | Not applicable | **Reject.** They are engine integration layers (the application, entity-component and reflection crates are direct dependencies) and fail `C-4`. |

**Group 5. Lightmap unwrap and atlas packing**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `uvunwrap` | =0.3.0 | MIT | Pure Rust | 49 | Builder only | To be measured. It can use `rayon` and a linear solver. | **Evaluate in `R4a`** on imported props with the measures of `m4b-2-unwrap.md`. First published 2026-10-18, and the owner waived `C-6` for it if it wins (`A6`). |
| `etagere` | 0.3.1 | MIT OR Apache-2.0 | Pure Rust | 4 | Builder only | Deterministic | **Evaluate in `R4a`** as the packer for new charts. |
| `guillotiere` | 0.7.0 | MIT OR Apache-2.0 | Pure Rust | 4 | Builder only | Deterministic | **Evaluate in `R4a`** beside `etagere`. At most one packer is adopted. |
| `xatlas-rs` | 0.1.3 | MIT | **C++ through `cc`** | 4 | Not applicable | Not evaluated | **Reject.** Fails `C-2` and `C-6` (last release 2019-06-01). |

A pure-Rust unwrap cross-compiles to every runner with `cargo build` alone and could later run as WebAssembly in a browser tool. A C++ binding needs a C++ toolchain per system, has no `wasm32-unknown-unknown` build without a second toolchain, and adds a build script that runs a compiler on foreign code. Sector surfaces keep the packer of `surfaces/pack.ts`, so their bytes do not move, as `m4b-2-unwrap.md` recommends.

**Group 6. Pictures, textures and KTX2**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `image` (`png` only) | 0.25.10 | MIT OR Apache-2.0. Tree holds dual licences that include Apache-2.0. | Pure Rust | 17 | Builder only | Deterministic | **Not adopted in Phase 1.** Source pictures are decoded in TypeScript already, and the repository's PNG bytes come from its own writer, which `image` cannot reproduce. Rust receives and returns raw RGBA planes, as the light baker does. |
| `fast_image_resize` | 6.2.0 | MIT OR Apache-2.0 | Pure Rust | 12 | Builder only | SIMD paths vary by processor. Must be pinned to the portable path or proven equal. | **Approved (`A8`), used in `R4e`** only if mip chains are prepared in the builder and not by the external encoder. The box downscale of `pictures/picture.ts` is class E and is mirrored in 20 lines. |
| `ktx2` | 0.5.0 | Apache-2.0 | Pure Rust | 2 | Builder only | Deterministic | **Adopt in `R4e`** as the independent reader that validates what the external encoder emits. It is a parser and cannot write. |
| `basisu` | 0.1.1 | Apache-2.0 | Pure Rust | 2 | Small | Bit-exact by its own description | **Not an encoder.** It transcodes. Useful later for a runtime without the JavaScript transcoder. Watch list. |
| `basis-universal` | 0.3.1 | MIT OR Apache-2.0 | **C++ through `cc`** | 7 | Builder only | Deterministic | **Reject.** It is the only established encoder for UASTC and ETC1S found, but it fails `C-2` and its last release is 2023-11-02. The owner chose an external encoder on `PATH` instead (`G6`). |
| `intel_tex_2` | 0.5.0 | MIT OR Apache-2.0 | Prebuilt ISPC kernels | 4 | Builder only | Not evaluated | **Reject.** Fails `C-2`, and BC7 or ASTC without a universal container does not serve phones and desktops from one file. |
| `texpresso` | 2.0.2 | MIT | Pure Rust | 2 | Small | Deterministic | **Reject.** BC1 to BC5 only, so desktop only. |

**Group 7. Cloth, chains, strands, solvers, morphs**

| Crate | Version | Licence | Code | `wasm32` tree | Size impact | Determinism | Decision and reason |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `k` | 0.32.0 | Apache-2.0. Tree holds BSD-3-Clause (`nalgebra` 0.30.1). | Pure Rust | 45 | Large | Not evaluated | **Reject.** Robot kinematics over URDF with Jacobian solves, a second linear algebra library, a licence outside `C-1`, last release 2024-09-10. |
| Physics adapter | 0.8.0 | MIT OR Apache-2.0 | Pure Rust | Not resolved | Very large | Tied to an engine schedule | **Reject.** "An ECS-driven physics engine" with the application framework as a direct dependency. Fails `C-4`. |
| Inverse kinematics adapter | 0.2.1 | MIT OR Apache-2.0 | Pure Rust | Not resolved | Very large | Not applicable | **Reject.** Its one dependency is the application framework. |
| Standalone position-based or spring crates | — | — | — | — | — | — | **None found** that pass `C-4` and `C-6`. A registry search for position-based dynamics returns engine plugins. |

### 4.3 Watch list

These passed a first read but are younger than six months or unproven. None is adopted. Each is re-read at the milestone named.

| Crate | Version | Licence | First published | Why it is interesting | Re-read at |
| --- | --- | --- | --- | --- | --- |
| `afterpose` | 0.7.0 | MIT OR Apache-2.0 | 2026-12-24 | Engine-agnostic, deterministic pose post-processing on `glam` with two-bone, aim and FABRIK solvers | R2 |
| `tinyik`, `rebirth-ik` | 0.1.0 | MIT | 2026-11-10, 2026-10-27 | Small standalone two-bone and FABRIK solvers | R2 |
| `baryx-vhacd` | 0.8.0 | MIT OR Apache-2.0 | 2026-12-25 | Deterministic pure-Rust convex decomposition | `R4b` |
| `imgio` | 0.2.1 | Apache-2.0 AND MIT | 2026-11-21 | Pure-Rust texture codecs that claim Basis Universal encoding and KTX2 | `R4e`, `G6` |
| `mipple` | 1.0.0 | MIT-0 | 2026-11-10 | Texture encoder with KTX2 output. Licence is outside `C-1`. | `R4e`, `G6` |
| `obvhs` | 0.4.0 | MIT OR Apache-2.0 | 2024-07-25 | A `glam`-based hierarchy, if culling outgrows a linear scan | R3 |

### 4.4 Why class E kernels are thin mirrors, and why no entity-component framework

A crate replaces custom code where its output does not have to equal bytes that already exist. That covers the whole mesh engine, convex decomposition, a new navigation baker, unwrap, texture work, and the math and layout types underneath everything. It does not cover the kernels of R1 Tier A, R2 solvers and R3, for three reasons.

1. **Parity is the product.** `D3` requires full TypeScript fallback parity, and rollback compares state hashes between peers every 30 ticks. A peer on WebAssembly and a peer on the fallback must agree bit for bit. No third-party steering, path or solver crate reproduces the reference's operation order, tie rules and `f64`-then-`f32` rounding.
2. **The references are small.** Steering is 165 lines, the funnel 69, FABRIK 76, flexion 43, morph writing 34. A mirror backed by `glam` types is shorter than an adapter that maps Automata's structure-of-arrays buffers into another library's types and back.
3. **The frameworks bring a runtime, not a function.** The physics, inverse kinematics, navigation and mesh baking adapters depend on an application and entity-component framework: a scheduler, a world, reflection and hundreds of crates. The kernel's job is to step flat buffers that the caller owns, at a tick the caller names. A framework would own the state and the schedule, break the "no ambient state" rule, exceed the gzip ceiling many times over, and offer no cross-target bit equality. Where a framework has a standalone core (`rerecast` beside its engine adapter), the core is what this design adopts.

`parry3d` is the agreed exception path for queries: it is engine-agnostic, matches Rapier, and enters the runtime module under the measured rule of section 8.4.

---

## 5. Workspace and package layout

### 5.1 Tree (*planned*)

```text
packages/rust/
  package.json            @automataframework/rust
  Cargo.toml              workspace, shared dependency versions, profiles
  Cargo.lock
  clippy.toml             disallowed methods of section 3.3
  modules.json            order of the TypeScript modules
  src/
    index.ts              browser-safe entry
    builder.ts            Node entry: createRustBaker and the other seam implementations
    layout/               offsets and sizes generated from automata-core
    loading/              instantiate, feature probe, handle lifecycle
    kernels/              typed wrappers over the raw interface, one file per kernel family
    carving/              worker host and protocol for the carve module
    building/             binary resolution and file jobs for the builder seams
  crates/
    core/                 automata-core
    simulation/           automata-simulation
    carve/                automata-carve
    simulation-wasm/      automata-simulation-wasm   (cdylib)
    carve-wasm/           automata-carve-wasm        (cdylib)
    builder/              automata-builder           (binary)
    native/               automata-native            (rlib, staticlib)
  wasm/                   built modules, not tracked by git, packed into the tarball
  tests/                  unit tests of the TypeScript side and the parity suites
```

### 5.2 Crates (*planned*)

| Crate | Depends on | Third-party crates | `unsafe` | Purpose |
| --- | --- | --- | --- | --- |
| `automata-core` | — | `glam`, `bytemuck` | Forbidden | Angles series, the two random streams, `#[repr(C)]` layouts, record readers and writers for `SUPP`, `STRC`, `SHRD`, tri-axis UV rule, validation |
| `automata-simulation` | `core` | — | Forbidden | Kernels of R1 Tier A, R2 and R3 as functions over slices |
| `automata-carve` | `core` | `crater-mesh` | Forbidden | Tier B: panel state, the Boolean, provenance to materials and UVs, islands and hulls, limits |
| `automata-simulation-wasm` | `core`, `simulation` | — | Interface only | Raw exports, arenas, handle table |
| `automata-carve-wasm` | `core`, `carve` | — | Interface only | Raw exports for the worker |
| `automata-builder` | `core`, `carve` | `rayon`, `serde`, `serde_json`, `sha2`, `parry3d`, and the crates `R4` adopts | Forbidden | The command of section 10 |
| `automata-native` | `core`, `simulation`, `carve` | `rayon` | Forbidden | Safe Rust API and a worker pool for hosts without WebAssembly |

`automata-carve` is shared by the worker module, the native bridge and the builder, so a live cut and an offline cut run one code path.

The whole workspace is created once, in Phase D (`D9`). No crate exists before that phase, and Phase E changes code inside the crates without reshaping them.

### 5.3 Profiles and features (*planned*)

```toml
[workspace]
members = ["crates/*"]
resolver = "3"

[workspace.package]
edition = "2024"
rust-version = "1.95"
license = "MIT"
publish = false

[workspace.dependencies]
glam = { version = "0.33", default-features = false, features = ["std", "libm", "bytemuck"] }
bytemuck = { version = "1.25", features = ["derive"] }
crater-mesh = { version = "=1.2.1", default-features = false }
parry3d = { version = "0.31", features = ["enhanced-determinism"] }
rayon = "1.12"
serde = { version = "1", features = ["derive"] }
serde_json = { version = "1", features = ["float_roundtrip"] }
sha2 = "0.11"

[profile.release]
codegen-units = 1
lto = "fat"
panic = "abort"
strip = true

[profile.wasm]
inherits = "release"
opt-level = "s"          # X2 chooses "s" or 3 per module from measured size and time
```

The crates are not published to the registry. Each module is built alone (`cargo build -p automata-simulation-wasm --target wasm32-unknown-unknown --profile wasm`), so a feature another member needs cannot leak into it. A check asserts that `wgpu` appears in no lock entry and that the simulation module has no import.

### 5.4 The npm package (*planned*)

```json
{
  "name": "@automataframework/rust",
  "license": "MIT",
  "type": "module",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./builder": { "types": "./dist/builder.d.ts", "import": "./dist/builder.js" },
    "./carve-worker": { "types": "./dist/carve-worker.d.ts", "import": "./dist/carve-worker.js" },
    "./automata-simulation.wasm": "./wasm/automata-simulation.wasm",
    "./automata-simulation.simd.wasm": "./wasm/automata-simulation.simd.wasm",
    "./automata-carve.wasm": "./wasm/automata-carve.wasm"
  },
  "files": ["dist", "wasm", "crates", "Cargo.toml", "Cargo.lock", "clippy.toml", "THIRD-PARTY-NOTICES.md"],
  "dependencies": { "@automataframework/core": "workspace:*" },
  "peerDependencies": { "@automataframework/world-builder": "workspace:*" },
  "peerDependenciesMeta": { "@automataframework/world-builder": { "optional": true } }
}
```

The root entry is browser-safe and imports only `@automataframework/core`. `./builder` imports Node built-ins and the seam types of world-builder as types only, so a game that ships the runtime does not install the build tools. The Rust sources travel in the tarball so the builder can be compiled from an installed package until section 14.3 decides on prebuilt binaries.

The manifest above is the shape at the end of Phase D. Phase E adds nothing to it: the SIMD128 export is declared from the start and its file arrives with `X1`.

### 5.5 How kernels reach consumers (*planned*)

```ts
/** Where a kernel's module bytes come from. Nothing is fetched unless the caller names a source. */
export type KernelSource = URL | Response | BufferSource

/** One loaded module. Dispose it to release the instance and every view. */
export type SimulationKernels = {
  readonly executor: 'wasm' | 'wasm-simd'
  readonly interfaceVersion: number
  readonly structures: StructureKernel
  readonly debris: DebrisKernel
  readonly strands: StrandKernel
  readonly chains: ChainKernel
  readonly morphs: MorphKernel
  readonly solvers: SolverKernel
  readonly paths: PathKernel
  readonly steering: SteeringKernel
  readonly senses: SenseKernel
  readonly culling: CullingKernel
  dispose(): void
}

export function loadSimulationKernels(options: {
  module: KernelSource
  simdModule?: KernelSource
}): Promise<SimulationKernels>

/** Installs the kernels a game opts into. Each consumer falls back to TypeScript when its part is absent. */
export function rust(options: {
  module: KernelSource
  simdModule?: KernelSource
  carve?: { module: KernelSource; worker: () => Worker }
  kernels?: readonly KernelName[]
}): Module
```

`rust()` is an ordinary engine module. On `openRenderer` it loads the module and stores each kernel under `Symbol.for('@automataframework/rust/<kernel>')` in the host parts. A consumer reads its part and otherwise runs the code it has today:

```ts
const kernel = hostOf(simulation.state).parts.get(steeringKernel) as SteeringKernel | undefined
const velocities = kernel ? kernel.steer(walkers, obstacles, seconds) : steer(walkers, obstacles, seconds)
```

The structural type is declared at each end, as `break.ts` does for `removePiece`. A failed load logs one notice and leaves every part absent. No game code changes when the module is missing.

---

## 6. Output 1: the WebAssembly runtime

### 6.1 Two modules, and why the carve module is separate

**Decision: split (`E1`, approved).** `automata-simulation.wasm` holds Tier A, R2 and R3 and runs on the thread that calls it. `automata-carve.wasm` holds Tier B and loads only inside the carve worker, and only when a scene contains a carvable panel.

| Reason | Evidence |
| --- | --- |
| Weight | The mesh engine dominates. Upstream's 85-operation CPU binding is 2.1 MB with gzip (*measured*). The kernels of the simulation module are a few hundred lines each over `std` alone. A game with no carvable panel should download none of the mesh engine. |
| Imports | On `wasm32`, `crater-mesh` depends on `web-time`, `js-sys` and `wasm-bindgen` (*measured*). A single module would inherit those imports and the tool that satisfies them, and would lose the "no import" property that makes the simulation module trivially loadable everywhere. |
| Threads | Guardrail (a) puts every Boolean in a worker. The main thread never needs the mesh engine, and the worker never needs cloth or steering. They are separate instances either way. |
| Failure isolation | A trap in a cut discards the worker's instance. The simulation module, with its retained presentation state, is untouched. |

The cost of one module instead: every game pays the mesh engine's download on first load, and the simulation module needs `wasm-bindgen` glue or the stub. `R0e` measures both shapes for the record and checks the carve probe against the escalation limit of section 6.5.

### 6.2 The raw interface (*planned*)

The simulation module uses a raw C interface with no binding generator: no imports, no generated JavaScript, no hidden allocations. `WebAssembly.Module.imports(module)` must be empty, and a test asserts it.

```text
automata_interface_version() -> u32                      // 1
automata_allocate(bytes: u32, alignment: u32) -> u32        // offset, or 0
automata_release(offset: u32, bytes: u32, alignment: u32)

automata_<kernel>_create(description: u32, bytes: u32, handle_out: u32) -> i32
automata_<kernel>_views(handle: u32, table_out: u32) -> i32   // offsets and lengths of the kernel's buffers
automata_<kernel>_step(handle: u32, arguments: u32) -> i32
automata_<kernel>_release(handle: u32) -> i32
```

- Every export returns a status: `0` for success and a negative code from one enumeration (`invalid handle`, `invalid description`, `out of memory`, `limit exceeded`). There is no last-error global.
- A description is one `#[repr(C)]` record followed by its arrays. Its layout is declared once in `automata-core` and emitted by `cargo run -p automata-core --example layout` into `src/layout/layout.generated.ts`. A test fails when the file is stale.
- The interface version changes whenever a layout or an export changes. The loader refuses a module whose version differs from the one the package was built with.

### 6.3 Memory and zero-copy

- `create` allocates the kernel's whole arena from counts in the description. `step` never allocates, so linear memory cannot grow during a frame and a typed-array view stays valid for the frame.
- A kernel object hands out `Float32Array` and `Uint32Array` views over `memory.buffer`. The wrapper rebuilds them when `memory.buffer` changes identity, which can only happen inside a `create`.
- Large presentation buffers (instance transforms, morph rows, spring offsets, the visible index list) are read by the renderer directly from those views. Small simulation inputs and outputs are copied, because the stores own them (section 3.4).
- The allocator is the target's default. No allocator crate is added.

### 6.4 Loading, the SIMD twin and fallback

1. The host passes sources explicitly. The starter templates wire `new URL('@automataframework/rust/automata-simulation.wasm', import.meta.url)`.
2. The loader probes SIMD128 with `WebAssembly.validate` on a fixed 30-byte module and picks the twin when it validates.
3. It tries `instantiateStreaming` and falls back to `arrayBuffer` plus `instantiate` when the response's media type is wrong, which WebView file schemes often cause (*inferred*).
4. Any failure leaves the parts absent and the game on TypeScript. A trap at run time disposes the instance, removes the parts and reports once through the existing monitor channel. Class E means the switch cannot change simulation results.

Both twins are built from the same source with and without `-C target-feature=+simd128`. They must produce equal bytes on the parity corpus. Phase D builds and ships the scalar module alone. The twin, its lane code and the probe's use by default land in Phase E (`X1`). The `simdModule` option exists from `R0d`, so the loader's signature does not change when the twin arrives. The baseline's feature set is whatever the pinned toolchain enables for the target, recorded by `R0e` from the module's feature section.

### 6.5 Size ceilings (*planned*)

Two kinds of ceiling exist. A **guard** holds through Phase D and stops a regression while the kernels are built. A **final** ceiling is set in Phase E after the size work.

| Module | Guard with gzip | Applies from | When it loads |
| --- | ---: | --- | --- |
| `automata-simulation.wasm` with R1 | 48 KiB | `R1e` | With the `rust()` module |
| `automata-simulation.wasm` with R1, R2 and R3 | 128 KiB | End of Phase D | |
| `automata-carve.wasm` | 768 KiB | `R1e` | On the first carvable panel, inside the worker |
| `automata-simulation.simd.wasm` | 1.15 × the scalar twin | Phase E | Instead of the scalar twin |

`scripts/check-rust.ts --sizes` gzips each built module at level 9 and fails above the ceiling in force. `R0e` builds a probe of each module, records raw, gzip and Brotli sizes, and freezes each guard at the measured size plus 10%, never above the figures here without the owner. If the carve probe exceeds 1 MiB with gzip, the unit stops and brings the owner the measured options: accept it, restrict Tier B to desktop tiers, or drop to Tier A visuals.

Phase E (`X2`) does the size work: the optimisation level per module, the `wasm-opt` decision (`C4`), removal of unused exports, and a check that lazy loading holds (a game with no carvable panel fetches no carve module, and a game that names no kernel fetches nothing). It then replaces each guard with a final ceiling at the optimised size plus 5%, never above the guard.

### 6.6 Hosts

| Host | Graphics | Notes |
| --- | --- | --- |
| Chromium and WebKit browsers | WebGPU or WebGL2 | Both twins. No cross-origin isolation needed. |
| Capacitor (WKWebView, Android WebView) | WebGPU where present, else WebGL2 | Modules are local assets. A strict content security policy needs `'wasm-unsafe-eval'`, which the Rapier packages already require (*inferred*). |
| Tauri (WebView2, WKWebView, WebKitGTK) | WebGPU or WebGL2 | Same modules. The carve worker can be replaced by the native pool (section 11). |

The kernels are independent of the graphics interface. Nothing in `packages/rust` knows which one is active.

---

## 7. R1: hybrid environmental destruction

### 7.1 One model for both tiers: cells are the truth

A destructible piece (`structure3D`) is authored offline as a two-level hierarchy over one set of **cells**.

- **Level 0**: the intact panel, one mesh, one draw.
- **Level 1**: 4 to 8 structural chunks.
- **Level 2**: 4 to 8 shards per chunk. A shard is a cell.

Each cell has a convex collider hull, a flag `anchored`, a strain threshold and edges to the cells it touches, weighted by contact area. The simulation knows a panel only as its set of attached cells and its accumulated strain. Both tiers change that set, so physics, navigation, sound, probes and shadows have one source.

A panel is in exactly one state.

| State | Picture | Collider | Enters when |
| --- | --- | --- | --- |
| `intact` | Level 0 mesh | All cells | Start |
| `carved` | Live Boolean result | Attached cells | A carve removed cells and every remaining cell is still supported |
| `chunked` | Instanced meshes of the attached cells | Attached cells | Strain detached cells, a carve left cells unsupported, or the carve module is absent |
| `collapsed` | None | None | No cell is attached, or the cut cap is reached |

### 7.2 Authoring offline (`automata-builder fracture`)

The component is new and opt-in. A plan without `structure3D` builds the bytes of today, and `fracture3D` keeps writing `SHRD` version 1.

```ts
/** A breakable wall, pillar, slab or room shell. The mesh may be non-convex and hollow. */
export type Structure3D = {
  chunks: number            // 4 to 8
  shards: number            // 4 to 8 per chunk
  seed: number
  inside: string            // material of cut faces
  anchors: 'ground' | readonly { centre3D: Vector3D; size3D: Vector3D }[]
  strain: number            // impulse a cell absorbs before it detaches, in newton seconds
  carve?: { cuts: number }  // 4 to 8 live cuts before collapse. Absent means Tier A only.
}
```

Steps, all in `crates/builder` on `crater-mesh`:

1. `cleanup_mesh` welds the source. `topology_report` must say closed and oriented, else the build fails with the piece's id.
2. Chunk sites are scattered with the stream of `seededRandom`, as `cells.ts` does. Each site's Voronoi polytope inside the piece's bounds is built by plane clipping and closed with `convex_hull_3d`.
3. Each chunk is `Engine::boolean(piece, polytope, Intersection)` on the CPU backend. This is what lifts the convex-only limit: an L-wall, an archway, a pillar and a hollow room are all valid left operands. Where the piece is convex along a brick or grid plane, `PreparedPlaneSlicer` and `split_mesh_by_plane` with `cap: true` do the same cut faster.
4. `TriangleProvenance` separates faces. Operand A keeps the source's material and UVs. Operand B is a cut face and gets the `inside` material and tri-axis UVs: the two coordinates that remain after dropping the axis of the largest absolute normal component, in metres.
5. `MeshComponents::analyze(Edge)` splits a chunk that the piece's shape cut into several parts.
6. Shards repeat steps 2 to 5 inside each chunk.
7. Collider hulls come from `parry3d`'s VHACD on each cell, limited to one hull per cell. A cell whose hull volume exceeds 1.25 times its own volume is subdivided once more.
8. The support graph: two cells are joined when they share a cut plane, with the shared area as weight. A cell is `anchored` when it touches the ground plane or an anchor box.
9. Bindings: for each cell group that spans the panel's thickness, the indices of the navigation links and occlusion boxes that open when the group is gone. For the panel, the 4 to 8 nearest probe indices.

Outputs per piece, little-endian, fixed layout, validated on read in both languages:

| File | Magic, version | Contents | Size target |
| --- | --- | --- | --- |
| `structure.<id>.bin` | `STRC`, 1 | `f32` positions, normals, UVs, material slot per triangle, index ranges for level 0, each chunk and each shard, hull vertices per cell | Geometry-bound |
| `support.<id>.bin` | `SUPP`, 1 | Cell table (level, parent, anchored, centre, volume, threshold), adjacency in compressed rows with areas, bindings (links, boxes, probes) | Under 4 KiB per room-scale structure |

Class P: one digest per fixture, pinned for three systems and three worker counts. The hash of a structure includes the builder's name and version only when the builder is not `typescript`, the rule of M4B section 7.6.

**No second fracture engine.** `D9` lands destruction together with the workspace in Phase D, so structures are authored by the Rust builder from the first day. World-builder gains the `StructureBuilder` seam, the job writer and the readers. It gains no TypeScript implementation of the hierarchy, the support graph or non-convex cutting, because that code would duplicate the builder and serve nothing else. A plan that holds a `structure3D` and has no native builder fails the build with a message that names the builder. It does not silently produce a different world. The convex Voronoi code of `fracture3D` is untouched and stays the only TypeScript fracture path. Run-time parity is unaffected: the loaders, the collapse reference and the debris pool all exist in TypeScript (`G9`).

### 7.3 Tier A: the collapse solver (class E, synchronous)

```ts
export type StructureState = {
  /** One bit per cell, as 32-bit words. Plain data in the store. */
  attached: number[]
  /** Accumulated impulse per cell. */
  strain: number[]
}
export type Impact = { position3D: Vector3D; radius: number; impulse: number }
export type CollapseResult = {
  state: StructureState
  detached: number[]            // cell indices, ascending
  events: StructureEvent[]
}
export function collapse(graph: SupportGraph, state: StructureState, impacts: readonly Impact[]): CollapseResult
```

1. **Strain.** Each impact adds `impulse * max(0, 1 - distance / radius)` to the cells whose centres lie within `radius`. A cell detaches when its strain reaches its threshold.
2. **Support.** A breadth-first search starts from the attached anchored cells, in index order, across edges between attached cells. Every attached cell it does not reach detaches.
3. **Events.** For each binding whose cells are now all detached, one event.

The reference lives in a new module `packages/worlds/src/structures/`. The Rust mirror is a bitset, a queue in a fixed arena and `f64` strain. For the 64-cell limit it is a few hundred integer operations.

`collapseStructure3D(simulation, id, impacts)` replaces the whole-body removal of `breakPiece3D` for a `structure3D`: it stores the new state in the shared atom `worlds:structures`, removes the detached cells' colliders through the physics host part, and emits `breaks` with the cell list. `breakPiece3D` is unchanged for `fracture3D`.

### 7.4 The debris pool and the instance buffer (presentation, class B)

The pool replaces one draw per shard with one instance buffer per structure and material.

- **Caps on active rigid bodies**: Low 12, Medium 24, High 48, Ultra 96. They replace the 8, 16, 32 and 64 of `loose/world.ts` for structures.
- **Sleeping.** A body that stays under a speed threshold for 1.5 s leaves the physics world and stays in the buffer as static rubble. Rubble is capped at four times the active cap. Past either cap the oldest entry fades over 0.5 s and its slot is reused. Under reduced motion, detached cells skip flight and appear as rubble.
- **Buffer.** Twelve floats per instance (a 3×4 row-major transform) and one `u32` (cell index, which selects the index range, and a fade byte). The kernel composes transforms from the presentation world's poses and the pool's bookkeeping. The renderer binds the view and issues **one instanced draw for the outside material and one for the inside material**, on WebGPU and WebGL2 alike.
- **Existing shards.** The same pool and tri-axis UV rule apply to `fracture3D` shards, so Station 8's gate stops issuing one draw per shard without waiting for a structure to be authored.

The saving comes from batching and capping, not from the language. The kernel and its TypeScript twin do the same work. The gate is the measured frame: 17.165 ms must come down to at most 4.0 ms (section 7.8).

### 7.5 Events (*planned* contract, consumers owned by `packages/3d` and `worlds`)

```ts
export type StructureEvent =
  | { kind: 'link'; index: number; open: true }       // clears an entry of PathFlags.closedLinks and bumps the blockers version
  | { kind: 'box'; id: string; open: true }           // SectorOcclusionIndex.setBox(id, true), which also opens sound
  | { kind: 'probes'; indices: readonly number[] }    // at most 16 probe indices, deduplicated, for bounded relighting
  | { kind: 'sunShadow' }                             // refresh the static sun shadow for one frame
```

Each event is a table lookup written offline, so opening a wall is O(1) at run time and no navigation mesh is rebuilt. The link and box events are simulation facts and are class E. The probe and shadow events are presentation.

### 7.6 Tier B: live carving

**What runs where.**

| Step | Thread | Time class | Deterministic |
| --- | --- | --- | --- |
| 1. Carve request: remove the cells the tool covers, run the collapse solver, update colliders, emit events | Simulation tick | Synchronous, under 0.2 ms | Yes, class E |
| 2. Exact Boolean, provenance, islands, hulls | Worker, or the native pool | Asynchronous | Not relied on |
| 3. Swap the panel's mesh and spawn island debris | Render frame | Under 1.0 ms | Presentation |

Step 1 is the whole simulation effect. A cell is removed when its centre lies inside the tool's convex volume, tested in `f64` against the tool's planes. The player and projectiles pass through at the request tick because the panel's compound collider lost those cells. The exact mesh that arrives later changes only what is drawn. A replay, a rollback and a peer without the carve module therefore all compute the same world.

**The guardrails of `D3`.**

| Guardrail | Design |
| --- | --- |
| (a) Always off-thread | The Boolean exists only in `automata-carve`, which is linked only into the worker module and the native crate. The simulation module cannot call it. In a WebView the host supplies `worker: () => Worker`. In Tauri the native pool takes the same job record. |
| (b) Provenance tags cut faces | `TriangleProvenance.operand == B` marks a cut face: `inside` material and tri-axis UVs. Operand A triangles keep their UVs, normals and material, which the Surface algorithm interpolates on the cut. |
| (c) Islands detach | After the Boolean, `MeshComponents::analyze(Edge)` labels components. A component is attached when it holds a triangle whose source belongs to an attached cell. Every other component becomes a presentation body with a `convex_hull_3d` collider and enters the debris pool under its caps. |
| (d) Compound collider update | Step 1 removes the covered cells' hulls from the panel's compound collider through the existing physics host part. No Rapier source changes. |
| (e) Cut cap | `carve.cuts`, 4 to 8. A request past the cap collapses the panel into Tier A rubble. The worker also enforces 20,000 output triangles per panel and 2,000 per tool, and a job that exceeds either moves the panel to `chunked`. |
| (f) No `wgpu` | `crater-mesh` has `default-features = false` in the one workspace entry. The check of section 5.3 fails on any `wgpu` lock entry. |

**Request in the worker.**

```rust
let request = BooleanRequest {
    algorithm: BooleanAlgorithm::Surface,
    operation: BooleanOperation::Difference,
    backend: Backend::Cpu,
    ..BooleanRequest::default()
};
let result = engine.boolean_instances(
    MeshInstance::new(&panel),
    MeshInstance::with_transform(&tool, transform),
    request,
)?;
```

The engine is built once per worker with `cpu_threads(1)`, parallel extraction and validation off, and a bounded `cache_capacity_bytes`. The worker keeps each carved panel's current mesh in its own memory, so a later cut uploads only the tool and a transform. Results are copied once into transferable buffers: positions, normals, UVs, indices, a material slot per triangle, and a list of islands with hull vertices.

**Latency.** A result is shown at `requestTick + carveLatencyTicks` (default 8 ticks, 133 ms) or when it arrives, whichever is later, so the hole does not pop in at a varying delay. Until then the panel draws its previous mesh with the pool's dust burst at the impact. A job that fails, traps or exceeds 500 ms moves the panel to `chunked`, which is always available from the offline cells.

**Without the carve module** the same request produces the same simulation result and the panel goes straight to `chunked`: the hole has the shape of the removed cells instead of the tool. This is the TypeScript fallback for Tier B. No exact Boolean is written in TypeScript.

**The clock import.** `C3`, approved, is a workspace patch that replaces `web-time` with a 30-line stub whose `Instant` counts calls. It removes the twelve `wasm32`-only packages, keeps the carve module import-free and removes the only clock read. The statistics it feeds are discarded. If `R0e` finds that `crater-mesh` needs more of `web-time` than the stub offers, the fallback is the `wasm-bindgen` tool on the carve module alone, with our exports still raw.

### 7.7 Where the pieces live

| Piece | Package or crate | New or changed |
| --- | --- | --- |
| `structure3D` schema and loaders for `STRC` and `SUPP` | `packages/3d` (scene), `automata-core` | New |
| `StructureBuilder` seam, job writer and readers, with no TypeScript structure builder | `packages/world-builder/src/fracture/` | Extended |
| `fracture` command | `automata-builder` | New |
| Collapse reference, state atom, `collapseStructure3D`, carve request | `packages/worlds/src/structures/` | New module |
| Debris pool reference and instanced shard draw | `packages/worlds/src/loose/`, `packages/3d/src/stage/shards/` | Changed |
| Kernels | `automata-simulation`, `automata-carve` | New |
| Worker host and protocol | `packages/rust/src/carving/` | New |

### 7.8 Budgets and gates for R1

The rows below are design limits in Phase D and gates in Phase E (`D9`). Each Phase D unit records its rows on the Apple M1 in its audit. A miss there is logged as Phase E work and does not block the unit, with one exception that is structural and holds from the first commit: no Boolean runs on the thread that renders. Phase E (`X3`) measures every row again on every reference device, and every row must pass for the phase to close.

| Measure | Gate | Machine |
| --- | --- | --- |
| Station 8 broken gate, Ultra, 1280×720, CPU | At most 4.0 ms median (from 17.165 ms), on WebGPU and on WebGL2 | Apple M1 |
| Same view, all 20 tier and viewport pairs | Inside the frozen CPU ceiling of each tier | Apple M1 |
| Debris draws per structure | At most 2 | All |
| Collapse solve, 64 cells, 4 impacts | At most 0.2 ms at the 95th percentile | Apple M1 |
| Same | At most 0.6 ms | Reference phone |
| Carve request, step 1 | At most 0.2 ms at the 95th percentile | Apple M1 |
| Main-thread time attributable to a carve, any single task | At most 4 ms, and no frame over 16.67 ms caused by it | Apple M1 and reference phone |
| Worker cut, 2,000-triangle panel and 200-triangle tool | At most 50 ms at the 95th percentile | Apple M1 |
| Same | At most 150 ms | Reference phone |
| Added GPU memory per destructible room | Under 1.5 MB | All |

The reference devices are fixed by `G7`: the Apple M1 as the desktop, the Samsung S25, the iPhone SE and the iPhone Pro Max as the phones, and the 6th-generation iPad Mini as the tablet. A "reference phone" row must pass on all three phones, and every row marked "All" also on the tablet. Emulation cannot close a gate.

---

## 8. R2: cloth, strands, secondary motion, solvers and morphs

### 8.1 Kernels

| Kernel | Reference | Class | State | Interface shape |
| --- | --- | --- | --- | --- |
| Strands | `cloth/src/strands/solver.ts`, `project.ts`, `curves.ts` | E, falling back to B only with measured cause | Retained per figure: offset, relative velocity, previous rest | One step per figure per tick. Inputs: bone rows (12 floats per joint), wind vector, colliders. Output: the offsets view `stepSecondary` already consumes. |
| Spring chains | `cloth/src/chains/` | B | Retained per figure | Same shape. The reference runs through a third-party spring-bone library on `three` vectors, so exact equality is not attempted. |
| Sheet CPU fallback | `cloth/src/sheet/fallback.ts` | B | Retained per panel | Rows of the chain kernel with the row response of `sheet-step/grade.ts`. The GPU step is untouched. |
| Flexion | `figure-draw/deform/flexion.ts` | E | None | Batch over a figure's flexion nodes. Uses `arc_cosine` of `automata-core`. |
| Morphs | `figure-draw/deform/morphs.ts` | E | Immutable deltas per geometry, structure of arrays | `write(weights)` fills the four-float rows (delta sum and region) in place. |
| Solvers | `animation/solvers/fabrik.ts`, `spline.ts`, `turn.ts`, `constraint.ts`, `retarget.ts`, and `geometry/two-bone.ts` | E | None | One batched call per frame over all queued chains. |

`physical-bone.ts` reads poses from the physics host and stays in TypeScript.

### 8.2 The adapter rule

`packages/cloth` and `packages/3d` convert their objects to flat buffers once, when a figure is registered or a sheet is bound. A kernel never sees a `three` type, a rig object or an entity. The 128-node limit per figure fixes the arena size.

### 8.3 Port in Phase D, decide the default in Phase E

A crossing into WebAssembly has a fixed cost, and several references are tiny. `D9` splits the work.

1. Phase D builds each kernel and its batched call, proves its parity class, and records the reference's and the kernel's time at three loads (1, 8 and 32 figures) on the M1. A kernel's part is installed only when a game names it in `kernels`.
2. Phase E (`X3`) repeats the measurement on the M1 and on every reference phone. A kernel becomes a default of `rust()` only if the batched kernel is at least 1.5 times faster at 8 figures on each of them and no slower at 1 figure.
3. A kernel that fails the rule is deleted in Phase E, with its numbers kept in the audit, so the golden lock of Phase F1 carries no slower path. The reference then stays alone.

Targets (*planned*, judged in Phase E): secondary motion for 8 figures of 128 nodes at most 0.5 ms on the M1. Morph writing for 8 figures of 8,000 vertices and 8 active targets at most 0.4 ms.

GPU morph targets for capable tiers belong to the figures engine core of Phase C. The morph kernel is the CPU path for WebGL2 and for tiers without that feature, and writes the same row layout, so both feed one shader input.

### 8.4 `parry3d` in the runtime module

Cloth colliders are balls, capsules and planes, and the strand reference projects onto them in closed form with rules of its own (hair-only surfaces, card cones). The kernel mirrors that with `glam`. `parry3d` enters the runtime module when one of two measured conditions holds: the probe that opens `R2a` shows its gzip delta is at most 64 KiB with only the shapes and queries in use, or Phase 2 embeds Rapier. Until then it would spend most of the module's ceiling on three formulas.

---

## 9. R3: agents, navigation, steering, senses and CPU culling

| Kernel | Reference | Class | Notes |
| --- | --- | --- | --- |
| Path search | `worlds/src/navigation/search.ts`, `funnel.ts`, `polygons.ts` | E | Polygons and edges are prepared once per mesh. `closedLinks` is an argument. Batched over requests in a tick. |
| Corridor stepping | `navigation/links.ts` (`advancePath`), `agents/paths.ts` (`nextPlace`) | E | Batched over walkers. Link events return as a flat list. |
| Steering | `agents/steer/steer.ts`, `planes.ts`, `solve.ts` | E | Structure-of-arrays walkers. Neighbours come from a uniform grid visited in index order, so the eight nearest within four metres and their tie order equal the reference's. |
| Senses | `agents/senses.ts`, `occlusion/walk.ts`, `boxes.ts` | E | Batches the cone and range tests and `wallsBetween`. The final `query.sight` that reaches physics stays in TypeScript in Phase 1 and is counted for the Phase 2 gate. |
| CPU culling | Fallback of `3d/src/visibility/cull/` | E for the visible set | Six planes against structure-of-arrays boxes, masked by `sectorsSeenFrom`. Output is a compact `Uint32Array` of visible indices that the renderer reads in place. The SIMD twin tests four boxes per step. |

Targets (*planned*): steering for 256 walkers at most 0.4 ms, 64 path requests over a 2,000-polygon mesh at most 1.0 ms, culling 4,096 boxes at most 0.15 ms, all on the M1, judged in Phase E under the rule of section 8.3. Culling serves the WebGL2 tiers, where no compute pass exists, including the `medium-hdr` tier that Phase B1 adds.

Paths and steering feed agent positions, which are simulation state. A mismatch with the reference is a desynchronisation, not a visual difference, so these kernels ship only with the full parity corpus green on Chromium, WebKit and native.

---

## 10. Output 2: the offline builder

### 10.1 One command

```text
automata-builder <command> --job <folder> --threads <count> --seed <integer> [--hash <64 hexadecimal digits>] [options]

  light        scene.json + geometry.bin      -> light.bin, report.json         (today's baker, unchanged bytes)
  fracture     structure.json + geometry.bin  -> structure.bin, support.bin, report.json
  unwrap       charts.json + geometry.bin     -> unwrap.bin, report.json
  coplanar     pieces.json + geometry.bin     -> coplanar.bin, report.json
  collision    model.json + geometry.bin      -> collision.bin, report.json
  levels       model.json + geometry.bin      -> levels.bin, report.json
  navigation   navigation.json + geometry.bin -> navigation-mesh.json, report.json
  pictures     pictures.json + planes.bin     -> planes.out.bin or .ktx2, report.json
```

`light` keeps today's flags (`--scene --geometry --out --bounces --albedo-bounce`) so a retained job replays with the same line after the command name. Every command writes through a temporary file and a rename, refuses an output that is not a folder, and reports `{ builder, version, digest, seconds, warnings }`.

### 10.2 The seam pattern

Each step repeats the shape of `LightBaker`: world-builder defines the job, the report and the default TypeScript implementation, and accepts another implementation as an argument.

```ts
/** One offline build step that reads a file job and writes its results beside it. */
export type BuildStep<Job extends BuildJob, Report extends BuildReport> = {
  readonly name: string
  readonly version?: string
  /** Output-affecting options, independent of worker count. */
  readonly settings?: string
  run(job: Job): Promise<Report>
}
export type BuildJob = { readonly out: string; readonly threads: number; readonly seed: number; readonly hash?: string }
export type BuildReport = { readonly builder: string; readonly version: string; readonly digest: string; readonly seconds: number; readonly warnings: readonly string[] }
```

`LightBaker` keeps its own names and file. The new seams are `StructureBuilder`, `LightmapUnwrapper`, `CoplanarResolver`, `CollisionFitter`, `LevelBuilder`, `NavigationBaker` and `PictureEncoder`, each with a `typescript…` default in world-builder and a `createRust…` in `@automataframework/rust/builder`. A step's name and version enter a content hash only when the step is not the TypeScript one.

### 10.3 Commands

| Command | Engine | Class | Opt-in | Unit |
| --- | --- | --- | --- | --- |
| `light` | The moved baker: own tracer and hierarchy, `rayon` | E for the neutral field after the 32-byte identity. Pinned digests for material bounces. | Already opt-in by passing the baker | `R4m` |
| `fracture` | `crater-mesh`, `parry3d` VHACD | P | `structure3D` | `R1a` |
| `coplanar` | A mirror of `coplanar/find.ts` and `resolve.ts` in `f64`, parallel over pieces | E | None needed: bytes are equal | `R4b` |
| `collision` | `cleanup_mesh`, `repair_mesh`, `parry3d` VHACD | P | A plan setting. `fitCollision` stays the default. | `R4b` |
| `levels` | `simplify_mesh` or `meshopt-rs`, decided by `R4c` | E if `meshopt-rs` reproduces today's bytes, else P | A plan setting unless E | `R4c` |
| `unwrap` | `uvunwrap` with `etagere` or `guillotiere`, decided by `R4a` | P | Props only, by plan setting. Sector surfaces keep the shelf packer. | `R4a` |
| `navigation` | `rerecast` | P | A plan setting. `navcat` stays the default. | `R4d` |
| `pictures` | Mirror of the box downscale and gutter dilation. For KTX2, an optional external encoder found on `PATH` and run as a child process with an argument list and no shell, its output checked by `ktx2` | E for planes that become today's PNGs. KTX2 files are validated, and their content hash carries the encoder's name and version. | KTX2 by plan setting, and only when the encoder is present | `R4e` |

### 10.4 Evaluations with a stated rule

| Evaluation | Compared | Measures | Adopt when |
| --- | --- | --- | --- |
| `R4a` unwrap | Planar-span baker, `uvunwrap` | Charts, seam length, area stretch (weighted mean and maximum), packed share, seconds, equal bytes across three systems and worker counts, on at least 12 imported props | Maximum stretch at most 1%, packed share at least 1.5 times the baker's, bytes equal everywhere |
| `R4c` levels | npm `meshoptimizer` 1.3.0, `simplify_mesh`, `meshopt-rs` | Mean and maximum distance to the source at equal triangle counts, UV seam and border preservation, seconds, bytes | `meshopt-rs` if its bytes equal today's. Else `simplify_mesh` only if its error is lower on at least 80% of the corpus and bytes are stable. Else nothing: the TypeScript path stays alone. |
| `R4d` navigation | `navcat`, `rerecast` | Bake seconds on the reference world, polygon count, path length over 200 fixed pairs, bytes | Bake time is at least 20% of the world build and `rerecast` is at least 3 times faster with path lengths within 1% |
| `R4e` KTX2 | Today's PNG output, and the external encoder of `G6` | Size, quality at matched settings, seconds, load time in both browsers, byte stability of the encoder across three systems | Ships as an opt-in plan setting. With no encoder on `PATH` the build writes today's PNG bytes and reports one notice. Digests are pinned per encoder version only if its bytes prove stable. |

### 10.5 Budgets

The `light` gate stays: at least 6 times the TypeScript wall time on four workers, on every runner. `fracture` for a 64-cell room shell must finish in 2 s on four workers on the M1. Each accelerated step must beat its reference by 4 times on four workers or it is not worth a second implementation.

---

## 11. Output 3: the native bridge

`automata-native` is a library with no WebView or desktop-framework dependency. It exposes the kernels of `automata-simulation` as plain functions over slices and wraps `automata-carve` in a `rayon` pool with a job queue.

A WebView reaches native code only through asynchronous messages. A per-frame kernel with a 0.2 ms budget cannot wait on a message round trip, so the split is:

| Work | In a Tauri build |
| --- | --- |
| Tier B cuts | Native pool. The request and result are the worker protocol's records sent as raw bytes. This is the "native worker pool" of guardrail (a). |
| Builder commands from an editor | Native, in process |
| Batches that already tolerate a tick of latency (path search) | Native if the measured round trip allows, else WebAssembly |
| Per-frame synchronous kernels called from the WebView | WebAssembly, unless `R5b` measures a round trip at or under 1.0 ms at the 95th percentile for a 64 KiB payload on the M1 and on Windows |
| Hosts that run the loop in Rust: headless servers, replay verification, tests | Native, direct calls, no WebAssembly |

The application's own `src-tauri` crate registers the commands. A documented example of about 30 lines shows the glue. A ready-made plugin crate would add the desktop framework's dependency tree to the workspace, so it is a separate decision (`A9`), deferred to `R5b` and kept outside the default workspace members with its own lock file.

**Equality.** Native and WebAssembly builds compile the same `core` and `simulation` sources under the rules of section 3.3, so class E and class B kernels must match bit for bit. The carve path matches if `R0e` shows `crater-mesh` gives equal bytes on `wasm32` and native with one thread. If it does not, carved meshes are class B between the two (same triangles after canonical ordering, positions within one `f32` step) and the simulation is unaffected, because section 7.6 never reads the mesh.

---

## 12. The Phase 2 gate: embedding Rapier

Phase 1 leaves `@dimforge/rapier2d-deterministic-compat` and `@dimforge/rapier3d-deterministic-compat` 0.21.0 alone. `X4`, in Phase E, measures and writes `docs/superpowers/audits/rust-phase-2-gate.md`. Embedding `rapier2d` or `rapier3d` in `crates/simulation` is proposed to the owner only if every criterion passes.

| # | Criterion | Measurement | Go when |
| --- | --- | --- | --- |
| `P1` | Crossing overhead | On the gate scene (Station 8 with 96 active bodies, 64 walkers, 8 figures), time spent in calls between JavaScript and the physics module plus copies between the physics module and the kernels, per frame | Median at least 0.5 ms on the M1 and at least 1.0 ms on every reference phone, or at least 15% of the simulation's CPU time |
| `P2` | Binary size | Gzip size of one embedded 3D module against today's physics module plus `automata-simulation.wasm` | Grows by at most 10% |
| `P3` | Bundle splitting | First-load gzip bytes of a 2D-only game and of a 3D game | A 2D-only game downloads no 3D physics and no more than today. Separate 2D and 3D modules remain possible. |
| `P4` | Determinism | The existing state-hash corpus and the rollback suites, on Chromium, WebKit and native, with `enhanced-determinism` | Every hash equals the current engine's. One differing hash is a no-go. |
| `P5` | Saved state | Snapshots written by the current engine | Still load, or a versioned migration exists |
| `P6` | Fallback | `packages/physics` public exports | Unchanged, and the current packages remain a working fallback behind the same seam |
| `P7` | Version match | The crate version that equals the npm build in use | Identified and pinned. Today's registry versions are `rapier3d` 0.36.1 and `parry3d` 0.31.1 (*measured*), which are not the 0.21.0 npm build. |

`P4` and `P7` decide most of it: an embedded engine at a different version would change every physics-derived hash. If the gate fails, the result is still useful, because `P1` tells which physics queries are worth batching through the existing package.

---

## 13. Migration of `packages/rust-baker`

The package is private and was never published, so no consumer outside the repository exists (*measured*). `D9` builds `packages/rust` once, in Phase D. `R0b` creates the workspace and `R4m`, the unit right after it, moves the baker in, so two Rust workspaces exist for the length of one unit and for no whole phase.

The supersession is one wave: callers move and the old package is deleted in the same pull request, with the pinned digests as proof that nothing moved.

| Item today | After `R4m` | Compatibility |
| --- | --- | --- |
| `createRustBaker(options)` | Exported from `@automataframework/rust/builder`, same options (`binary`, `threads`, `bounces`, `albedoBounce`), same defaults | Identity unchanged: `name: 'rust'`, `version: '1'`, `settings` string byte-equal, so `lightHash` and every stamp are unchanged |
| `rustBaker` | Exported from the same entry | Unchanged: two neutral bounces |
| `resolveRustBakerBinary(binary?)` | Same name and signature. The default becomes `packages/rust/target/release/automata-builder`, with `.exe` on Windows. | The test that expected the old file name expects the new one. No other behaviour changes. |
| Arguments passed to the binary | `light` first, then the same flags | The digest preamble `rust:1:2` is kept byte for byte |
| `packages/rust-baker/native/src/*.rs` | `git mv` to `packages/rust/crates/builder/src/light/`. `vector.rs` and the sampler move to `automata-core` only in a later unit, after the digests are green on the plain move. | `fd845b07…f0c3` and `d156fe4c…a31d` at one, four and all workers on every runner |
| `packages/rust-baker/native/Cargo.lock` | Deleted. Its four direct crates enter the `packages/rust` lock file. | One lock file |
| `packages/rust-baker/tests/*` | `packages/rust/tests/light/` | Same assertions |
| `scripts/check-rust-baker.ts` | Deleted. `scripts/check-rust.ts`, created by `R0b`, gains `streams()`, `measure(5)` and `checkAlcove()` as its first stages. | The three stages and their thresholds are unchanged |
| `ci.yml` job `baker` | Removed. Its steps fold into the `rust` job that `R0b` added (section 14.1). The `gate` job drops `baker` from its `needs` list and its asserted map. | The required check `gate` keeps its name (*inferred*, confirmed in the unit with the repository's protection settings) |
| `knip.json` entry `packages/rust-baker` | Removed. The `packages/rust` entry gains the moved tests and the board. | — |
| `packages/rust-baker/README.md` | Merged into `packages/rust/README.md`, with the replay command `target/release/automata-builder light --scene … --albedo-bounce` | — |
| `docs/superpowers/audits/m4b-2-rust-baker.md` | Link to the package README and the check command updated. Numbers untouched. | — |
| `@automataframework/rust-baker` in any manifest | Removed. World-builder never depended on it. | — |

Order inside `R4m`: move the baker's sources into `crates/builder`, run the three stages, switch the workflow and scripts, delete `packages/rust-baker`. The pull request is green only if the digests equal today's.

---

## 14. CI, publishing and packaging

### 14.1 `ci.yml` (*planned*, approved as `D1` to `D3` and `D6`)

`R0b` adds a `rust` job beside `baker` on the same runner image, and `gate` gains `rust` in its `needs` list and its asserted map. `R4m`, the next unit, moves the baker's stages into it and removes the `baker` job. Both happen in Phase D. The job after `R4m`:

```yaml
  rust:
    runs-on: ubuntu-latest
    timeout-minutes: 25
    steps:
      # checkout, setup-pnpm, setup-node, setup-bun and the install are the steps of today's baker job
      - uses: actions/cache@<pinned>
        with:
          path: |
            ~/.cargo/registry
            ~/.cargo/git
            packages/rust/target
          key: rust-${{ runner.os }}-${{ runner.arch }}-${{ hashFiles('rust-toolchain.toml', 'packages/rust/Cargo.lock') }}
      - run: cargo fmt --manifest-path packages/rust/Cargo.toml --all --check
      - run: cargo clippy --manifest-path packages/rust/Cargo.toml --workspace --all-targets --locked -- -D warnings
      - run: cargo test --manifest-path packages/rust/Cargo.toml --workspace --locked
      - run: cargo build --manifest-path packages/rust/Cargo.toml -p automata-builder --release --locked
      - run: node scripts/build-rust-wasm.ts      # both twins and the carve module, with the wasm profile
      - run: pnpm --filter @automataframework/rust... build
      - run: node scripts/check-rust.ts
      - uses: actions/upload-artifact@<pinned>
        with:
          name: rust-wasm
          path: packages/rust/wasm/
          retention-days: 7
```

- A second matrix entry builds and runs `cargo test` and the digest stages on `macos-latest` and `windows-latest` on pushes to `main`, because class P digests must be proven on three systems (`D2`).
- The parity suites that need a browser (WebAssembly against the reference on Chromium and WebKit) join the existing browser pieces through `scripts/select-browser-tests.ts`. No new browser job.
- The eight `unit` pieces do not build Rust. Unit tests in `packages/rust/tests/*.test.ts` cover the TypeScript side alone, as `rust-baker.test.ts` does today.

### 14.2 `publish.yml` (*planned*, approved as `D4`)

The publish job holds `id-token: write` and deliberately runs no package scripts. Compiling Rust there would run third-party build scripts and procedural macros inside the privileged job. So it does not compile.

1. The `rust` job of the `ci` run on `main` uploads `rust-wasm` with a `digests.json`.
2. The publish job gains `actions: read` and one step that downloads that artifact from `github.event.workflow_run.id` into `packages/rust/wasm/`, then verifies every file against `digests.json` and prints the digests.
3. `scripts/publish-preview.ts` already checks that every file in `exports` is in the tarball, so a missing module fails the publish.

The alternative is to commit the built modules. It removes the artifact hand-off but puts binaries in review and requires byte-reproducible builds on every contributor's machine. The owner approved the artifact (`E4`).

### 14.3 Native binaries

Phase D ships no prebuilt builder. A user compiles it with the pinned toolchain from the sources in the tarball, as the baker's README asks today. `R5c` proposes per-system optional packages (`@automataframework/rust-builder-darwin-arm64`, `-linux-x64`, `-win32-x64`) built by a three-runner matrix. Each is a new npm package whose first version and trusted publisher are the owner's step, so it stays gated on the owner's approval when it is reached (`E3`). No install script downloads a binary.

### 14.4 Third-party notices

`packages/rust/THIRD-PARTY-NOTICES.md` is generated from `cargo metadata` for the crates linked into each shipped module and checked for staleness. It carries the MIT notice of `crater-mesh`, the notices its own file requires (`robust`), and the texts of any excepted licence.

---

## 15. Owner-approval checklist and record

The owner signed off on this specification and on the roadmap of `D9` on 2027-01-02. A row the owner ruled on by name reads **Approved 2027-01-02**. A row that was this document's recommendation and is covered by the sign-off reads **Approved with the specification**. Two rows are not approved and stay gated until they are reached: `E3` and `E5`. Every approved change is made in Phase D unless its row says Phase E.

### A. Rust crates

| # | Crate and version | Where | Licence | Decision |
| --- | --- | --- | --- | --- |
| `A1` | `glam` 0.33 (`std`, `libm`, `bytemuck`), `bytemuck` 1.25 (`derive`) | Every crate | MIT or Apache-2.0 | Approved 2027-01-02 |
| `A2` | `crater-mesh = "=1.2.1"`, `default-features = false`, with its transitive tree of section 2.6 (42 packages on `wasm32`, 31 on native) | `carve`, `builder`, `native`, carve module | MIT, with `F1` | Approved 2027-01-02, with the six-month age rule waived |
| `A3` | `parry3d` 0.31 with `enhanced-determinism` (42 packages on `wasm32`) | `builder` | Apache-2.0, with `F1` (Zlib `foldhash`) | Approved 2027-01-02 for the builder. Runtime use only under section 8.4. |
| `A4` | `rayon` 1.12, `serde` 1, `serde_json` 1, `sha2` 0.11 | `builder`, `native` (`rayon`) | MIT or Apache-2.0 | Approved 2027-01-02. Already in the repository. |
| `A5` | `rerecast` 1.0 (14 packages) | `builder`, `R4d` | MIT or Apache-2.0, with `F1` (Zlib `slotmap`) | Approved 2027-01-02 for evaluation. Ships only if `R4d` passes. |
| `A6` | `uvunwrap = "=0.3.0"`, and one of `etagere` 0.3 or `guillotiere` 0.7 | `builder`, `R4a` | MIT, MIT or Apache-2.0 | Approved 2027-01-02 for evaluation, with the six-month age rule waived for `uvunwrap` if it is selected |
| `A7` | `meshopt-rs` 0.2 | `builder`, `R4c` | MIT | Approved 2027-01-02 for evaluation |
| `A8` | `fast_image_resize` 6.2, `ktx2` 0.5 | `builder`, `R4e` | MIT or Apache-2.0, Apache-2.0 | Approved 2027-01-02. `fast_image_resize` is added only if `R4e` prepares mip chains in the builder. |
| `A9` | A desktop-framework plugin crate for the native bridge | Outside the default workspace, `R5b` | To be listed then | Approved 2027-01-02 as proposed: nothing is added now, and `R5b` brings the crate list to the owner |

Rejected and not requested: `rand_chacha`, `rand_xoshiro`, `rkyv`, `bincode`, `postcard`, `meshopt`, `parry2d` (Phase 1), `bvh`, `rstar`, `landmass`, `dodgy_2d`, `polyanya`, `xatlas-rs`, `image`, `basis-universal`, `intel_tex_2`, `texpresso`, `k`, and every crate tied to an entity-component framework. Section 4.2 gives each reason.

### B. npm dependencies

| # | Change | Decision |
| --- | --- | --- |
| `B1` | New workspace package `@automataframework/rust` with dependency `@automataframework/core` and optional peer `@automataframework/world-builder`. | Approved with the specification |
| `B2` | Removal of `@automataframework/rust-baker` (`R4m`). | Approved with the specification |
| `B3` | No new third-party npm dependency for the runtime. | Approved with the specification |
| `B4` | `binaryen` as a root development dependency. | Not added. It follows `C4`, which is deferred to Phase E. |

### C. Toolchain

| # | Change | Decision |
| --- | --- | --- |
| `C1` | `rust-toolchain.toml`: add `targets = ["wasm32-unknown-unknown"]` and `components = ["clippy", "rustfmt"]`. The channel stays `1.95.0`, which satisfies `crater-mesh`'s `rust-version` of 1.93. | Approved 2027-01-02 |
| `C2` | Raw C interface with no binding generator for `automata-simulation.wasm`. | Approved 2027-01-02 |
| `C3` | For `automata-carve.wasm`: a workspace `[patch.crates-io]` that replaces `web-time` with a local stub crate on `wasm32`, keeping the module import-free. Fallback if `R0e` rejects the stub: the `wasm-bindgen` command-line tool, pinned to the lock file's version (0.2.132 today), on the carve module alone. | Approved 2027-01-02, stub and fallback |
| `C4` | `wasm-opt` (from `binaryen`) after the link. | Approved 2027-01-02 as a deferral: not used in Phase D. `X2` decides in Phase E from measured sizes. |
| `C5` | No WebAssembly threads and no cross-origin isolation requirement. | Approved with the specification |

### D. Workflows

| # | Change | Decision |
| --- | --- | --- |
| `D1` | `ci.yml`: add job `rust` beside `baker` (`R0b`), with the Rust steps of section 14.1 and a 25-minute limit. Add `rust` to `needs` and the asserted map of `gate`. | Approved 2027-01-02 |
| `D2` | `ci.yml`: on pushes to `main`, a `rust` matrix on `macos-latest` and `windows-latest` for class P digests. | Approved 2027-01-02 |
| `D3` | `ci.yml`: upload the `rust-wasm` artifact. | Approved 2027-01-02 |
| `D4` | `publish.yml`: `actions: read`, and a step that downloads and verifies `rust-wasm` from the triggering run. No Rust is compiled in the publish job. | Approved 2027-01-02 |
| `D5` | `scripts/`: add `check-rust.ts` and `build-rust-wasm.ts`. Extend `check-line-budgets.ts` to Rust. Add a `knip.json` entry for `packages/rust`. | Approved 2027-01-02 |
| `D6` | `ci.yml`: remove job `baker` and its entries in `gate`, with its stages folded into `rust` (`R4m`). `scripts/`: delete `check-rust-baker.ts`. `knip.json`: drop the `packages/rust-baker` entry. | Approved 2027-01-02 |

### E. Packaging

| # | Decision asked | Decision |
| --- | --- | --- |
| `E1` | Split the carve module from the simulation module (section 6.1). | Approved 2027-01-02: a separate, lazy carve module |
| `E2` | Guard ceilings of section 6.5, frozen by `R0e` at measured size plus 10%. Final ceilings set by `X2`. | Approved 2027-01-02: 768 KiB with gzip for the carve module, escalated to the owner if the probe exceeds 1 MiB |
| `E3` | Prebuilt builder binaries as per-system optional packages. | **Not approved. Gated on the owner's approval when `R5c` reaches it.** |
| `E4` | Built modules travel as a CI artifact, not as committed files. | Approved with the specification |
| `E5` | First publish of `@automataframework/rust` to npm and its trusted publisher. | **Not approved. Gated on the owner's approval when it is reached.** Until then npm has never seen the package, so `publish-preview` leaves it out. |

### F. Licence exceptions to "MIT or Apache-2.0 only"

| # | Crate | Licence | Reached through | Linked into | Decision |
| --- | --- | --- | --- | --- | --- |
| `F1a` | `xxhash-rust` 0.8.21 | BSL-1.0 | `crater-mesh` (direct) | Carve module, builder, native | Approved 2027-01-02 |
| `F1b` | `foldhash` 0.2.0 | Zlib | `spade`, `hashbrown` under `crater-mesh`, and `parry3d` | Carve module, builder, native | Approved 2027-01-02 |
| `F1c` | `slotmap` 1.1.1 | Zlib | `rerecast` | Builder | Approved 2027-01-02 |
| `F1d` | `unicode-ident` | (MIT OR Apache-2.0) AND Unicode-3.0 | Procedural macros at build time only | Nothing shipped | Note only. Already in the baker's lock file. |

No other exception exists. `scripts/check-rust.ts --licences` holds an allow-list of exactly these crates and fails on any other licence outside MIT and Apache-2.0.

### G. Design decisions

| # | Question | Decision |
| --- | --- | --- |
| `G1` | Simulation truth for carving is the synchronous cell set. The exact mesh is presentation (section 7.6). | Approved with the specification |
| `G2` | Without the carve module, a carve shows the cell-shaped hole of Tier A. | Approved with the specification |
| `G3` | Debris caps 12, 24, 48 and 96 replace 8, 16, 32 and 64 for structures and `fracture3D`. | Approved with the specification |
| `G4` | Phase D ports every kernel with parity. Phase E makes a kernel a default only when it beats its reference by 1.5 times at load, and deletes a kernel that does not (section 8.3). | Approved with the specification |
| `G5` | Class E kernels are thin mirrors and not third-party crates (section 4.4). | Approved with the specification |
| `G6` | KTX2 encoder. | Approved 2027-01-02: an optional external KTX2 encoder found on `PATH`. No C++ is linked into Rust. This matches item `O4` of the content streaming specification. |
| `G7` | Physical reference devices for the timing gates. | Approved 2027-01-02: Samsung S25, 6th-generation iPad Mini, iPhone SE, iPhone Pro Max and Apple M1 |
| `G8` | An ambient clock read inside `crater-mesh` for statistics. | Avoided by the approved stub of `C3`. It returns only if the fallback of `C3` is taken, as a documented exception to the injected-clock rule. |
| `G9` | A `structure3D` is authored only by the Rust builder. World-builder gets the seam and the readers and no TypeScript structure builder (section 7.2). | Approved with the specification |
| `G10` | Timing rows are recorded in Phase D and become gates in Phase E (section 7.8). | Approved with the specification |

---

## 16. Milestones

### 16.1 The roadmap and this work

| Phase | Roadmap content (`D9`) | Units of this document |
| --- | --- | --- |
| **A** | Close M4B and the outside bridge (`M4B.8c`), then the hygiene unlock | None |
| **B1** | GPU pass consolidation and WebGL2 `medium-hdr` | None |
| **B2** | Streaming internals and mockup approvals | None. One contract is fixed for the wiring in Phase D: module bytes and the `structure` and `support` files are ordinary streamed assets, and the carve module is fetched lazily (section 6.1). |
| **C** | Pure visuals and figures engine core | None |
| **D** | Big refactor, the unified `packages/rust`, destruction, public streaming and UI wiring, one full refresh of `create-automata` and `skills/` | **R0**, **`R4m`**, **R1**, **R2**, **R3**, **R4** and **R5**. The template wiring of section 6.4 is part of the single `create-automata` refresh. |
| **E** | Optimisation on real hardware and the `waiting === 0` warm-up lock | **`X1`** SIMD128, **`X2`** sizes, **`X3`** timing gates, **`X4`** the Phase 2 gate |
| **F1** | The `M5.0` release | None. The interface version, the record versions, every digest and every ceiling are part of the golden lock. The package's first npm publish needs `E5`. |
| **F2** | The `S2-world` editors after `M5.0` | None |

How the milestones of `D7` fall on the phases:

| Milestone | Content | Phase |
| --- | --- | --- |
| **R0** Foundation | The workspace, toolchain and workflow changes, interface skeleton, loader and fallback, size probes | D |
| **R1** Destruction | Instanced pool for `fracture3D`, then `structure3D`, Tier A collapse, events, Tier B carving | D |
| **R2** Cloth, solvers, morphs | Section 8 | D |
| **R3** Agents and culling | Section 9 | D |
| **R4** Builder | `R4m` (the baker), then unwrap, coplanar, collision, levels, navigation, pictures | D |
| **R5** Native bridge | `automata-native`, the Tauri measurement, the binary packaging proposal | D |
| **X1 to X4** Tuning | SIMD128 twin, size work, timing gates on real hardware, Phase 2 gate | E |

The audit's Step 3a and Step 3b remain the source of the budget figures and the cap table. Their destruction content (instancing, tri-axis UVs, caps, hierarchy, anchors, events) is R1.

Inside Phase D the order is R0, with `R4m` right after `R0b`, then R1. R2, R3, R4 and R5 do not depend on each other and can run beside R1 once `R0d` has landed.

### 16.2 Units

Every unit lands behind the fallback, adds or extends one parity or digest suite, and records its numbers in `docs/superpowers/audits/rust-<unit>.md`.

**Phase D**

| Unit | Delivers | Needs | Proof |
| --- | --- | --- | --- |
| `R0a` | The decisions of section 15 copied into `docs/owner-rules.md`. `rust-toolchain.toml` change (`C1`). | — | `rustup show` lists the target and components |
| `R0b` | `packages/rust`: the package, the Cargo workspace, every crate of section 5.2 as a shell, the `rust` job beside `baker`, `check-rust.ts` with its licence and ambient-state stages | `R0a` | `cargo test` and `cargo clippy` green. The `baker` job and both bake digests untouched. |
| `R4m` | The baker's supersession (section 13) | `R0b` | The three stages with today's digests on Linux, macOS and Windows. `packages/rust-baker` and the `baker` job gone. |
| `R0c` | `automata-core` (angles, both streams, layouts, record readers and writers), generated layout file, Rust line budgets | `R4m` | Angles and streams equal the TypeScript functions over 10⁶ inputs. `check-line-budgets` exits 0. |
| `R0d` | `automata-simulation-wasm` skeleton, loader, `rust()` module, fallback path | `R0c` | No imports. Interface version check. A failed load leaves a sample game unchanged on Chromium and WebKit. |
| `R0e` | Probes: sizes of both module shapes, `crater-mesh` equality on `wasm32` and native, the clock stub | `R0d` | An audit with every number. Guard ceilings frozen. The carve probe is under 1 MiB with gzip, or the owner is asked (`E2`). |
| `R1a` | `fracture` command, `STRC` and `SUPP` records, loaders, the `StructureBuilder` seam | `R0e` | Pinned digests on three systems. L-wall, archway, pillar and hollow-room fixtures. `support` under 4 KiB. |
| `R1b` | Debris pool and instance buffer, reference and kernel, tri-axis UVs for `fracture3D` | `R0d` | Two draws per structure. Frames on WebGPU and WebGL2. Station 8 CPU recorded. |
| `R1c` | Tier A: collapse solver, `worlds/structures`, `collapseStructure3D`, collider cell removal | `R1a`, `R1b` | Class E corpus of 10,000 seeded impact sequences. Solve time recorded. |
| `R1d` | Events wired to links, boxes and sound, with the probe and shadow events exposed | `R1c` | A walker routes through a fresh breach on the next tick. Sound transmission changes. |
| `R1e` | Tier B: `automata-carve`, worker module and host, the six guardrails | `R1c` | Replays with and without the module give equal state hashes. No Boolean on the rendering thread. No `wgpu` in the lock file. Cut times recorded. |
| `R2a` | Strands kernel, and the `parry3d` runtime probe | `R0d` | Class E or documented B. Times recorded. |
| `R2b` | Chains and the sheet fallback | `R2a` | Class B by teacher forcing |
| `R2c` | Morphs and flexion | `R0d` | Class E. Row bytes equal. |
| `R2d` | Batched solvers | `R0d` | Class E per solver. Times recorded. |
| `R3a` | Path search and corridor stepping | `R0d` | Class E over 2,000 fixed routes with closed links |
| `R3b` | Steering | `R0d` | Class E over 1,000 ticks of 256 walkers |
| `R3c` | Senses and the occlusion batch | `R0d` | Class E. The count of remaining `query.sight` calls recorded. |
| `R3d` | CPU culling | `R0d` | Visible sets equal on the WebGL2 tiers |
| `R4a` to `R4e` | The evaluations and commands of section 10 | `R4m`, `R0e` | Each rule of section 10.4 |
| `R5a` | `automata-native` and its pool | `R1e` | Native equals WebAssembly on every corpus |
| `R5b` | Tauri round-trip measurement and the example glue | `R5a` | The 1.0 ms rule of section 11 |
| `R5c` | Binary packaging proposal | `R4a` to `R4e` | Brought to the owner as `E3`. Nothing is built or published without that approval. |

**Phase E**

| Unit | Delivers | Needs | Proof |
| --- | --- | --- | --- |
| `X1` | The SIMD128 twin: build, lane code for culling, morphs and steering, the probe used by default | Phase D | The twin equals the scalar module bit for bit on every corpus, on Chromium and WebKit. Speedup recorded per kernel. |
| `X2` | Size work and final ceilings (section 6.5), the `wasm-opt` decision (`C4`) | `X1` | Final ceilings frozen and enforced. Lazy loading verified from network logs of three sample games. |
| `X3` | Timing gates on the reference devices of `G7`: every row of section 7.8, the targets of sections 8.3 and 9, and the default-kernel rule | `X1` | Every row of section 7.8 passes on every device it names. Each kernel is either a default or deleted. |
| `X4` | Phase 2 Rapier-embedding benchmark gate (section 12) | `X3` | A go or no-go per criterion, delivered to the owner |

### 16.3 Gates

| Phase | Closes, for this work, when |
| --- | --- |
| **D** | `packages/rust-baker` is gone with both bake digests equal. Class E corpora and class P digests are green on three systems, and every kernel's corpus is green on Chromium, WebKit and native. Replays with and without each module give equal state hashes. The six guardrails hold. Frames are reviewed under the 3D rendering rules of `AGENTS.md` (walkthrough, moving and settled frames, both graphics interfaces, four tiers). Each R4 evaluation has a written decision. No existing build digest moved. Native equality is proven. The rows of section 7.8 are recorded on the M1. Guard ceilings hold. |
| **E** | Every row of section 7.8 passes on the Apple M1, the three reference phones and the reference tablet. Each kernel is a default or deleted. The twin equals the scalar module. Final ceilings are frozen. The Phase 2 audit is delivered. |
| **F1** | Nothing of this document changes except fixes. The interface version, record versions, digests and ceilings are part of the golden lock. |

---

## 17. Verification commands

```sh
# Repository checks, as AGENTS.md lists them
pnpm install --frozen-lockfile
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && pnpm build
bun scripts/check-line-budgets.ts

# Rust workspace (Phase D, from R0b)
cargo fmt --manifest-path packages/rust/Cargo.toml --all --check
cargo clippy --manifest-path packages/rust/Cargo.toml --workspace --all-targets --locked -- -D warnings
cargo test --manifest-path packages/rust/Cargo.toml --workspace --locked
cargo build --manifest-path packages/rust/Cargo.toml -p automata-builder --release --locked
node scripts/build-rust-wasm.ts

# From R4m: the baker's three stages first, then licences, ambient state, layout, sizes and parity
pnpm --filter @automataframework/rust... build
node scripts/check-rust.ts

# Guardrail (f) and the import rule
cargo tree --manifest-path packages/rust/Cargo.toml --workspace -i wgpu        # must report no match
node scripts/check-rust.ts --imports                                            # the simulation module has none

# Parity on both browser engines, then 3D frames on a Mac
pnpm test:browser:pkg rust
pnpm test:browser:3d:webkit

# Phase E: the twin against the scalar module, then timing gates on the reference devices
node scripts/check-rust.ts --parity --executor wasm-simd
node scripts/check-rust.ts --timings

# Workflow edits
actionlint
git diff --check
```

---

## 18. Risks

| Risk | Effect | Answer |
| --- | --- | --- |
| `crater-mesh` is 11 days old | Behaviour or interface may change | Exact pin. All use sits behind `automata-carve`. Tier A and the cell truth do not need it at run time. |
| The carve module exceeds its ceiling | Slow first cut on phones | Lazy load in a worker. Escalation rule of section 6.5. Tier A visuals remain. |
| A Boolean fails on an awkward tool pose | A cut is not shown | The panel goes to `chunked`. The simulation already holds the hole. |
| Native and `wasm32` differ in `crater-mesh` output | Carved pictures differ by a rounding step | Presentation only by design. Class B rule of section 11. |
| A class E mirror drifts from its reference | Desynchronisation between peers | Corpora run on every push in three environments. A kernel's part is removed at the first trap. |
| Crossing cost exceeds the gain for small kernels | Slower than today | The 1.5 times rule. "Measured, not ported" is a valid close. |
| The publish artifact hand-off fails | A tarball without modules | `publish-preview` already fails on a missing `exports` file |
| Two required CI systems lengthen runs | Slower merges | macOS and Windows run on `main` only. Pull requests run Linux. |
| Physical device numbers miss the gates | Phase E cannot close | Caps scale by tier, and Tier B can be limited to desktop tiers |
| Two Rust workspaces and two Rust jobs between `R0b` and `R4m` | Two lock files for one unit | They share no source, and `R4m` is the next unit |
| Timing gates close only in Phase E | A slow path is found late | Every Phase D unit records its numbers on the M1, so Phase E starts from a ranked list, and the structural guardrail (no Boolean on the rendering thread) holds from the first commit |

---

## 19. Where this document departs from earlier planning text

1. **Run-time Booleans.** The graphics gap audit advised against run-time Booleans on the web because a synchronous cut stalls the frame. `D3` adopts them with guardrails, and section 7.6 removes the stall and the replay hazard by keeping the cut off-thread and out of the simulation's truth. The audit's build-time hierarchy is Tier A unchanged.
2. **Cargo dependencies and workflow files.** M4B fixed "nothing from Cargo" and "no workflow change" for its own duration. This work needs both, and section 15 records the owner's approval of each change.
3. **Debris caps.** The audit's 12, 24, 48 and 96 replace the 8, 16, 32 and 64 of the base commit.
4. **Names.** Early planning text writes `crates/sim`, `crates/wasm` and `crates/tauri`. Full-word names give `crates/simulation`, `crates/simulation-wasm`, `crates/carve-wasm` and `crates/native`.
5. **Unwrap.** M4B declined an unwrap library. A Rust unwrap behind a seam also removes the objection that world-builder may not depend on `three`. It stays an evaluation for props, and sector surfaces keep their packer.
6. **KTX2.** Planning text assumes KTX2 preparation. None exists at the base commit and no encoder passed the criteria, so the owner chose an optional external encoder on `PATH` (`G6`).
7. **Milestone slotting.** The first plan slotted R0 to R5 into Step 3a and Step 3b. `D9` replaces that with two phases: all of R0 to R5 in Phase D, so the workspace is built once, and the SIMD128 twin, size work, timing gates and the Phase 2 gate in Phase E.
8. **TypeScript structure builder.** Early planning text gave world-builder a convex TypeScript builder for `structure3D`. `D9` removes it, so no fracture code is written to be thrown away. Run-time fallback parity is unchanged.
