# M4A.0 provisional frame index

The [frame record](../../../../tests/characterization/frames-m4a-0.snap) contains 174 provisional pictures.
The current set has 69 entries in `frames`, 57 in `mixes` and four in `goldens`. The 37 entries in `history` and seven in
`previous` preserve earlier versions. Use the section and key together to find the full hash and the picture
it replaces. The 37 `darwinArm64` comparisons are machine measurements without a provisional status.

The full batch awaits owner approval at the milestone review stop. Hash prefixes identify the recorded
picture, including the presented image for entries with multiple targets.

## M4A.0q2 (57)

The [generator](../../../../packages/3d/tests/fixtures/mixes/mixes.ts) uses seed 20261227.
Its 45 stills cover all 393 value pairs across nine settings. The first 44 cover every sky at every tier.
The last pairs retro lighting with the dithered palette filter.

The [capture notes](q2/README.md) explain the [recording spec](../../../../packages/3d/tests/fixtures/mixes/record.spec.ts) and the [WebKit results](q2/webkit.json).
Both browsers passed all 57 cases. The full Chromium repeat matched 57 of 57 RGBA hashes on the same Mac.
Independent visual review is complete. The owner approved retaining all 45 mixes as pre-Look-Parity evidence.

Each browser produced 29 distinct stills because the 22 `plain` stills collapse to six images.
Of 12 motion strips, nine are distinct and nine have identical moving and settled rows.
Physical lighting overexposes `vintage-*` in `still-28`, `still-30`, `still-34`, `still-37` and `still-44`,
turning `vintage-night` into bright daylight. In `still-24`, retro lighting with Modern `rain` and `crt`
crushes 23.3% of the sampled interior pixels to pure black.
[Both defects](q2/README.md#known-baseline-defects-and-capture-notes) are queued for Look Parity after the milestone stop.

Each row links the Chromium evidence. The hash is the first 12 digits of the provisional SHA-256.
Draw counts give trace rows with positive draws and total draws for the final frame.
`[]` means no passes were lowered. WebKit status covers the capture checks.

### Stills at 1280 × 720

| Capture | Lighting | Atmosphere | Tier | Provisional hash | Lowered | Draw rows | Draws | WebKit 27.2 |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- |
| [still-01](q2/still-01.json) | retro | day-outdoors | low | `64c3c9a7b849` | `[]` | 4 | 30 | Passed |
| [still-02](q2/still-02.json) | plain | day-outdoors | medium | `c9001e3ccf16` | `[]` | 3 | 16 | Passed |
| [still-03](q2/still-03.json) | physical | day-outdoors | high | `8fab8f200891` | `[]` | 21 | 74 | Passed |
| [still-04](q2/still-04.json) | plain | day-outdoors | ultra | `b4e222f3440f` | `[]` | 3 | 16 | Passed |
| [still-05](q2/still-05.json) | plain | day | low | `c9153f698eb0` | `[]` | 3 | 16 | Passed |
| [still-06](q2/still-06.json) | retro | day | medium | `be6917a05c85` | `[]` | 4 | 30 | Passed |
| [still-07](q2/still-07.json) | plain | day | high | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-08](q2/still-08.json) | physical | day | ultra | `66de10bbf41f` | `[]` | 25 | 91 | Passed |
| [still-09](q2/still-09.json) | physical | dusk | low | `892670259bd3` | `[]` | 3 | 29 | Passed |
| [still-10](q2/still-10.json) | plain | dusk | medium | `c9153f698eb0` | `[]` | 3 | 16 | Passed |
| [still-11](q2/still-11.json) | plain | dusk | high | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-12](q2/still-12.json) | retro | dusk | ultra | `4d02a35f4b29` | `["contact-shadows"]` | 6 | 32 | Passed |
| [still-13](q2/still-13.json) | plain | fog | low | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-14](q2/still-14.json) | plain | fog | medium | `c9001e3ccf16` | `[]` | 3 | 16 | Passed |
| [still-15](q2/still-15.json) | physical | fog | high | `65251f7879d8` | `[]` | 21 | 74 | Passed |
| [still-16](q2/still-16.json) | retro | fog | ultra | `c27da9177c07` | `["contact-shadows"]` | 5 | 31 | Passed |
| [still-17](q2/still-17.json) | plain | night | low | `c9153f698eb0` | `[]` | 3 | 16 | Passed |
| [still-18](q2/still-18.json) | plain | night | medium | `830effbb459b` | `[]` | 3 | 16 | Passed |
| [still-19](q2/still-19.json) | retro | night | high | `282c3d62273a` | `["contact-shadows"]` | 5 | 31 | Passed |
| [still-20](q2/still-20.json) | physical | night | ultra | `8303a282124b` | `[]` | 25 | 91 | Passed |
| [still-21](q2/still-21.json) | physical | rain | low | `6e918aad2952` | `[]` | 3 | 29 | Passed |
| [still-22](q2/still-22.json) | plain | rain | medium | `b4e222f3440f` | `[]` | 3 | 16 | Passed |
| [still-23](q2/still-23.json) | plain | rain | high | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-24](q2/still-24.json) | retro | rain | ultra | `ef3ffc9a7e5f` | `["contact-shadows"]` | 6 | 33 | Passed |
| [still-25](q2/still-25.json) | retro | vintage-day | low | `ec6e54c79bf8` | `[]` | 4 | 30 | Passed |
| [still-26](q2/still-26.json) | plain | vintage-day | medium | `47c54399709b` | `[]` | 2 | 15 | Passed |
| [still-27](q2/still-27.json) | plain | vintage-day | high | `c9001e3ccf16` | `[]` | 3 | 16 | Passed |
| [still-28](q2/still-28.json) | physical | vintage-day | ultra | `00e6008e2aab` | `[]` | 27 | 93 | Passed |
| [still-29](q2/still-29.json) | plain | vintage-dusk | low | `47c54399709b` | `[]` | 2 | 15 | Passed |
| [still-30](q2/still-30.json) | physical | vintage-dusk | medium | `ddc03712fb72` | `[]` | 17 | 56 | Passed |
| [still-31](q2/still-31.json) | plain | vintage-dusk | high | `b4e222f3440f` | `[]` | 3 | 16 | Passed |
| [still-32](q2/still-32.json) | retro | vintage-dusk | ultra | `847b59f0d75a` | `["contact-shadows"]` | 5 | 31 | Passed |
| [still-33](q2/still-33.json) | retro | vintage-fog | low | `68fd0af497cb` | `[]` | 5 | 31 | Passed |
| [still-34](q2/still-34.json) | physical | vintage-fog | medium | `eebe3a792d4f` | `[]` | 16 | 55 | Passed |
| [still-35](q2/still-35.json) | plain | vintage-fog | high | `47c54399709b` | `[]` | 2 | 15 | Passed |
| [still-36](q2/still-36.json) | plain | vintage-fog | ultra | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-37](q2/still-37.json) | physical | vintage-night | low | `9c7f5eb7a07e` | `[]` | 4 | 30 | Passed |
| [still-38](q2/still-38.json) | plain | vintage-night | medium | `b4e222f3440f` | `[]` | 3 | 16 | Passed |
| [still-39](q2/still-39.json) | retro | vintage-night | high | `72595c29a6df` | `["contact-shadows"]` | 5 | 31 | Passed |
| [still-40](q2/still-40.json) | plain | vintage-night | ultra | `5d50653785a6` | `[]` | 2 | 15 | Passed |
| [still-41](q2/still-41.json) | plain | vintage-rain | low | `830effbb459b` | `[]` | 3 | 16 | Passed |
| [still-42](q2/still-42.json) | retro | vintage-rain | medium | `3dfdb670ec70` | `[]` | 3 | 30 | Passed |
| [still-43](q2/still-43.json) | plain | vintage-rain | high | `47c54399709b` | `[]` | 2 | 15 | Passed |
| [still-44](q2/still-44.json) | physical | vintage-rain | ultra | `b5c98f99c0a0` | `[]` | 27 | 93 | Passed |
| [still-45](q2/still-45.json) | retro | vintage-rain | ultra | `3c95f45cd768` | `["contact-shadows"]` | 6 | 33 | Passed |

### Motion strips at 1920 × 900

Each strip has 30 tiles at 320 × 180. The first row walks six stations. Rows two and three turn 360° in 30° steps.
Rows four and five compare moving and settled views at six identical poses across the shadow boundary.
Plain follows the Modern path as a control.

| Capture | Lighting | Atmosphere | Tier | Provisional hash | Lowered | Draw rows | Draws | WebKit 27.2 |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- |
| [plain-low](q2/plain-low.json) | plain | vintage-day | low | `0238bebebdd0` | `[]` | 2 | 15 | Passed |
| [plain-medium](q2/plain-medium.json) | plain | vintage-day | medium | `5def2550b55e` | `[]` | 2 | 15 | Passed |
| [plain-high](q2/plain-high.json) | plain | vintage-day | high | `5def2550b55e` | `[]` | 2 | 15 | Passed |
| [plain-ultra](q2/plain-ultra.json) | plain | vintage-day | ultra | `5def2550b55e` | `[]` | 2 | 15 | Passed |
| [vintage-low](q2/vintage-low.json) | retro | vintage-day | low | `5774e485fcd6` | `[]` | 3 | 29 | Passed |
| [vintage-medium](q2/vintage-medium.json) | retro | vintage-day | medium | `5774e485fcd6` | `[]` | 3 | 29 | Passed |
| [vintage-high](q2/vintage-high.json) | retro | vintage-day | high | `78a056a4d7e1` | `["contact-shadows"]` | 5 | 31 | Passed |
| [vintage-ultra](q2/vintage-ultra.json) | retro | vintage-day | ultra | `d23caa5d49b3` | `["contact-shadows"]` | 5 | 31 | Passed |
| [modern-low](q2/modern-low.json) | physical | day | low | `bce94f75b5db` | `[]` | 3 | 29 | Passed |
| [modern-medium](q2/modern-medium.json) | physical | day | medium | `4cab487db585` | `[]` | 15 | 54 | Passed |
| [modern-high](q2/modern-high.json) | physical | day | high | `fa7407f3d1a5` | `[]` | 20 | 73 | Passed |
| [modern-ultra](q2/modern-ultra.json) | physical | day | ultra | `17230e00d32e` | `[]` | 25 | 91 | Passed |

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
