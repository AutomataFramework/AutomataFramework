# M4A.0f2 and M4A.0g stock materials by frame

The [driver](../../../../../scripts/characterization/games.ts) played the same games and tiers
at `b9d6cf5a` and after the merge, using Chromium 159.0.8154.6 on Apple silicon.
Both runs used seed 20261222, tick 12 and a 640 by 360 viewport.
The [stock inventory](../M4A.0f1/README.md) lists the materials before clipping and occlusion.

| Frame | Lighting | Stock materials |
| --- | --- | --- |
| props | retro | brass, brick, cobble, glow, iron, plaster, slate, stone, wood |
| modern | physical | cobble, glow, slate, stone, wood |
| webgpu/modern/low | physical | cobble, glow, slate, stone, wood |
| webgpu/modern/medium | physical | cobble, glow, slate, stone, wood |
| webgpu/modern/high | physical | cobble, glow, slate, stone, wood |
| webgpu/modern/ultra | physical | cobble, glow, slate, stone, wood |
| webgl2/modern/low | physical | cobble, glow, slate, stone, wood |
| webgl2/modern/medium | physical | cobble, glow, slate, stone, wood |
| webgl2/modern/high | physical | cobble, glow, slate, stone, wood |
| webgl2/modern/ultra | physical | cobble, glow, slate, stone, wood |

## Provisional captures

M4A.0f2 replaces the Modern tile generator with shared stock textures, weathered defaults and grime.
The Props model now reads the stock wood colour map. These ten pictures changed colour.
All 49 captures kept the same dimensions, renderer and pass graph nodes. All 47 3D captures kept
identical owner and depth buffers on this host. The historical picture records remain unchanged.

The [record](../../../../../tests/characterization/frames-m4a-0.snap) links Props to M4A.0f1
and WebGPU Modern High and Ultra to M4A.0m in `history`. The other seven link directly to
[A-24d](../../../../../tests/characterization/frames-a-24d.snap). The table distinguishes
those links from the measured starting pictures on this Mac. Changed pixels have at least
one different RGB byte. Mean error averages absolute 8-bit channel differences over the full image.
Independent visual review and owner approval are pending.

| Frame | Replaces | Pinned main on Mac | Provisional | Changed pixels | Mean RGB error |
| --- | --- | --- | --- | ---: | ---: |
| `props` | `680014a5c0bfb017e71e7c9c3c79d3fa623dc28b77e1e01934dbada5fa2ffef6` | `4e55557b273458e10735dab91bce5a817b10ef07d8940872a410a7eff79cd478` | `95da1fbe06a97ebf86e0cc8df461e88a411385038571b6a747c5b61351103ac9` | 5.44% | 0.144 |
| `modern` | `ce4ef27907089cbbb6a2a79002e5583ee566a93acf7907bba56709ab91141778` | `6e3ae88f47a8279bf3a8f4f07fb65bfb8c530eff864e660ca37f6631ad832e69` | `4abafee087485e8466b5443f0a754f9225b60a89da70eeab4e25e6a572bcb674` | 89.52% | 8.096 |
| `webgpu/modern/low` | `6489432b29beba343139ab862b68bd340db269222558293da6b147007eef5b4a` | `93b234ade0d578180b8eb07e3a059d23a78cef68cd80889632717d569a255103` | `edc075c5782fba83a42135b59b67ca1697d30163095d0d9dd74c2293101e2584` | 89.97% | 8.111 |
| `webgpu/modern/medium` | `ce4ef27907089cbbb6a2a79002e5583ee566a93acf7907bba56709ab91141778` | `6e3ae88f47a8279bf3a8f4f07fb65bfb8c530eff864e660ca37f6631ad832e69` | `4abafee087485e8466b5443f0a754f9225b60a89da70eeab4e25e6a572bcb674` | 89.52% | 8.096 |
| `webgpu/modern/high` | `bf13c4bf82ee4ede5c63a0da1dced18461339aa8debc6139dba8625218b76285` | `025c444716f9546ce23226754f88dcb6054ade39267b028968f9f8fab446f42a` | `aecdf2029334267e4f106a5098326be84926ef794882128e2a32bf70e582796b` | 89.50% | 8.026 |
| `webgpu/modern/ultra` | `22fea9fe35de4edfcb28597181efc2f571acf9121180e60a12dc27cf1123e953` | `a24b9eeda5d4ec3af0ae940f54e4d7eb9000626605f67952517f0484ce533444` | `6e0ba87187fae052e0722b711d773251bb86b187e3709ff279e5daedb1df4338` | 89.38% | 8.006 |
| `webgl2/modern/low` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `02c799218aa12b09b71bc5500c85b20d513c45570b050ac73cca77445e5fbab0` | `91bfa3c5bd2cac5da1ad20776a815989f3c7eadc628201fa7f3cfcca1cf7e278` | 89.97% | 8.111 |
| `webgl2/modern/medium` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `02c799218aa12b09b71bc5500c85b20d513c45570b050ac73cca77445e5fbab0` | `91bfa3c5bd2cac5da1ad20776a815989f3c7eadc628201fa7f3cfcca1cf7e278` | 89.97% | 8.111 |
| `webgl2/modern/high` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `02c799218aa12b09b71bc5500c85b20d513c45570b050ac73cca77445e5fbab0` | `91bfa3c5bd2cac5da1ad20776a815989f3c7eadc628201fa7f3cfcca1cf7e278` | 89.97% | 8.111 |
| `webgl2/modern/ultra` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `02c799218aa12b09b71bc5500c85b20d513c45570b050ac73cca77445e5fbab0` | `91bfa3c5bd2cac5da1ad20776a815989f3c7eadc628201fa7f3cfcca1cf7e278` | 89.97% | 8.111 |

## M4A.0g passes and shaders

The dry Vintage WebGL2 Low, Medium, High and Ultra captures keep their M4A.0f1 pictures.
Only the scene program changed, from `edbe612a2416a22767333ba707cb1c948845882bbc2ae13124053eb574c034e2`
to `b4f072d304f4ddd842594d0f82ba0223d9f131ec704d996ea6eb870e3aecf2c7`. Draw counts and order
matched. The [weather journeys](../../../../../packages/3d/tests/features/shaders/weather.spec.ts)
exercise wet surfaces and both faces of the glass box, including Modern Medium and High.

Two independent Chromium captures produced identical [shader records](../../../../../tests/characterization/shaders-m4a-0.snap)
with SHA-256 `b931737bff2aa59f6971e8e12ab008e9d5e44b6db0c28005053008c6baf0c8e1`.
Of 1,778 programs, each backend changed 56 Modern and two Vintage scene variants.
No keys were added or removed. All depth variants and 588 splat programs matched.

## Reproduction

Run `bun scripts/characterize.ts` with the official Node 24 distribution on PATH.
The sample keeper embeds a compressed PNG. The official Node encoder reproduces its
recorded bytes. All 247 tracked bake digests and 103 stamp records matched in both builds.
The four additional Beacon Bay sounds matched their copies in the levels preview.

The earlier Windows captures and the pinned main build on Apple silicon already differ.
For 37 records outside the ten changed pictures, `darwinArm64` pairs SHA-256 digests of
the full reference and local frame objects serialized with `JSON.stringify`. Each pair
checks both sides, including all targets, node traces and passes. The four Vintage pass
lists include the program change above. The other two captures, Seams and the 2D starter,
matched the original records directly. No platform pair applies to a new picture.

## Open lighting regressions

The dry frame captures do not cover every camera position or lighting setup.
The [lighting checks](../../../../../packages/examples-3d/looks/tests/lighting.spec.ts)
and [terrace comparisons](../../../../../packages/examples-3d/modern/tests/modern.spec.ts)
still fail in Chromium and WebKit. All eight affected WebKit cases passed against
`b9d6cf5a` on this Mac with the same browser selection and limits.

| WebKit 27.2 measurement | Pinned main | After shared materials | Required |
| --- | ---: | ---: | ---: |
| Orbit Modern Low figure relative to floor, WebGL2 | 1.57× | 1.13× | > 1.5× |
| Modern floor join, WebGL2 | 10.49 | 3.29 | > 4 |
| First terrace station, WebGL2 Low, absolute difference relative to wall | 7.06% | 10.75% | < 10% |

At Orbit Low, figure luminance moved from 0.1212 to 0.1216 while floor luminance
rose from 0.0772 to 0.1079. The WebGPU Low corner peak also exceeded 1.5.
These results need review before accepting the new pictures.
