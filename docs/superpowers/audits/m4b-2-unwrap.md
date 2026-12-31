# M4B.2h · Lightmap UVs on the physics barrel

**Keep the current baker for sector surfaces.** On this barrel, `unwrapUVs` cut 52 charts and 7.69 m of seams. It more than doubled the share of the cropped image covered by triangles. It also increased area distortion and took longer at the median on both engines. One curved prop gives little evidence for replacing the layout of walls and floors that already have planar spans.

For a later unit outside M4B, test `unwrapUVs` on a wider set of imported props before adopting it for those assets. Include packed regions with several meshes and inspect baked seams. Keep the import in an offline step outside `world-builder`, whose architecture test forbids a dependency on `three`.

## Results

| Layout | Charts | Area stretch | Seam (m) | Packed share, full / cropped | Median seconds, Node / Bun | Equal UV bytes |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `unwrapLightmaps` | 82 | 0.000099% | 36.764751 | 0.024041% / 7.1121% | 0.0016225 / 0.0022922 | Yes |
| `unwrapUVs` | 30 | 0.055015% | 29.072984 | 0.024041% / 15.8446% | 0.0030272 / 0.0039168 | Yes |

The [physics barrel](../../../packages/examples-3d/physics/public/models/barrel/model.glb) has flat caps and curved sides. Both runs used all 176 triangles of its single mesh, one 2048 × 2048 atlas, 16 texels per metre and two pixels of padding. Neither layout dropped faces or reduced density.

- **Charts and seams.** Count distinct chart IDs assigned to faces. Match undirected edges by exact endpoint positions, including across duplicate vertices. Sum each shared edge between different charts once in metres. Open edges contribute nothing.
- **Area stretch.** For each triangle, the target area in pixels is its area in square metres times 16². Divide the sum of absolute differences between UV pixel area and target area by the sum of target areas. Zero is ideal. This measure does not capture angular distortion.
- **Packed share.** Divide summed UV triangle area by the full atlas area. Fixed density makes that fraction nearly identical. For the cropped share, apply the [baker’s crop rule](../../../packages/world-builder/src/light-bake/gather.ts) to both outputs. Round each maximum pixel coordinate up and add two pixels. The baker used 834 × 17 pixels and `unwrapUVs` used 74 × 86. These are geometric areas, before rasterization or edge dilation.

## What ran

The [baker’s packer](../../../packages/world-builder/src/surfaces/pack.ts) takes planar spans. It has no general mesh unwrap step. The script adapts the barrel by grouping edge-connected faces whose unit normals have a dot product of at least 1 − 10⁻¹⁰. It projects each group onto orthonormal axes in the first face’s plane, starting along its first edge. It sends those spans to `unwrapLightmaps` in one near region. The 82 charts therefore depend on the adapter.

The script calls `three` 0.188.0’s `unwrapUVs` in lightmap mode on the original indexed positions. It restores the input geometry before each call and expands the new `uv1` by its output index. Neither method uses the barrel’s material UVs. Decision D6 excludes xatlas.

Each engine ran five warm-ups followed by 21 timed calls per layout, alternating layouts. Wall time includes span construction or mesh unwrapping, packing and conversion to triangle-corner UVs. It excludes file loading, initial geometry and face preparation, hashing, measurement and lighting. The ranges overlap, so the median difference on this small mesh is a poor predictor of whole-bake time.

| Engine | Baker seconds, min to max | `unwrapUVs` seconds, min to max |
| --- | --- | --- |
| Node 24.19.0 | 0.0008843 to 0.0030148 | 0.0015283 to 0.0050020 |
| Bun 1.5.0 | 0.0016239 to 0.0057812 | 0.0030394 to 0.0103539 |

## Byte determinism

Each hash covers 4,224 bytes, one little-endian Float32 pair per corner in source triangle order. The script checks every repeat against the first output. Both engines produced the same hash for each method on this fixture. Timings and chart IDs are outside the hash.

| Layout | Engine | SHA-256 |
| --- | --- | --- |
| `unwrapLightmaps` | Node 24.19.0 | `62cdd7b5ca7170c504c9959861c6b8ae84577dfd8b2b46161a77ce5b0b6edd60` |
| `unwrapLightmaps` | Bun 1.5.0 | `62cdd7b5ca7170c504c9959861c6b8ae84577dfd8b2b46161a77ce5b0b6edd60` |
| `unwrapUVs` | Node 24.19.0 | `2b65388be16c340ae96cc5f299744d39f4419febaba2a7002df1a2d108b10f44` |
| `unwrapUVs` | Bun 1.5.0 | `2b65388be16c340ae96cc5f299744d39f4419febaba2a7002df1a2d108b10f44` |

## Reproduce

Run the [comparison script](../../../scripts/m4b-2h-unwrap-compare.ts) from the repository root on the same checkout. Compare the two `sha256` fields by method across engines. Times vary by run.

```sh
pnpm install --frozen-lockfile
pnpm build
node scripts/m4b-2h-unwrap-compare.ts
bun scripts/m4b-2h-unwrap-compare.ts
```
