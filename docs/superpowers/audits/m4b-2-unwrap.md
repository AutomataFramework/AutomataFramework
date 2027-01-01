# M4B.2h · Lightmap UVs on the physics barrel

**Keep the current baker for sector surfaces.** On this barrel, `unwrapUVs` cut 52 charts and 7.69 m of seams. It more than doubled the share of the cropped image covered by triangles. It also increased area distortion and took longer at the median on both engines. One curved prop gives little evidence for replacing the layout of walls and floors that already have planar spans.

Adopting `unwrapUVs` in the baker would require a separate unit outside M4B. First test it on a wider set of imported props. Include packed regions with several meshes and inspect baked seams. Keep the import in an offline step outside `world-builder`, whose architecture test forbids a dependency on `three`.

## Results

Both layouts used the single mesh in `packages/examples-3d/physics/public/models/barrel/model.glb`. The [barrel](../../../packages/examples-3d/physics/public/models/barrel/model.glb) combines flat caps and curved sides. Its 528 vertex records and 528 indices form 176 triangles. The node has no transform, so model distances are world distances.

| Measure | Baker (`unwrapLightmaps`) | `unwrapUVs` |
| --- | ---: | ---: |
| Charts | 82 | 30 |
| Area stretch, weighted mean / maximum | 0.000099% / 0.000660% | 0.055015% / 3.868265% |
| Seam length | 36.764751 m | 29.072984 m |
| Packed share, full / cropped | 0.024041% / 7.1121% | 0.024041% / 15.8446% |
| Median seconds, Node / Bun | 0.0013098 / 0.0015795 | 0.0021851 / 0.0034185 |
| Equal UV and chart bytes across engines | Yes | Yes |

Both layouts used a 2048 × 2048 atlas at 16 texels per metre. The baker reserves a two-pixel gutter. With the same padding setting, `unwrapUVs` adds half a pixel per side to protect texel centres. Neither layout dropped faces or reduced density.

- **Charts and seams.** Count distinct chart IDs assigned to faces. Match undirected edges by exact endpoint positions, including across duplicate vertices. Sum the Euclidean length of each shared edge between different charts once. Open edges add 3.894470 m to either layout if counted as boundaries. They are independent of the cuts.
- **Area stretch.** For each triangle, let `T` be world area times 16² and `P` be the absolute cross product of two UV edges times 2048² / 2. Both are in square pixels. Report `100 × Σ|P − T| / ΣT` and `100 × max(|P − T| / T)`. Zero is ideal. These measures miss angular distortion.
- **Packed share.** Report `100 × ΣP / 2048²`. A separate check projected each pair of UV triangles onto their edge normals. Every pair had a separating axis, so summing areas counts no interior twice. Fixed density makes that fraction nearly identical. For the cropped share, apply the [baker’s crop rule](../../../packages/world-builder/src/light-bake/gather.ts) to both outputs. Round each maximum pixel coordinate up and add two pixels. The baker used 834 × 17 pixels and `unwrapUVs` used 74 × 86. These are geometric areas, before rasterization or edge dilation.

## What ran

The [baker’s packer](../../../packages/world-builder/src/surfaces/pack.ts) takes planar spans. It has no general mesh unwrap step. The script adapts the barrel by grouping edge-connected faces whose unit normals have a dot product of at least 1 − 10⁻¹⁰. It projects each group onto orthonormal axes in the first face’s plane, starting along its first edge. It sends those spans to `unwrapLightmaps` in one near region. The 82 charts therefore depend on the adapter.

The script loads `three` 0.188.0’s `examples/jsm/utils/unwrapUVs.js` through `three/addons/utils/unwrapUVs.js` and calls `unwrapUVs` in lightmap mode on the original indexed positions. It restores the input geometry before each call and expands the new `uv1` by its output index. Neither method uses the barrel’s material UVs. Decision D6 excludes xatlas.

These single-machine timings used an AMD Ryzen 7 5825U on Windows 11 Pro (10.0.26300), Node 24.19.0 and Bun 1.5.0. Each engine ran five warm-ups followed by 21 timed calls per layout, alternating layouts. Wall time includes span construction or mesh unwrapping, packing and conversion to triangle-corner UVs. It excludes file loading, initial geometry and face preparation, hashing, measurement and lighting. The ranges overlap, so the median difference on this small mesh is a poor predictor of whole-bake time.

| Engine | Baker seconds, min to max | `unwrapUVs` seconds, min to max |
| --- | --- | --- |
| Node 24.19.0 | 0.0007308 to 0.0019485 | 0.0012008 to 0.0045009 |
| Bun 1.5.0 | 0.0009176 to 0.0025711 | 0.0016815 to 0.0083994 |

## Byte determinism

Each SHA-256 digest covers 4,928 bytes in source triangle order. First come 528 little-endian Float32 UV pairs in corner order, then 176 little-endian signed Int32 chart IDs, one per triangle. The script compares every repeat with the first buffer. We also compared the buffers directly between engines. Both layouts matched on this mesh. Timings are outside the hash.

| Layout | Engine | SHA-256 |
| --- | --- | --- |
| `unwrapLightmaps` | Node 24.19.0 | `f82cd24cedfd5953a4cc3f4a31d1ce57942dc7b719bf258ca7a8c31074820f94` |
| `unwrapLightmaps` | Bun 1.5.0 | `f82cd24cedfd5953a4cc3f4a31d1ce57942dc7b719bf258ca7a8c31074820f94` |
| `unwrapUVs` | Node 24.19.0 | `7bacd62160d3c4fb91b18716d12a0afc1f82d85a59de4d67e6d5a68e0a26a6c6` |
| `unwrapUVs` | Bun 1.5.0 | `7bacd62160d3c4fb91b18716d12a0afc1f82d85a59de4d67e6d5a68e0a26a6c6` |

## Reproduce

Run the [comparison script](../../../scripts/m4b-2h-unwrap-compare.ts) from the repository root on the same checkout. Compare the two `sha256` fields by method across engines. For a direct comparison, append `--bytes` to each script command and compare the Base64 `bytes` fields by method. Times vary by run.

```sh
pnpm install --frozen-lockfile
pnpm build
node scripts/m4b-2h-unwrap-compare.ts
bun scripts/m4b-2h-unwrap-compare.ts
```
