# M4A.0f2 and M4A.0g stock materials by frame

The [driver](../../../../../scripts/characterization/games.ts) played the same games and tiers
at `0cb711f8` and on the corrected branch, using Chromium 159.0.8154.6 on Apple silicon.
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
| `props` | `680014a5c0bfb017e71e7c9c3c79d3fa623dc28b77e1e01934dbada5fa2ffef6` | `1471ad9b52d3bbf8c3e847bed17650e360c38015dc2d7370057440ada7605f6b` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | 5.44% | 0.144 |
| `modern` | `ce4ef27907089cbbb6a2a79002e5583ee566a93acf7907bba56709ab91141778` | `bc1f3212353ab90d319a4bdf8e99558e51dc099d33ca8aeaed8e5d3c2c268596` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | 90.29% | 4.386 |
| `webgpu/modern/low` | `6489432b29beba343139ab862b68bd340db269222558293da6b147007eef5b4a` | `c2fbfc360f7f131919019a254f16fe443a69ce75ae6e4d7c287141a82c53939b` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | 90.58% | 4.385 |
| `webgpu/modern/medium` | `ce4ef27907089cbbb6a2a79002e5583ee566a93acf7907bba56709ab91141778` | `bc1f3212353ab90d319a4bdf8e99558e51dc099d33ca8aeaed8e5d3c2c268596` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | 90.29% | 4.386 |
| `webgpu/modern/high` | `bf13c4bf82ee4ede5c63a0da1dced18461339aa8debc6139dba8625218b76285` | `90ce0f1fcdc34a7b639c8faf7774d80717bc16f93eed2d9f2c0bf119c74bc232` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | 90.27% | 4.323 |
| `webgpu/modern/ultra` | `22fea9fe35de4edfcb28597181efc2f571acf9121180e60a12dc27cf1123e953` | `6f6fbcccfb008777bf53cf1c15641b2f27cb6abf9233b026e0f72c2e549b7719` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | 90.18% | 4.313 |
| `webgl2/modern/low` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `fd1e32a1b5f7161265ba5343b1bcfdc820e79086a5b556e25971afafeb8fe85d` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | 90.58% | 4.385 |
| `webgl2/modern/medium` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `fd1e32a1b5f7161265ba5343b1bcfdc820e79086a5b556e25971afafeb8fe85d` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | 90.58% | 4.385 |
| `webgl2/modern/high` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `fd1e32a1b5f7161265ba5343b1bcfdc820e79086a5b556e25971afafeb8fe85d` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | 90.58% | 4.385 |
| `webgl2/modern/ultra` | `d91d6ea08d3ff2bab3006a8e812142c85aa8b640ffc3d0d50e201803826bf6e2` | `fd1e32a1b5f7161265ba5343b1bcfdc820e79086a5b556e25971afafeb8fe85d` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | 90.58% | 4.385 |

## M4A.0g passes and shaders

The dry Vintage WebGL2 Low, Medium, High and Ultra captures keep their M4A.0f1 pictures.
Only the scene program changed, from `edbe612a2416a22767333ba707cb1c948845882bbc2ae13124053eb574c034e2`
to `b5897c818d136180567d15d2b92e6798ef497a52cde0a285cd681c217f7bc24b`. Draw counts and order
matched. The [weather journeys](../../../../../packages/3d/tests/features/shaders/weather.spec.ts)
exercise wet surfaces and both faces of the glass box, including Modern Medium and High.

Two independent Chromium captures produced identical [shader records](../../../../../tests/characterization/shaders-m4a-0.snap)
with SHA-256 `d2c3c2fc610b3359450dbc1fa5718a6976809048aa867ce59c7a6f9f3046eac9`.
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

## Lighting measurements

The [lighting journey](../../../../../packages/examples-3d/looks/tests/lighting.spec.ts) and
[terrace journey](../../../../../packages/examples-3d/modern/tests/modern.spec.ts) ran on Apple
WebKit 27.2 with the same limits at main `0cb711f8`, the original draft `b5ef5faf` and the fix.

Orbit binds the stock maps even on Low. Owner 1 is pristine wood. Filtering its mask and
colour separately let the bright body bleed into the joints. Modern now resolves the tint
per texel using the material's linear albedo and the joint's sRGB colour. It stores the
result in sRGB for the mip chain and decodes the filtered pigment before lighting.
Vintage still reads the original picture. The figure barely moved in the failing build.

Box uses weathered cobble on floor 3 and slate on walls 8 and 9. The content override
still supplies the slate albedo. A lightmapped floor's V axis runs opposite the tangent
cross product. Restoring that sign alone left Orbit at 1.13×. The crease calculation now
accounts for the pixel footprint at the join. Modern decodes the wear stain before
subtracting it and clamps negative reflectance. Vintage retains its original grime
calculation and exposed paving absorbs rain before puddles have filled.

Terrace box 2002 and baked wall 9 retain their authored map coordinates and the default
weathered condition. Their local UV origins differed. Projecting grime in world metres
gives both surfaces the same weathering field, independent of the lighting path.

| Measurement | Main | Draft | Fixed |
| --- | ---: | ---: | ---: |
| Orbit WebGL2 Low figure 60001 | 0.12176642049608384 | 0.12161458000381165 | 0.12176608672240367 |
| Orbit WebGL2 Low floor 1 | 0.07716526952675079 | 0.10792223552858625 | 0.07646066153771969 |
| Orbit WebGL2 Low figure / floor | 1.5779951426706444 | 1.1268723206868578 | 1.5925324771396838 |
| Box WebGL2 8 to 3 along Y | 10.491092474409028 | 3.2917829133408794 | 15.47603547230549 |
| Box WebGL2 8 to 9 along X | 6.251992954775142 | -0.4337847946099175 | 7.743501683355945 |
| Box WebGL2 9 to 3 along Y | 8.3531853888437 | 1.6181230592886697 | 14.526033439338399 |
| Box WebGPU Low corner peak | 0.8072875779664415 | 2.2583464397992543 | 1.2578688697264298 |
| Box WebGPU Low corner rows | 198 | 198 | 198 |
| Box WebGL2 owner 8 mean ± SD | 0.08935772436260597 ± 0.02078873080327087 | 0.09454740694891159 ± 0.023492376685175252 | 0.08795860010466763 ± 0.02852011629545788 |
| Box WebGL2 owner 9 mean ± SD | 0.24775180791408966 ± 0.07971891788821595 | 0.24530471188058195 ± 0.07705350588335469 | 0.23585568660390324 ± 0.08943690215790713 |
| Box WebGL2 owner 3 mean ± SD | 0.33686999170347987 ± 0.12702931855599595 | 0.37670267207184877 ± 0.11594219350595324 | 0.3064163424699153 ± 0.16923972955048439 |
| Box WebGPU Low owner 8 mean ± SD | 0.08935753906452396 ± 0.02078905203236441 | 0.09454610159636524 ± 0.02349055216935421 | 0.08795851507777921 ± 0.02852080286582965 |
| Box WebGPU Low owner 9 mean ± SD | 0.247751431810896 ± 0.0797195394267833 | 0.24530275966000503 ± 0.07705324772833455 | 0.23585589644456054 ± 0.08943793191214791 |
| Box WebGPU Low owner 3 mean ± SD | 0.33687002419636003 ± 0.12702910823802668 | 0.37670306295429123 ± 0.11594138534025887 | 0.3064154847592547 ± 0.16923989730485609 |

Each Terrace cell gives the probe-lit box and baked wall luminance in that order.
The test divides their absolute difference by wall luminance at each station.

| Renderer and station | Main | Draft | Fixed |
| --- | ---: | ---: | ---: |
| WebGL2 Low 1 | 132.62261005290813 / 142.6950265872986 | 125.11798597883444 / 140.18070462963223 | 134.58853611110945 / 138.26694484126935 |
| WebGL2 Low 2 | 131.97362833448335 / 142.2724879999971 | 123.04654968901069 / 137.85931823729072 | 134.89203745680535 / 138.9772616949147 |
| WebGL2 Low 3 | 131.29147661691385 / 134.39230476190346 | 124.41993674484617 / 130.85146638237643 | 133.6686659559331 / 131.6657810945268 |
| WebGL2 Low 4 | 131.35058811040176 / 130.5167851380035 | 124.59867176220703 / 130.0365409766478 | 133.67540495399723 / 127.05338542108908 |
| WebGPU Low 1 | 132.6216640211621 / 142.69379933862137 | 125.11628571428417 / 140.17995039682802 | 134.58863161375493 / 138.26491216931169 |
| WebGPU Low 2 | 131.97362833448335 / 142.27253694914967 | 123.04640276433895 / 137.85931823729072 | 134.89203745680535 / 138.97886047457567 |
| WebGPU Low 3 | 131.29147661691385 / 134.39316744847062 | 124.41780085287743 / 130.84983880597275 | 133.66932906893948 / 131.66470945273574 |
| WebGPU Low 4 | 131.35058811040176 / 130.51673404104667 | 124.59867176220703 / 130.03502250531022 | 133.67540495399723 / 127.05338542108908 |
| WebGPU Medium 1 | 132.0203587301567 / 142.22590330687598 | 124.52859285714146 / 139.71779748677503 | 133.9938679894166 / 137.84350873015836 |
| WebGPU Medium 2 | 131.4482631651673 / 141.78552989830266 | 122.57231941948774 / 137.39138277966362 | 134.34745431927948 / 138.54096786440655 |
| WebGPU Medium 3 | 130.83571798151922 / 134.001982658137 | 124.11308869935954 / 130.42242672352768 | 133.22546041222307 / 131.38544264392277 |
| WebGPU Medium 4 | 130.88819603679937 / 130.62622519462073 | 124.16417791931956 / 129.5082948336895 | 133.34988039631855 / 127.8834022646845 |
| WebGPU High 1 | 130.30167076719385 / 137.52023902116449 | 122.7783690476182 / 134.99070396825556 | 132.2517325396811 / 133.1737933862451 |
| WebGPU High 2 | 129.6184807187267 / 138.5216568135597 | 120.69977346233522 / 134.12026915254415 | 132.4975199723554 / 135.28999281356056 |
| WebGPU High 3 | 128.96452238805836 / 131.73464875621875 | 122.20318877043266 / 128.18582771855228 | 131.32480554370895 / 129.13570945273693 |
| WebGPU High 4 | 129.0012961075711 / 128.49101740976604 | 122.23767912243369 / 127.36006949752523 | 131.43555527246897 / 125.75402335456505 |
| Largest relative difference | 7.290776950616806% | 10.87134560009887% | 5.211997705500725% |

| Final browser | Orbit Low ratio | Floor join | Corner peak | Worst Terrace | Highest Dusk iron / paving |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apple WebKit 27.2 | 1.5925324771396838× | 15.47603547230549 | 1.2578688697264298 | 5.211997705500725% | 0.8935705878594735× |
| Chromium 159 | 1.5898329082694702× | 15.550536656670621 | 0.7836927211091904 | 5.220278917624201% | 0.8943601025942056× |
