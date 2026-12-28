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

The owner and depth columns compare the complete buffers between builds. All 42 pairs match.
The [orbit test](../../../../../packages/3d/tests/features/figure-draw/hair-cards.spec.ts) also checks
the shadow map and pick while toggling the soft cards. At tick 12 on Apple WebKit 27.2, the
default Figure view matched pixel for pixel. The close-up and front views kept the hairline
and forehead shadow. All eight 1,024 × 1,024 shadow maps matched byte for byte across two
close-up angles, the front pair, Camera, Looks, Pose, Troupe and World. The last five scenes
also kept their floor shadows.

Each active node draws the card geometry once. Modern also composites the result and runs
its bloom chain where enabled. The counts include those full-screen draws. Each changed pixel
differs in at least one RGB byte. Mean error is the sum of absolute channel differences divided
by three times the pixel count, on a scale of 0 to 255.

| Frame | Canvas | Changed pixels | Mean RGB error | Owner | Depth | Passes | Draws | Triangles |
| --- | --- | ---: | ---: | --- | --- | ---: | ---: | ---: |
| `camera` | 640 × 360 | 147 (0.0638%) | 0.002216 | Same | Same | 1 | 5 | 144 |
| `capsule` | 640 × 360 | 23 (0.0100%) | 0.000399 | Same | Same | 1 | 5 | 144 |
| `looks` | 640 × 360 | 173 (0.0751%) | 0.001277 | Same | Same | 1 | 10 | 288 |
| `modern` | 640 × 360 | 9 (0.0039%) | 0.000822 | Same | Same | 8 | 12 | 151 |
| `orbit` | 640 × 360 | 3 (0.0013%) | 0.000055 | Same | Same | 1 | 5 | 144 |
| `pose` | 640 × 360 | 18 (0.0078%) | 0.000305 | Same | Same | 1 | 5 | 144 |
| `props` | 640 × 360 | 16 (0.0069%) | 0.000576 | Same | Same | 1 | 5 | 144 |
| `sectors` | 640 × 360 | 22 (0.0095%) | 0.000567 | Same | Same | 1 | 10 | 288 |
| `troupe` | 640 × 360 | 36 (0.0156%) | 0.001283 | Same | Same | 1 | 10 | 288 |
| `world` | 640 × 360 | 23 (0.0100%) | 0.000495 | Same | Same | 1 | 5 | 144 |
| `webgpu/plain/low` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/medium` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/high` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgpu/plain/ultra` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/low` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/medium` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/high` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgpu/automata/ultra` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/low` | 640 × 360 | 172 (0.0747%) | 0.001275 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/medium` | 640 × 360 | 173 (0.0751%) | 0.001277 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/high` | 640 × 360 | 94 (0.0408%) | 0.001095 | Same | Same | 1 | 10 | 288 |
| `webgpu/vintage/ultra` | 640 × 360 | 136 (0.0590%) | 0.001131 | Same | Same | 1 | 10 | 288 |
| `webgpu/modern/low` | 640 × 360 | 13 (0.0056%) | 0.000926 | Same | Same | 2 | 6 | 145 |
| `webgpu/modern/medium` | 640 × 360 | 9 (0.0039%) | 0.000822 | Same | Same | 8 | 12 | 151 |
| `webgpu/modern/high` | 640 × 360 | 8 (0.0035%) | 0.000806 | Same | Same | 10 | 14 | 153 |
| `webgpu/modern/ultra` | 640 × 360 | 10 (0.0043%) | 0.000807 | Same | Same | 14 | 18 | 157 |
| `webgl2/plain/low` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/medium` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/high` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgl2/plain/ultra` | 640 × 360 | 8 (0.0035%) | 0.000067 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/low` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/medium` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/high` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgl2/automata/ultra` | 320 × 180 | 2 (0.0035%) | 0.000359 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/low` | 640 × 360 | 166 (0.0720%) | 0.001267 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/medium` | 640 × 360 | 169 (0.0734%) | 0.001273 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/high` | 640 × 360 | 102 (0.0443%) | 0.001117 | Same | Same | 1 | 10 | 288 |
| `webgl2/vintage/ultra` | 640 × 360 | 143 (0.0621%) | 0.001152 | Same | Same | 1 | 10 | 288 |
| `webgl2/modern/low` | 640 × 360 | 13 (0.0056%) | 0.000898 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/medium` | 640 × 360 | 13 (0.0056%) | 0.000898 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/high` | 640 × 360 | 13 (0.0056%) | 0.000898 | Same | Same | 2 | 6 | 145 |
| `webgl2/modern/ultra` | 640 × 360 | 13 (0.0056%) | 0.000898 | Same | Same | 2 | 6 | 145 |

## Presented canvas hashes

Each SHA-256 covers the RGBA bytes. Replaces identifies the prior reference picture.
The middle column of hashes records main on this Mac, including the historical host differences
checked by [M4A.0](../../../../../tests/characterization/frames-m4a-0.snap).

| Frame | Replaces | Main on Mac | Provisional |
| --- | --- | --- | --- |
| `camera` | `3a1a143a9fba9b07c66b6ac187737385f8e60350c92b18b398587ce6a1857761` | `ec57422a8bb8c9b32c47a03710261a033cc5bfb9823dd3e1ad62203756e11e53` | `e821e2ac33bf51bfe8bec0fe9dab174c15d844164dd042fe78fc66bce98d007b` |
| `capsule` | `26553c56db134285c0d425263d2ef8769a334bfe85485ea9b7f6e6f0cdc50437` | `58043444661959fa67083d54631a27bb890917a3e7a30389114ae024b133eeea` | `42b81169b7f040a9ee567981fe6d2d6b1c9b3b49e37ce3d1e790b19299a2d354` |
| `looks` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `b8e013208a671c695bd67d6106c8a568c3b9b08ca677b2b08b35264901577dbf` |
| `modern` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `ea2a258f220c16fc2305507fb97b364eb233ed4393298d7cf0cbfa0706f5f436` |
| `orbit` | `e089979fdcbbcd02ce3fe91b3739e6871c3fd5a55f6d7ca0c2ba1fae2db74a78` | `5b7695d788837e39823023d78ea16d5ded83d3ce5eeea627fa6bd35d5ae9372a` | `4a0966dd6007959937ddbc15b32f146b6d882b36a1f17fbee72f691f11120dc9` |
| `pose` | `eb6fe8216dcf023ff2c335d4a3ba88a612215e29c973763d30b6fa3e5301bdab` | `56af8c255b6b8c41ea734799524108880d456ad631f9668404e34144b6e2308f` | `82c93b1f39d0f7c1d87859894ac6aa19478fbf28f7089f7ddcb80ead0c6af657` |
| `props` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `67e6b0ba0aa5ede63ea46752d9a182eb44c7afee68a93b12ba11865d73bf15de` |
| `sectors` | `124c257688ec4934344ac35ee9a731ebbf8e73588f0b8bce22ff7731d554535f` | `1982dbfdf0384cae3faafd297984db9e6a3e7bf95d27c29895270e086c78753b` | `bc04324550b944ad03b510ced5621a29a750750339d65904ff4714550d961de9` |
| `troupe` | `641a95bc339bc1c2d9673c59c2934178d9bd1cb92652416d51722d7e553f4f30` | `cdbbf1e6f2e5e48976e15c72babf52cef276d381f8d94ef41a1a114c11482edc` | `f081307a843e268756dbe8c142e62c39ed181103f0e652b37c8c30dcdec72b4e` |
| `world` | `c1b63fcb3a5b25b32a8748d898f88635c3030820c8a06e93ccc2f9a03ceccc4e` | `6e2e5baf0314b79c08bad7be52ea973d345636be58cb09d703b57e8083fd6152` | `8a1a35aeaec92c8d04529d887ec54a703a22207d16e7924f55bd2b4cbbbc9a1d` |
| `webgpu/plain/low` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `2ad163f0d0c171e9cb61624f103ba06a0ffb740d2cb6a4500fdf47817536aeab` |
| `webgpu/plain/medium` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `2ad163f0d0c171e9cb61624f103ba06a0ffb740d2cb6a4500fdf47817536aeab` |
| `webgpu/plain/high` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `2ad163f0d0c171e9cb61624f103ba06a0ffb740d2cb6a4500fdf47817536aeab` |
| `webgpu/plain/ultra` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `2ad163f0d0c171e9cb61624f103ba06a0ffb740d2cb6a4500fdf47817536aeab` |
| `webgpu/automata/low` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `71c365d738144c6a5151b02d4c47b013141cd092bf73ed9c775672ccf1e26764` |
| `webgpu/automata/medium` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `71c365d738144c6a5151b02d4c47b013141cd092bf73ed9c775672ccf1e26764` |
| `webgpu/automata/high` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `71c365d738144c6a5151b02d4c47b013141cd092bf73ed9c775672ccf1e26764` |
| `webgpu/automata/ultra` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `71c365d738144c6a5151b02d4c47b013141cd092bf73ed9c775672ccf1e26764` |
| `webgpu/vintage/low` | `70aab74c5ff9d03a8d858e37fe271c3421fc929737f936bdfe408faf31a562c9` | `d4c915f9572337c3fc8fbce54b0b2d38a353028ddc19db49af788da5df1432c8` | `76cda946e495f4aa7fdc46995a5d92068f9407457b2d4560ff13d2d79b50f6eb` |
| `webgpu/vintage/medium` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `b8e013208a671c695bd67d6106c8a568c3b9b08ca677b2b08b35264901577dbf` |
| `webgpu/vintage/high` | `ced496361693a84bd02a5929b5ad61c5f21f9f364d0f0abcf1dc095006687351` | `67f667c56f127c5a9cd92956ac02f9896c1d16faab7eba9e5b9bca62050de3e0` | `441fd5396682fcafb5f53898102781ac5d4d2662acff65e13324a9d32e16a4a7` |
| `webgpu/vintage/ultra` | `2d01a10d894eb3d5dd0002612705bdfac7918e61cc6bf58faacdc20afa1279a0` | `4803ce0338f38a740746c9ee29769fe165db30d468fdb17ad4d677b041e2fd7e` | `484ac68cfeca58c10aca951779aa12833d97bc2eb3ff9dc8c3b3ccb22b9360b5` |
| `webgpu/modern/low` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `b430561dbd11617ad8423ab4bf1d52dc1fe9157f0b20df654c9432ef4ce155df` |
| `webgpu/modern/medium` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `ea2a258f220c16fc2305507fb97b364eb233ed4393298d7cf0cbfa0706f5f436` |
| `webgpu/modern/high` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `d0c13f2b21ea4a490d5d290513630ea5bd2b2fe9ad1f854ab4382a1c28fa6aae` |
| `webgpu/modern/ultra` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `50f329b5a7717439a550f95bf88d09b8c6a69c9fae66e4862357bb939b487494` |
| `webgl2/plain/low` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bec3121f8acdf102fc70b5668be1d522024330b4cb2a2e918894bd0649057fae` |
| `webgl2/plain/medium` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bec3121f8acdf102fc70b5668be1d522024330b4cb2a2e918894bd0649057fae` |
| `webgl2/plain/high` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bec3121f8acdf102fc70b5668be1d522024330b4cb2a2e918894bd0649057fae` |
| `webgl2/plain/ultra` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bec3121f8acdf102fc70b5668be1d522024330b4cb2a2e918894bd0649057fae` |
| `webgl2/automata/low` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `321ffdd0247753279ba2056f2eef3800934b8f4bfe30fae9f2b669d53c6b5154` |
| `webgl2/automata/medium` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `321ffdd0247753279ba2056f2eef3800934b8f4bfe30fae9f2b669d53c6b5154` |
| `webgl2/automata/high` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `321ffdd0247753279ba2056f2eef3800934b8f4bfe30fae9f2b669d53c6b5154` |
| `webgl2/automata/ultra` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `321ffdd0247753279ba2056f2eef3800934b8f4bfe30fae9f2b669d53c6b5154` |
| `webgl2/vintage/low` | `c2011ae65fb060dbcb5d63a9b7aa01a86d39934354242986475a781b03ab24e4` | `bc27ebc42aef9e83e2624f387172e87571ce11664f28d651450260c6f8676d99` | `1f27b74ef988e7a6cc32b146fa318ed7c0a9a04063394941d468476e175873e8` |
| `webgl2/vintage/medium` | `bbc072d6df42b711c5d2d56e7cd6064b4f55265c2c2ef76c681af6a466b276bc` | `dc31b18a68660f2fad645f20a821fc27d53b9fda126238511955bdc029367a21` | `cb6078ff44a9e889921c2a8b1e2a16f22013be8a50849cb0ad2151b615172525` |
| `webgl2/vintage/high` | `2bc2e50eb7edea2495bb85f8ab20b33e824c972dacfb48c92d99a46db202dd81` | `9860b731f7176edd891fe57222dcea95047714637550f65cb067dfbc5cc13315` | `b04b897748591006f382fc701a8ce2e215e76849ccd62b7bd2628c3aed2caa27` |
| `webgl2/vintage/ultra` | `c2052d44e5ce8e8aedf8945b4af53bacba31eb7fbc4ec9541a578de4dc502687` | `5a50ac9ebfe89278dbca2a54091294e7ea95617aa357edc7082338ea79bb4fe2` | `02981280aa98bb50c986c5cb33950c56ed3246f7924de7606f2cc151f9bd36ee` |
| `webgl2/modern/low` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `37f3799453aac0b43d251cf700cf670fb57dab91a5f77f1745ccf4670e9e8e7d` |
| `webgl2/modern/medium` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `37f3799453aac0b43d251cf700cf670fb57dab91a5f77f1745ccf4670e9e8e7d` |
| `webgl2/modern/high` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `37f3799453aac0b43d251cf700cf670fb57dab91a5f77f1745ccf4670e9e8e7d` |
| `webgl2/modern/ultra` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `37f3799453aac0b43d251cf700cf670fb57dab91a5f77f1745ccf4670e9e8e7d` |

## Reproduction

Run `pnpm install --frozen-lockfile`, `pnpm build` and `node scripts/characterize.ts` with Node 24.
For the pixel comparison, capture the [same games and tiers](../../../../../scripts/characterization/games.ts)
in both builds with the driver's `picture` option. Decode the PNGs, verify the RGBA hashes against
the table and compare corresponding RGB channels. Compare the owner and depth hashes separately.
