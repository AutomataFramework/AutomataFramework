# M4A.0 provisional frame index

The [frame record](../../../../tests/characterization/frames-m4a-0.snap) contains 117 provisional pictures.
The current set has 69 entries in `frames` and four in `goldens`. The 37 entries in `history` and seven in
`previous` preserve earlier versions. Use the section and key together to find the full hash and the picture
it replaces. The 37 `darwinArm64` comparisons are machine measurements without a provisional status.

All rows below await independent visual review and owner approval. Hash prefixes identify the recorded
picture, including the presented image for entries with multiple targets.

## M4A.0q2 capture pending

The [generator](../../../../packages/3d/tests/fixtures/mixes/mixes.ts) uses seed 20261227.
Its 45 stills cover all 393 value pairs across nine settings. The first 44 cover every sky at every tier.
The last pairs retro lighting with the dithered palette filter.

Run the [recording spec](../../../../packages/3d/tests/fixtures/mixes/record.spec.ts) in the browser pass.
Each test writes a `q2/` directory under its own test output. Keep each PNG with its JSON record.
The hash covers the presented RGBA bytes before encoding. The record includes the request, renderer,
look, `lowered`, trace and `grown` (1 for settled rain and 0 for dry ground).

- **Stills pending** · `still-01` through `still-45`, each at 1280 × 720.
- **Motion pending** · Plain, Vintage and Modern at Low, Medium, High and Ultra. Read each sheet left to right.
  The first row walks six stations. The next two turn the camera through 360° in 30° steps.
  The last two compare moving and settled views at the same six poses across the shadow boundary.
  Plain follows the Modern path as a control.
- **Review pending** · Check Apple WebKit 27.2, add the reviewed evidence under `q2/`, record provisional
  hashes and link the independent verdicts before submitting the batch to the owner.

## Related evidence

[M4A.0p](p/README.md) records bake digests and mesh comparisons separately. It has no provisional frame key.
[M4A.0g](M4A.0f2-0g/README.md) shares its stock material audit with M4A.0f2.

## M4A.0c (32)

[Evidence](c/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `frames` | `webgl2/sky/1280x720` | `4edfdfcd0e2e` | provisional | Pending |
| `frames` | `webgl2/sky/1537x865` | `749a8e222c57` | provisional | Pending |
| `frames` | `webgl2/sky/1920x1080` | `3be09e09d083` | provisional | Pending |
| `frames` | `webgl2/sky/640x360` | `74e943cb551f` | provisional | Pending |
| `frames` | `webgpu/sky/1280x720` | `4edfdfcd0e2e` | provisional | Pending |
| `frames` | `webgpu/sky/1537x865` | `749a8e222c57` | provisional | Pending |
| `frames` | `webgpu/sky/1920x1080` | `3be09e09d083` | provisional | Pending |
| `frames` | `webgpu/sky/640x360` | `74e943cb551f` | provisional | Pending |
| `history` | `webgl2/courtyard/1280x720` | `4ae15edbc569` | provisional | Pending |
| `history` | `webgl2/dusk/1080x810` | `0c4baddfc793` | provisional | Pending |
| `history` | `webgl2/dusk/1280x720` | `8044636280fd` | provisional | Pending |
| `history` | `webgl2/dusk/1537x865` | `5c5735315ebf` | provisional | Pending |
| `history` | `webgl2/dusk/1920x1080` | `9c7996ab1280` | provisional | Pending |
| `history` | `webgl2/dusk/360x640` | `877bd89047c8` | provisional | Pending |
| `history` | `webgl2/dusk/390x844` | `dcb8678e73d8` | provisional | Pending |
| `history` | `webgl2/dusk/640x360` | `a13f16f69233` | provisional | Pending |
| `history` | `webgl2/dusk/720x1280` | `1e03fefd8675` | provisional | Pending |
| `history` | `webgl2/dusk/810x1080` | `c6051b1f51bf` | provisional | Pending |
| `history` | `webgl2/dusk/844x390` | `2cccf78f67c5` | provisional | Pending |
| `history` | `webgl2/reduced-motion/640x360` | `f2b2157106ab` | provisional | Pending |
| `history` | `webgpu/courtyard/1280x720` | `c182c583d6f6` | provisional | Pending |
| `history` | `webgpu/dusk/1080x810` | `2d4e54e8a1fe` | provisional | Pending |
| `history` | `webgpu/dusk/1280x720` | `5d2b6c1178f7` | provisional | Pending |
| `history` | `webgpu/dusk/1537x865` | `d1cec33320d5` | provisional | Pending |
| `history` | `webgpu/dusk/1920x1080` | `de258443307d` | provisional | Pending |
| `history` | `webgpu/dusk/360x640` | `59d9a48f20e3` | provisional | Pending |
| `history` | `webgpu/dusk/390x844` | `1bb550360e14` | provisional | Pending |
| `history` | `webgpu/dusk/640x360` | `64f42b304d3b` | provisional | Pending |
| `history` | `webgpu/dusk/720x1280` | `339d5b9eecf2` | provisional | Pending |
| `history` | `webgpu/dusk/810x1080` | `fd7df6276e32` | provisional | Pending |
| `history` | `webgpu/dusk/844x390` | `b78c4e507d37` | provisional | Pending |
| `history` | `webgpu/reduced-motion/640x360` | `bcbb0f08b134` | provisional | Pending |

## M4A.0d (2)

[Evidence](d/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `history` | `webgl2/vintage/low` | `27edf3d164e3` | provisional | Pending |
| `history` | `webgpu/vintage/low` | `bb289dc1ea75` | provisional | Pending |

## M4A.0f1 (43)

[Evidence](M4A.0f1/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `frames` | `camera` | `3a1a143a9fba` | provisional | Pending |
| `frames` | `capsule` | `26553c56db13` | provisional | Pending |
| `frames` | `looks` | `1d04c6954519` | provisional | Pending |
| `frames` | `orbit` | `e089979fdcbb` | provisional | Pending |
| `frames` | `physics` | `9735c258c806` | provisional | Pending |
| `frames` | `pose` | `eb6fe8216dcf` | provisional | Pending |
| `frames` | `sectors` | `124c257688ec` | provisional | Pending |
| `frames` | `starter-3d` | `b4aab2a9e027` | provisional | Pending |
| `frames` | `troupe` | `641a95bc339b` | provisional | Pending |
| `frames` | `webgl2/courtyard/1280x720` | `314f10dcc178` | provisional | Pending |
| `frames` | `webgl2/dusk/1080x810` | `0bb752a2f050` | provisional | Pending |
| `frames` | `webgl2/dusk/1280x720` | `815dce2eb59e` | provisional | Pending |
| `frames` | `webgl2/dusk/1537x865` | `242406177f94` | provisional | Pending |
| `frames` | `webgl2/dusk/1920x1080` | `76cdffca1634` | provisional | Pending |
| `frames` | `webgl2/dusk/360x640` | `f097d1f7e080` | provisional | Pending |
| `frames` | `webgl2/dusk/390x844` | `e7523c197f7a` | provisional | Pending |
| `frames` | `webgl2/dusk/640x360` | `01f2f4eb77c4` | provisional | Pending |
| `frames` | `webgl2/dusk/720x1280` | `a53e221b65bd` | provisional | Pending |
| `frames` | `webgl2/dusk/810x1080` | `6e9d03819dfd` | provisional | Pending |
| `frames` | `webgl2/dusk/844x390` | `6b0e2b929472` | provisional | Pending |
| `frames` | `webgl2/reduced-motion/640x360` | `ca326acad38b` | provisional | Pending |
| `frames` | `webgl2/vintage/high` | `2bc2e50eb7ed` | provisional | Pending |
| `frames` | `webgl2/vintage/low` | `c2011ae65fb0` | provisional | Pending |
| `frames` | `webgl2/vintage/medium` | `bbc072d6df42` | provisional | Pending |
| `frames` | `webgl2/vintage/ultra` | `c2052d44e5ce` | provisional | Pending |
| `frames` | `webgpu/courtyard/1280x720` | `f59676e60d29` | provisional | Pending |
| `frames` | `webgpu/dusk/1080x810` | `324f70339add` | provisional | Pending |
| `frames` | `webgpu/dusk/1280x720` | `89018e37ba5c` | provisional | Pending |
| `frames` | `webgpu/dusk/1537x865` | `780e937b4449` | provisional | Pending |
| `frames` | `webgpu/dusk/1920x1080` | `d1bbd0e91a6f` | provisional | Pending |
| `frames` | `webgpu/dusk/360x640` | `b12f024f19d0` | provisional | Pending |
| `frames` | `webgpu/dusk/390x844` | `f6c7cf4a9440` | provisional | Pending |
| `frames` | `webgpu/dusk/640x360` | `1dcd0d5edb49` | provisional | Pending |
| `frames` | `webgpu/dusk/720x1280` | `c96f094c3f99` | provisional | Pending |
| `frames` | `webgpu/dusk/810x1080` | `eb282757a7c0` | provisional | Pending |
| `frames` | `webgpu/dusk/844x390` | `1137b7deaa11` | provisional | Pending |
| `frames` | `webgpu/reduced-motion/640x360` | `227d0a6b535c` | provisional | Pending |
| `frames` | `webgpu/vintage/high` | `ced496361693` | provisional | Pending |
| `frames` | `webgpu/vintage/low` | `70aab74c5ff9` | provisional | Pending |
| `frames` | `webgpu/vintage/medium` | `1d04c6954519` | provisional | Pending |
| `frames` | `webgpu/vintage/ultra` | `2d01a10d894e` | provisional | Pending |
| `frames` | `world` | `c1b63fcb3a5b` | provisional | Pending |
| `history` | `props` | `680014a5c0bf` | provisional | Pending |

## M4A.0f2 (10)

[Evidence](M4A.0f2-0g/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `frames` | `modern` | `c86eaded94cc` | provisional | Pending |
| `frames` | `props` | `b4dc3efe18b2` | provisional | Pending |
| `frames` | `webgl2/modern/high` | `3ab7add0790a` | provisional | Pending |
| `frames` | `webgl2/modern/low` | `3ab7add0790a` | provisional | Pending |
| `frames` | `webgl2/modern/medium` | `3ab7add0790a` | provisional | Pending |
| `frames` | `webgl2/modern/ultra` | `3ab7add0790a` | provisional | Pending |
| `frames` | `webgpu/modern/high` | `6f59f42dfefe` | provisional | Pending |
| `frames` | `webgpu/modern/low` | `90e3e213a246` | provisional | Pending |
| `frames` | `webgpu/modern/medium` | `c86eaded94cc` | provisional | Pending |
| `frames` | `webgpu/modern/ultra` | `e6e53c062c51` | provisional | Pending |

## M4A.0h (7)

[Evidence](M4A.0h/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `previous` | `camera` | `3e729977c232` | provisional | Pending |
| `previous` | `crate.txt` | `3b4b962cac32` | provisional | Pending |
| `previous` | `orbit` | `709c6fbc9c31` | provisional | Pending |
| `previous` | `plain/crate` | `3fc10ee310fb` | provisional | Pending |
| `previous` | `plain/statue` | `f95d9cf90d26` | provisional | Pending |
| `previous` | `sample-3d` | `da45948a4c34` | provisional | Pending |
| `previous` | `statue.txt` | `0906ec4cbb12` | provisional | Pending |

## M4A.0i (7)

[Evidence](M4A.0i/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `frames` | `sample-3d` | `9e1abdf370e7` | provisional | Pending |
| `goldens` | `plain/crate` | `fa583799278f` | provisional | Pending |
| `goldens` | `plain/statue` | `083c1347beef` | provisional | Pending |
| `history` | `camera` | `466c7aa95520` | provisional | Pending |
| `history` | `crate.txt` | `d892bb01f87e` | provisional | Pending |
| `history` | `orbit` | `a5393e68871c` | provisional | Pending |
| `history` | `statue.txt` | `d4a451f3e64a` | provisional | Pending |

## M4A.0m (6)

[Evidence](M4A.0f2-0g/README.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `history` | `webgl2/vintage/high` | `c14250eee5f5` | provisional | Pending |
| `history` | `webgl2/vintage/ultra` | `535b43fb5594` | provisional | Pending |
| `history` | `webgpu/modern/high` | `bf13c4bf82ee` | provisional | Pending |
| `history` | `webgpu/modern/ultra` | `22fea9fe35de` | provisional | Pending |
| `history` | `webgpu/vintage/high` | `6aedfa144d66` | provisional | Pending |
| `history` | `webgpu/vintage/ultra` | `e82ad43e489d` | provisional | Pending |

## M4A.0n (10)

[Evidence](../m4a-0n.md)

| Section | Key | SHA-256 prefix | Status | Visual verdict |
| --- | --- | --- | --- | --- |
| `frames` | `webgl2/automata/high` | `e03229c4fa8d` | provisional | Pending |
| `frames` | `webgl2/automata/low` | `e03229c4fa8d` | provisional | Pending |
| `frames` | `webgl2/automata/medium` | `e03229c4fa8d` | provisional | Pending |
| `frames` | `webgl2/automata/ultra` | `e03229c4fa8d` | provisional | Pending |
| `frames` | `webgpu/automata/high` | `22b027a206a4` | provisional | Pending |
| `frames` | `webgpu/automata/low` | `22b027a206a4` | provisional | Pending |
| `frames` | `webgpu/automata/medium` | `22b027a206a4` | provisional | Pending |
| `frames` | `webgpu/automata/ultra` | `22b027a206a4` | provisional | Pending |
| `goldens` | `crate.txt` | `00417c6df285` | provisional | Pending |
| `goldens` | `statue.txt` | `cdcdf03bbf45` | provisional | Pending |
