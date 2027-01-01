# M4B.3c · Meshlets in the ultra gallery

**Keep M4B.3b per-instance culling.** Across five views of the Modern gallery, the simulation submitted 2,357 triangles with instance boxes and 2,467 with meshlet spheres. Tight boxes around the same meshlets tied the baseline. Only the bulb split into smaller draws. The sphere path needed 66 command slots per view, up from 21.

[Decisions D2 and D14](../specs/2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md) put geometry at scale in scope and limit this unit to an evaluation. No `meshlets` line joins `PassSettings`. The trial changes no preset, asset or renderer.

## Measured in a CPU simulation

The [Modern example](../../../packages/examples-3d/modern/src/main.ts) supplied the gallery geometry and cameras. The trial assumed the optional `gpuCulling` path at ultra, with a 640 × 360 canvas at the [2.5 pixel ratio](../../../packages/examples-3d/modern/public/content/modern.json). It replayed static views at 1,600 × 900 with one pixel of padding and no jitter. The counts cover the rigid shell and props. They exclude the moving character, water pass, reflections, shadows and monitor. There was no device frame capture.

### What survived culling

Each view starts with 2,036 triangles. Each cell gives submitted triangles, active commands and the percentage of input triangles rejected. The previous depth image contains the hall shell alone. Each view has equal weight, irrespective of time spent there in play.

| View | Instance boxes | Meshlet spheres | Tight meshlet boxes |
| --- | ---: | ---: | ---: |
| Bay | 104 / 16 / 94.9% | 116 / 20 / 94.3% | 104 / 16 / 94.9% |
| Hall | 2,030 / 19 / 0.3% | 2,036 / 66 / 0.0% | 2,030 / 64 / 0.3% |
| Pool | 84 / 12 / 95.9% | 114 / 19 / 94.4% | 84 / 12 / 95.9% |
| Box | 47 / 8 / 97.7% | 97 / 13 / 95.2% | 47 / 8 / 97.7% |
| Bay turned | 92 / 14 / 95.5% | 104 / 19 / 94.9% | 92 / 14 / 95.5% |
| All five | 2,357 / 69 / 76.8% | 2,467 / 137 / 75.8% | 2,357 / 114 / 76.8% |

The frustum accounted for every rejection here. The [kernel](../../../packages/3d/src/visibility/cull/kernel.ts) skips hierarchical depth tests at spans of 64 pixels or more. No surviving instance qualified. In Hall, 42 sphere boxes qualified and read 1,034 depth cells. The other views had no eligible sphere boxes. Replacing the shell depth with clear depth gave identical counts.

Two synthetic occluders tested whether smaller bounds could help. Each covered one half of the screen at depth 0.95, taking the nearer of that depth and the shell. The right half in Hall hid 42 sphere clusters containing 1,764 triangles. That left 272 triangles and 24 active commands, compared with 2,030 and 19 for instances. Tight boxes left 152 and 19. The left half in Hall and both halves in the other four views left gallery counts unchanged.

### A denser mesh

A separate stress test placed the [indexed body](../../../packages/base-figures/models/automata-boy.glb) at the watchman's initial position in all five views. It froze the bind pose and tested this mesh alone against the same depth images. The table counts triangles submitted out of 10,406. These rows do not contribute to the gallery totals.

| View and occluder | Instance | Spheres | Tight boxes |
| --- | ---: | ---: | ---: |
| Bay, shell | 10,406 | 10,406 | 10,406 |
| Bay, left half | 10,406 | 7,744 | 7,040 |
| Bay, right half | 10,406 | 7,590 | 7,078 |
| Hall, shell | 10,406 | 10,406 | 10,406 |
| Hall, left half | 10,406 | 448 | 320 |
| Pool, shell | 10,406 | 3,904 | 3,072 |
| Box, shell | 0 | 0 | 0 |
| Bay turned, shell | 10,406 | 10,406 | 10,406 |
| Bay turned, right half | 10,406 | 4,416 | 2,368 |

The body was partly outside the Pool view. The kernel kept the whole instance, while the frustum rejected 102 of 163 sphere clusters. In Hall the left occluder rejected 156 clusters by depth alone. A moving pose would need conservative bounds for deformation. This trial gives no estimate of that cost.

### Cluster size and storage

The builder kept each draw separate and capped each cluster at 64 triangles and 128 distinct vertex records. The gallery uses expanded triangle corners. With three records per triangle, the vertex cap binds at 42 triangles. The 1,920-triangle bulb accounted for 46 clusters. Each of the other 20 draws fit in one.

| Measure | Gallery | Indexed body |
| --- | ---: | ---: |
| Source vertex records | 6,108 | 6,503 |
| Clusters | 66 | 163 |
| Triangles per cluster, mean / max | 30.85 / 42 | 63.84 / 64 |
| Vertices per cluster, mean / max | 92.55 / 126 | 48.60 / 60 |
| Vertex references across clusters | 6,108 | 7,921 |
| Sphere radius in metres, median / max | 0.0400 / 6.0208 | 0.0682 / 0.4451 |
| Sphere diameter divided by largest vertex separation, median / max | 1.0022 / 1.1461 | 1.0230 / 1.2474 |
| Cluster descriptors + vertex references + local indices, bytes | 1,056 + 24,432 + 6,108 | 2,608 + 31,684 + 31,218 |
| Packed spheres, bytes | 1,056 | 2,608 |
| Draw index bytes, instance / clustered | 0 / 24,432 | 124,872 / 124,872 |

The largest pairwise distance gives a lower bound on the enclosing diameter. A ratio near one can still give a loose box around a flat wall. The kernel accepts axis-aligned boxes, so the trial passed the cube enclosing each sphere. The tight-box control used the extrema of the same vertices. It recovered all 110 extra gallery triangles.

The builder returned four 32-bit words per descriptor, 32-bit vertex references and byte indices. The trial expanded those local indices into one reordered 32-bit index stream per mesh. The builder arrays can then be discarded. The body can replace its existing index stream if no other pass needs the original order. The gallery starts unindexed. Neither case duplicates vertex attributes.

### Build and cull time

Times are milliseconds per build or per view on a busy 16-thread host. Each entry gives the median and the full range of 21 batch averages after five warm-up batches. The trial reversed the order of the two paths each round. These are single-thread CPU costs. GPU time and end-to-end performance remain unknown.

| Work | Instances | Spheres |
| --- | ---: | ---: |
| Gallery build | 0.1182 (0.0561 to 0.1606) | 4.3898 (3.9592 to 5.6284) |
| Gallery cull | 0.0236 (0.0180 to 0.0333) | 0.0711 (0.0524 to 0.1372) |
| Body build | 0.4156 (0.2252 to 3.1016) | 14.5073 (9.2986 to 49.6803) |
| Body cull | 0.0017 (0.0009 to 0.0069) | 0.3230 (0.1751 to 0.8433) |

Each build batch ran ten times on decoded inputs. The baseline scanned positions by index for extrema. The alternative built clusters, computed and checked radii, formed boxes and wrote reordered indices. Each cull batch repeated the five shell views 30 times, including command allocation and writes. File loading, depth generation, validation of outputs and profiling ran outside the timers. A separate profile showed time in the cluster builder and the corner projection loop. Host load varied enough that the recommendation rests on work counts.

## Inferred draw cost and compatibility

The [draw path](../../../packages/3d/src/visibility/indirect/draw.ts) allocates five 32-bit words per command and an 80-byte header plus 32 bytes per bound. The following sizes assume fresh buffers sized to the exact count. Existing buffers can retain a larger capacity. Each pair gives instances first and clusters second.

| Per view | Gallery | Indexed body |
| --- | ---: | ---: |
| Bound buffer, bytes | 752 / 2,192 | 112 / 5,296 |
| Indirect command buffer, bytes | 420 / 1,320 | 20 / 3,260 |
| Indirect draw offsets | 21 / 66 | 1 / 163 |
| Workgroups of 64 in one cull dispatch | 1 / 2 | 1 / 3 |

Culling writes zero instances for rejected draws. It leaves every offset in the submission list. More clusters therefore increase command processing even when fewer triangles survive. Depth reduction still needs the same three levels. The current kernel writes a zero start offset. A clustered implementation would need each cluster's first index and a way to supply it, or separate geometry bindings. These sizes exclude any extra offset table, alignment and driver overhead.

[Capability checks](../../../packages/3d/src/appearance/later/passes.ts) require WebGPU and `indirect-first-instance` for this path. WebGL2 and unsupported WebGPU devices retain CPU frustum and sector culling with direct draws. A CPU loop over individual clusters would add tests and draw calls to that fallback.

Revisit meshlets in a separate proposal if dense rigid imports dominate vertex time and partial occlusion persists across real camera paths. First compare selective splitting and command compaction against instance culling on target devices. Require a repeatable frame-time gain beyond run variation after uploads and submission, with matching visible geometry through camera cuts, motion and level transitions. Keep the fallback within its existing budget.

## Reproducing the trial

Use revision `1add51ade6dcf1c5e59fee1c8d160fa8175c7f6d`. The temporary script ran on the project's JavaScript runtime at version 24.19.0. The following recipe fixes the inputs and calculations.

1. Run [`prepareStudio`](../../../scripts/environment-examples.ts) on `packages/examples-3d/modern` with name `modern`. Decode `public/built/hall/shell.glb` with [`readBuiltScene`](../../../packages/3d/src/built-scene/read.ts). Exclude the ranges with the `terrace-2` owner from the built world, leaving 18 ranges. Append the default block, bulb and basin in example order. Use sequential indices without welding. For the separate body, read the first primitive's positions and indices. Add (4.5, 0, −0.62) to positions before rounding to float32.
2. Use the cluster builder already pinned at 1.3.0 by `world-builder`. Call `buildMeshlets(indices, positions, 3, 128, 64, 0)` then `computeMeshletBounds(buffers, positions, 3)`. Keep each centre. Take the larger of its radius and the maximum distance to any referenced vertex, add 0.000001 m and round to float32. Pack centre and radius as four floats. Expand indices in cluster order. Check each sphere and box contains all its vertices and compare sorted triples of original indices with winding and duplicates intact. For even counts use the upper median.
3. Use [`projection`](../../../packages/3d/src/cameras/camera.ts) over the full viewport with near 0.1, far 400 and unsigned depth. Set lateral input and pitch to zero. Use the following eye, target and vertical field of view in degrees. For the turn, subtract radius times sine of yaw from target X and add radius times cosine of yaw to target Z.

| View | Eye | Target | Degrees |
| --- | --- | --- | ---: |
| Bay | (4.5, 1.26, 4.93) | (4.5, 1.08, 0.15) | 36 |
| Hall | (5.54, 1.26, 7.53) | (5.54, 1.08, 3.38) | 36 |
| Pool | (4.5, 2.15, −0.08) | (4.5, 1.12, −2.8) | 56 |
| Box | (5.4, 1, −2) | (8.6, 0.5, −2.65) | 42 |
| Bay turned | Bay orbit at yaw −0.45 radians, radius 4.78 | Bay target | 36 |

### Depth and visibility replay

1. Rasterize both sides of the 18 shell ranges. Clip at the near plane, sample pixel centres with inclusive barycentric edges and keep the minimum float32 projected depth, initially 1. For the half screens use columns 0 through 799 or 800 through 1,599. Follow the [depth reduction](../../../packages/3d/src/reflections/pyramid/depth.ts) for the red channel. Start with 1 minus depth. At each of three levels clamp odd edges, take the 2 × 2 minimum, multiply by 0.999, subtract 0.00000006, clamp at zero and store as binary16.
2. Replay [stable history](../../../packages/3d/src/visibility/cull/bounds.ts) with mode 2. Project all eight corners with float32 arithmetic. Apply the kernel's eye and near-plane guards, padded floor bounds and far-plane test. Use the larger end-minus-start span before clipping. For spans below 4, 8 and 64 pixels respectively, scan every intersected cell at half, quarter or eighth resolution. Reject only if the minimum red value exceeds 1 minus the nearest projected depth plus 0.00001. Sum active index or vertex counts divided by three. For clustered draws write the cumulative index offset within each mesh.
3. Check mode 0 passes all rows and mode 1 uses only the frustum. Controls covered boxes behind the eye, crossing the eye or near plane, outside the screen, beyond the far plane and behind a solid depth image. All controls passed. Repeated builds produced identical digests of indices, spheres and bounds. The profiled and timed runs agreed on every count. Shader rounding and real depth coverage can differ from this simulation.
