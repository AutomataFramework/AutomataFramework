# M4A.1m hair and lash cards

The [characterization driver](../../../../../scripts/characterization/driver.ts) captured the same
scenes at `0b86555b` and with M4A.1m on Apple silicon. Both builds used Chromium 159.0.8154.6,
seed 20261222, tick 12 and a 640 × 360 viewport. The tables list the actual canvas sizes.

Ten default scenes and 32 look and quality combinations draw the new cards. The default Figure
and Sample 3D scenes use splats. They kept their pictures, as did Physics, Seams, Starter,
Starter 3D and Shell. The [provisional record](../../../../../tests/characterization/frames-m4a-1.snap)
keeps the active `late-cards` node and compares each complete frame directly. Independent visual
review and the owner's batch review are pending.

## What changed

The cap, lining, both sets of locks and authored pieces stay solid. The mesh adds ten folded
wisps and four strips fitted to the painted lids. The new vertices follow the existing hair
springs or the head. All 31 splat payloads match the base build after excluding source stamps.

Each wisp and lash texture has its own 64 × 64 image and shares a sampler that clamps
both axes. No mip can include skin or solid hair. The [texture test](../../../../../packages/characters/tests/hair.test.ts)
decodes the GLB and runs the renderer's mip generator down to 1 × 1. Every texel keeps
the same RGB, and no alpha exceeds the maximum in the source image. All 22 embedded
opaque atlases match the base PNGs byte for byte.

The owner and depth columns compare the complete buffers between builds. All 42 pairs
match, as do all 26 available shadow maps. Plain and Automata have no shadow target.
The [orbit test](../../../../../packages/3d/tests/features/figure-draw/hair-cards.spec.ts)
also checks the shadow map and pick while toggling the soft cards.

## Apple WebKit 27.2

The six gameplay views below used the same tick and viewport as Chromium. The Figure
example ran at tick 60 in a 1,280 × 720 viewport. The default splat view matched pixel
for pixel at both sizes. All six gameplay views, both close-ups and the front pair kept
their owner, depth and shadow buffers.

Each value is the change from main in luma, computed as 0.299 R + 0.587 G + 0.114 B
on the displayed RGB bytes. The shared strip was the version at `a6a86215`. Across these
nine views, 107 pixels brightened by at least 15 levels with the shared strip. None did
with the separate images. Coordinates start at the top left of each full frame.

| View | Pixel | Shared strip | Separate images |
| --- | --- | ---: | ---: |
| Camera, rear hair | 164, 127 | +40.17 | +12.18 |
| Camera, rear hair | 172, 136 | +38.39 | +12.07 |
| Modern medium, crown | 315, 102 | +33.18 | −1.00 |
| Modern medium, crown | 308, 103 | +30.74 | −1.00 |
| Modern medium, crown | 321, 108 | +27.70 | −1.00 |
| Modern medium, ear | 318, 120 | +55.34 | 0.00 |
| Vintage medium, Watchman | 258, 101 | +30.52 | +12.89 |
| Vintage medium, Keeper | 375, 114 | +20.11 | +2.70 |
| Troupe | 462, 114 | +28.14 | +1.70 |
| Pose | 323, 86 | +21.09 | +1.00 |
| World | 326, 89 | +16.89 | +3.00 |
| Figure, front pair | 752, 260 | +19.50 | +0.70 |
| Figure, Keeper close-up | 673, 166 | +22.37 | +8.20 |
| Figure, Watchman close-up | 672, 230 | +22.04 | +10.30 |

## Chromium frame comparison

Each active node draws the card geometry once. Modern also composites the result and runs
its bloom chain where enabled. The counts include those full-screen draws. Each changed pixel
differs in at least one RGB byte. Mean error is the sum of absolute channel differences divided
by three times the pixel count, on a scale of 0 to 255.

| Frame | Canvas | Changed pixels | Mean RGB error | Owner | Depth | Passes | Draws | Triangles |
| --- | --- | ---: | ---: | --- | --- | ---: | ---: | ---: |
| `camera` | 640 × 360 | 82 (0.0356%) | 0.000616 | Same | Same | 1 | 5 | 144 |
| `capsule` | 640 × 360 | 12 (0.0052%) | 0.000078 | Same | Same | 1 | 5 | 144 |
| `looks` | 640 × 360 | 72 (0.0312%) | 0.000399 | Same | Same | 1 | 10 | 288 |
| `modern` | 640 × 360 | 8 (0.0035%) | 0.000140 | Same | Same | 8 | 12 | 151 |
| `orbit` | 640 × 360 | 1 (0.0004%) | 0.000006 | Same | Same | 1 | 5 | 144 |
| `pose` | 640 × 360 | 8 (0.0035%) | 0.000039 | Same | Same | 1 | 5 | 144 |
| `props` | 640 × 360 | 8 (0.0035%) | 0.000101 | Same | Same | 1 | 5 | 144 |
| `sectors` | 640 × 360 | 11 (0.0048%) | 0.000286 | Same | Same | 1 | 10 | 288 |
| `troupe` | 640 × 360 | 21 (0.0091%) | 0.000197 | Same | Same | 1 | 10 | 288 |
| `world` | 640 × 360 | 12 (0.0052%) | 0.000153 | Same | Same | 1 | 5 | 144 |
| `webgpu/plain/low` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/medium` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/high` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/ultra` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/low` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/medium` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/high` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/ultra` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/low` | 640 × 360 | 73 (0.0317%) | 0.000399 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/medium` | 640 × 360 | 72 (0.0312%) | 0.000399 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/high` | 640 × 360 | 32 (0.0139%) | 0.000299 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/ultra` | 640 × 360 | 58 (0.0252%) | 0.000356 | Same | Same | 1 | 10 | 288 |
| `webgpu/modern/low` | 640 × 360 | 10 (0.0043%) | 0.000360 | Same | Same | 2 | 6 | 145 |
| `webgpu/modern/medium` | 640 × 360 | 8 (0.0035%) | 0.000140 | Same | Same | 8 | 12 | 151 |
| `webgpu/modern/high` | 640 × 360 | 8 (0.0035%) | 0.000135 | Same | Same | 10 | 14 | 153 |
| `webgpu/modern/ultra` | 640 × 360 | 8 (0.0035%) | 0.000135 | Same | Same | 14 | 18 | 157 |
| `webgl2/plain/low` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/medium` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/high` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/ultra` | 640 × 360 | 7 (0.0030%) | 0.000059 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/low` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/medium` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/high` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/ultra` | 320 × 180 | 2 (0.0035%) | 0.000353 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/low` | 640 × 360 | 74 (0.0321%) | 0.000402 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/medium` | 640 × 360 | 72 (0.0312%) | 0.000401 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/high` | 640 × 360 | 33 (0.0143%) | 0.000301 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/ultra` | 640 × 360 | 59 (0.0256%) | 0.000360 | Same | Same | 1 | 10 | 288 |
| `webgl2/modern/low` | 640 × 360 | 10 (0.0043%) | 0.000356 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/medium` | 640 × 360 | 10 (0.0043%) | 0.000356 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/high` | 640 × 360 | 10 (0.0043%) | 0.000356 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/ultra` | 640 × 360 | 10 (0.0043%) | 0.000356 | Same | Same | 2 | 6 | 145 |

## Presented canvas hashes

Each SHA-256 covers the RGBA bytes. Replaces identifies the prior reference picture.
The middle column of hashes records main on this Mac, including the historical host differences
checked by [M4A.0](../../../../../tests/characterization/frames-m4a-0.snap).

| Frame | Replaces | Main on Mac | Provisional |
| --- | --- | --- | --- |
| `camera` | `3a1a143a9fba9b07c66b6ac187737385f8e60350c92b18b398587ce6a1857761` | `ec57422a8bb8c9b32c47a03710261a033cc5bfb9823dd3e1ad62203756e11e53` | `592daaed787e1e4a71da7f5bfce6806cc10677d7ff0b1b43a42ac4f746a40192` |
| `capsule` | `26553c56db134285c0d425263d2ef8769a334bfe85485ea9b7f6e6f0cdc50437` | `58043444661959fa67083d54631a27bb890917a3e7a30389114ae024b133eeea` | `eea8ba5f62dae25c356915867b6cb91e12510a391560c749227d1ad81a71246e` |
| `looks` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `fce310e27b74667a9dff3ebf1effee5633b76cd65ced8ddf6e44be780b69029d` |
| `modern` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `cfb2e4d918c35b73dfaec09224671a2fda5824f53daf99c34bc94f6d1311f21f` |
| `orbit` | `e089979fdcbbcd02ce3fe91b3739e6871c3fd5a55f6d7ca0c2ba1fae2db74a78` | `5b7695d788837e39823023d78ea16d5ded83d3ce5eeea627fa6bd35d5ae9372a` | `acbaca9ee660ba5785707c86ef00f62173e28168f72af630803154cc7ffedc67` |
| `pose` | `eb6fe8216dcf023ff2c335d4a3ba88a612215e29c973763d30b6fa3e5301bdab` | `56af8c255b6b8c41ea734799524108880d456ad631f9668404e34144b6e2308f` | `77794616709258047aaae8aed8bbad4cb833a4bcd4d97fce6302297338b197d5` |
| `props` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `7f91a6adbef6a4a6610e60cabef5c0ab30d51f029c475cbd70e5969513e24512` |
| `sectors` | `124c257688ec4934344ac35ee9a731ebbf8e73588f0b8bce22ff7731d554535f` | `1982dbfdf0384cae3faafd297984db9e6a3e7bf95d27c29895270e086c78753b` | `706c7e2d0d8a94bc640c0c2c6dd7992c6e529c8c489bdccef006638974fb9d83` |
| `troupe` | `641a95bc339bc1c2d9673c59c2934178d9bd1cb92652416d51722d7e553f4f30` | `cdbbf1e6f2e5e48976e15c72babf52cef276d381f8d94ef41a1a114c11482edc` | `d37fa25beabaf3a1d514ecfc4d9ad0a0f85ddc8f7575c3b1e1c8530b3c8dfd2c` |
| `world` | `c1b63fcb3a5b25b32a8748d898f88635c3030820c8a06e93ccc2f9a03ceccc4e` | `6e2e5baf0314b79c08bad7be52ea973d345636be58cb09d703b57e8083fd6152` | `438dd12cf26a24221ce6ddad6bfd5e65350acf46863843d6f5171d972e625486` |
| `webgpu/plain/low` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `597cb2c076b8165bbbde531307a11efe4b181e017e5f08f53c367996791176d1` |
| `webgpu/plain/medium` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `597cb2c076b8165bbbde531307a11efe4b181e017e5f08f53c367996791176d1` |
| `webgpu/plain/high` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `597cb2c076b8165bbbde531307a11efe4b181e017e5f08f53c367996791176d1` |
| `webgpu/plain/ultra` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `597cb2c076b8165bbbde531307a11efe4b181e017e5f08f53c367996791176d1` |
| `webgpu/automata/low` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `6c48b19a5c461238ef78faea3b316da34dc33d57d0702a62097729d9102652b9` |
| `webgpu/automata/medium` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `6c48b19a5c461238ef78faea3b316da34dc33d57d0702a62097729d9102652b9` |
| `webgpu/automata/high` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `6c48b19a5c461238ef78faea3b316da34dc33d57d0702a62097729d9102652b9` |
| `webgpu/automata/ultra` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `6c48b19a5c461238ef78faea3b316da34dc33d57d0702a62097729d9102652b9` |
| `webgpu/vintage/low` | `70aab74c5ff9d03a8d858e37fe271c3421fc929737f936bdfe408faf31a562c9` | `d4c915f9572337c3fc8fbce54b0b2d38a353028ddc19db49af788da5df1432c8` | `d6b6617b6006ae3a88bf6d6723427c6f4c29c1e6c22ccad00a344012a61bdf96` |
| `webgpu/vintage/medium` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `fce310e27b74667a9dff3ebf1effee5633b76cd65ced8ddf6e44be780b69029d` |
| `webgpu/vintage/high` | `ced496361693a84bd02a5929b5ad61c5f21f9f364d0f0abcf1dc095006687351` | `67f667c56f127c5a9cd92956ac02f9896c1d16faab7eba9e5b9bca62050de3e0` | `ba8b97be07f75aa63b17ac2a900efd83d6108120199f084ece5ee3c2aa962e08` |
| `webgpu/vintage/ultra` | `2d01a10d894eb3d5dd0002612705bdfac7918e61cc6bf58faacdc20afa1279a0` | `4803ce0338f38a740746c9ee29769fe165db30d468fdb17ad4d677b041e2fd7e` | `3630b96da55db0470341292fc27df8ace7d89db16e1fc200c83303957fca47e1` |
| `webgpu/modern/low` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `ad9249cdb8e5b352aa14f6cd78c4947ee7a417d87685e5205a6928f940349cf3` |
| `webgpu/modern/medium` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `cfb2e4d918c35b73dfaec09224671a2fda5824f53daf99c34bc94f6d1311f21f` |
| `webgpu/modern/high` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `6ed069bd576fb81aee1b0b75ff9c91187f73a5553379b802234762afa1add3eb` |
| `webgpu/modern/ultra` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `3b89f5c63c9570525de09d1748512fb97fb75fcef60ec47e000b38d050bfc5d6` |
| `webgl2/plain/low` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `e97ffec35a692cf1bab836e54fd6e114d610983cf579c23b575d3166a858747f` |
| `webgl2/plain/medium` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `e97ffec35a692cf1bab836e54fd6e114d610983cf579c23b575d3166a858747f` |
| `webgl2/plain/high` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `e97ffec35a692cf1bab836e54fd6e114d610983cf579c23b575d3166a858747f` |
| `webgl2/plain/ultra` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `e97ffec35a692cf1bab836e54fd6e114d610983cf579c23b575d3166a858747f` |
| `webgl2/automata/low` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `dea5a8ff45f35e065a538cc9b8358d0a43616fa3ebafd7300bc247a038fa5062` |
| `webgl2/automata/medium` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `dea5a8ff45f35e065a538cc9b8358d0a43616fa3ebafd7300bc247a038fa5062` |
| `webgl2/automata/high` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `dea5a8ff45f35e065a538cc9b8358d0a43616fa3ebafd7300bc247a038fa5062` |
| `webgl2/automata/ultra` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `dea5a8ff45f35e065a538cc9b8358d0a43616fa3ebafd7300bc247a038fa5062` |
| `webgl2/vintage/low` | `c2011ae65fb060dbcb5d63a9b7aa01a86d39934354242986475a781b03ab24e4` | `bc27ebc42aef9e83e2624f387172e87571ce11664f28d651450260c6f8676d99` | `f21014deadc7f46a45ba92275ec7129509627762166cb0e0100cb86079030763` |
| `webgl2/vintage/medium` | `bbc072d6df42b711c5d2d56e7cd6064b4f55265c2c2ef76c681af6a466b276bc` | `dc31b18a68660f2fad645f20a821fc27d53b9fda126238511955bdc029367a21` | `eb63a039143f4e623901d566240e23ee6ff8b62c3ccfde6da678bbd88d3fed41` |
| `webgl2/vintage/high` | `2bc2e50eb7edea2495bb85f8ab20b33e824c972dacfb48c92d99a46db202dd81` | `9860b731f7176edd891fe57222dcea95047714637550f65cb067dfbc5cc13315` | `ef59f2a8521654630c333bb78bc0251d545f3bac0bf43a2c6a51799da903095d` |
| `webgl2/vintage/ultra` | `c2052d44e5ce8e8aedf8945b4af53bacba31eb7fbc4ec9541a578de4dc502687` | `5a50ac9ebfe89278dbca2a54091294e7ea95617aa357edc7082338ea79bb4fe2` | `a7fe2a75ea8c95da8ea541dd2cc5371bff796b6a1f2a48aa80e6149a11b5ee92` |
| `webgl2/modern/low` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `b27e9e3d9b44873a9118ba4f3dd458e47b59b19c34330fd3473ee2934d391877` |
| `webgl2/modern/medium` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `b27e9e3d9b44873a9118ba4f3dd458e47b59b19c34330fd3473ee2934d391877` |
| `webgl2/modern/high` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `b27e9e3d9b44873a9118ba4f3dd458e47b59b19c34330fd3473ee2934d391877` |
| `webgl2/modern/ultra` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `b27e9e3d9b44873a9118ba4f3dd458e47b59b19c34330fd3473ee2934d391877` |

## Reproduction

Run `pnpm install --frozen-lockfile`, `pnpm build` and `node scripts/characterize.ts` with Node 24.
For the pixel comparison, capture the [same games and tiers](../../../../../scripts/characterization/games.ts)
in both builds with the driver's `picture` option. Decode the PNGs, verify the RGBA hashes against
the table and compare corresponding RGB channels. Compare the owner and depth hashes separately.
