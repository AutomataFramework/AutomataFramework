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

The old meshes submitted the outer locks with the solid hair. The new meshes keep the scalp,
lining and main locks in the solid pass, cut out transparent texels and draw the outer locks and
four lash strips after the finish. That changes the solid silhouette compared with the old bake.
The owner and depth columns compare the complete buffers between the two builds. Separately,
the [orbit test](../../../../../packages/3d/tests/features/figure-draw/hair-cards.spec.ts) holds
the solid geometry fixed and toggles the wisps. The owner, depth, shadow and pick stay identical
in that comparison.

Each active node draws the card geometry once. Modern also composites the result and runs
its bloom chain where enabled. The counts include those full-screen draws. Each changed pixel
differs in at least one RGB byte. Mean error is the sum of absolute channel differences divided
by three times the pixel count, on a scale of 0 to 255.

| Frame | Canvas | Changed pixels | Mean RGB error | Owner | Depth | Passes | Draws | Triangles |
| --- | --- | ---: | ---: | --- | --- | ---: | ---: | ---: |
| `camera` | 640 × 360 | 2,506 (1.0877%) | 0.047859 | Changed | Changed | 1 | 5 | 900 |
| `capsule` | 640 × 360 | 560 (0.2431%) | 0.014481 | Changed | Changed | 1 | 5 | 944 |
| `looks` | 640 × 360 | 1,577 (0.6845%) | 0.043637 | Changed | Changed | 1 | 10 | 1,844 |
| `modern` | 640 × 360 | 225 (0.0977%) | 0.009342 | Changed | Changed | 8 | 12 | 907 |
| `orbit` | 640 × 360 | 204 (0.0885%) | 0.003576 | Changed | Changed | 1 | 5 | 900 |
| `pose` | 640 × 360 | 374 (0.1623%) | 0.012454 | Changed | Changed | 1 | 5 | 900 |
| `props` | 640 × 360 | 405 (0.1758%) | 0.010663 | Changed | Changed | 1 | 5 | 900 |
| `sectors` | 640 × 360 | 482 (0.2092%) | 0.015540 | Changed | Changed | 1 | 10 | 1,844 |
| `troupe` | 640 × 360 | 1,583 (0.6871%) | 0.038841 | Changed | Changed | 1 | 10 | 1,844 |
| `world` | 640 × 360 | 643 (0.2791%) | 0.012789 | Changed | Changed | 1 | 5 | 900 |
| `webgpu/plain/low` | 640 × 360 | 546 (0.2370%) | 0.052164 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/plain/medium` | 640 × 360 | 546 (0.2370%) | 0.052164 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/plain/high` | 640 × 360 | 546 (0.2370%) | 0.052164 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/plain/ultra` | 640 × 360 | 546 (0.2370%) | 0.052164 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/automata/low` | 320 × 180 | 130 (0.2257%) | 0.077147 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/automata/medium` | 320 × 180 | 130 (0.2257%) | 0.077147 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/automata/high` | 320 × 180 | 130 (0.2257%) | 0.077147 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/automata/ultra` | 320 × 180 | 130 (0.2257%) | 0.077147 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/vintage/low` | 640 × 360 | 1,576 (0.6840%) | 0.043576 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/vintage/medium` | 640 × 360 | 1,577 (0.6845%) | 0.043637 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/vintage/high` | 640 × 360 | 2,148 (0.9323%) | 0.052674 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/vintage/ultra` | 640 × 360 | 1,847 (0.8016%) | 0.053322 | Changed | Changed | 1 | 10 | 1,844 |
| `webgpu/modern/low` | 640 × 360 | 304 (0.1319%) | 0.008306 | Changed | Changed | 2 | 6 | 901 |
| `webgpu/modern/medium` | 640 × 360 | 225 (0.0977%) | 0.009342 | Changed | Changed | 8 | 12 | 907 |
| `webgpu/modern/high` | 640 × 360 | 393 (0.1706%) | 0.010159 | Changed | Changed | 10 | 14 | 909 |
| `webgpu/modern/ultra` | 640 × 360 | 281 (0.1220%) | 0.009346 | Changed | Changed | 14 | 18 | 913 |
| `webgl2/plain/low` | 640 × 360 | 548 (0.2378%) | 0.052296 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/plain/medium` | 640 × 360 | 548 (0.2378%) | 0.052296 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/plain/high` | 640 × 360 | 548 (0.2378%) | 0.052296 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/plain/ultra` | 640 × 360 | 548 (0.2378%) | 0.052296 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/automata/low` | 320 × 180 | 129 (0.2240%) | 0.076319 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/automata/medium` | 320 × 180 | 129 (0.2240%) | 0.076319 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/automata/high` | 320 × 180 | 129 (0.2240%) | 0.076319 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/automata/ultra` | 320 × 180 | 129 (0.2240%) | 0.076319 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/vintage/low` | 640 × 360 | 1,575 (0.6836%) | 0.043426 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/vintage/medium` | 640 × 360 | 1,578 (0.6849%) | 0.043488 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/vintage/high` | 640 × 360 | 2,147 (0.9319%) | 0.052462 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/vintage/ultra` | 640 × 360 | 1,855 (0.8051%) | 0.053252 | Changed | Changed | 1 | 10 | 1,844 |
| `webgl2/modern/low` | 640 × 360 | 304 (0.1319%) | 0.008310 | Changed | Changed | 2 | 6 | 901 |
| `webgl2/modern/medium` | 640 × 360 | 304 (0.1319%) | 0.008310 | Changed | Changed | 2 | 6 | 901 |
| `webgl2/modern/high` | 640 × 360 | 304 (0.1319%) | 0.008310 | Changed | Changed | 2 | 6 | 901 |
| `webgl2/modern/ultra` | 640 × 360 | 304 (0.1319%) | 0.008310 | Changed | Changed | 2 | 6 | 901 |

## Presented canvas hashes

Each SHA-256 covers the RGBA bytes. Replaces identifies the prior reference picture.
The middle column of hashes records main on this Mac, including the historical host differences
checked by [M4A.0](../../../../../tests/characterization/frames-m4a-0.snap).

| Frame | Replaces | Main on Mac | Provisional |
| --- | --- | --- | --- |
| `camera` | `3a1a143a9fba9b07c66b6ac187737385f8e60350c92b18b398587ce6a1857761` | `ec57422a8bb8c9b32c47a03710261a033cc5bfb9823dd3e1ad62203756e11e53` | `876fa57d9e034563b44ffcc39308fb0c51c0aeb22c4fd2a560df9d00c1006fb8` |
| `capsule` | `26553c56db134285c0d425263d2ef8769a334bfe85485ea9b7f6e6f0cdc50437` | `58043444661959fa67083d54631a27bb890917a3e7a30389114ae024b133eeea` | `b1db4900001d60235ab4198eba092803a4777602f05eb6984fc1fd4c097c05e6` |
| `looks` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `15d58846442b2d7955b3f41cb61e49e1adc72ada3a562ed112539e889a535cbe` |
| `modern` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `7a94849e707c70a2f04a5fa7fa2af274e07db9489c0a7f0f1ef6e6bfa27e4fc1` |
| `orbit` | `e089979fdcbbcd02ce3fe91b3739e6871c3fd5a55f6d7ca0c2ba1fae2db74a78` | `5b7695d788837e39823023d78ea16d5ded83d3ce5eeea627fa6bd35d5ae9372a` | `55b29c10fa048398110f335e612693fe21043af00180f8b29277aed062d9488a` |
| `pose` | `eb6fe8216dcf023ff2c335d4a3ba88a612215e29c973763d30b6fa3e5301bdab` | `56af8c255b6b8c41ea734799524108880d456ad631f9668404e34144b6e2308f` | `e065e1a9a0a35f6b41f29a20f23e2cffa2ceef536f124e609ddd7ed2887c5d7c` |
| `props` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `b4dc3efe18b2638fc6b6609b54798c3ad0f29ebf9ea7a16b5bbbd599a59b30a4` | `4f66fdd92391dcdb2c4027011d2fc9d25ac2a5790b69f63f270befdca1cf83ba` |
| `sectors` | `124c257688ec4934344ac35ee9a731ebbf8e73588f0b8bce22ff7731d554535f` | `1982dbfdf0384cae3faafd297984db9e6a3e7bf95d27c29895270e086c78753b` | `72026e3632e082cb3c5763f18332786fb038e3a8259e59f31eb9b52806df4455` |
| `troupe` | `641a95bc339bc1c2d9673c59c2934178d9bd1cb92652416d51722d7e553f4f30` | `cdbbf1e6f2e5e48976e15c72babf52cef276d381f8d94ef41a1a114c11482edc` | `a4e223981f00098633700c771cf3dc7226408b1da84c1c5b5e371323282bab18` |
| `world` | `c1b63fcb3a5b25b32a8748d898f88635c3030820c8a06e93ccc2f9a03ceccc4e` | `6e2e5baf0314b79c08bad7be52ea973d345636be58cb09d703b57e8083fd6152` | `7c765792e8b3273ef90a9cd1927498028d579339738a71493cd9d50b5fef00ff` |
| `webgpu/plain/low` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `4c9f09789622fb2feff65c6814a82d88f2016680b37cd1ff6417100cbb6812d6` |
| `webgpu/plain/medium` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `4c9f09789622fb2feff65c6814a82d88f2016680b37cd1ff6417100cbb6812d6` |
| `webgpu/plain/high` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `4c9f09789622fb2feff65c6814a82d88f2016680b37cd1ff6417100cbb6812d6` |
| `webgpu/plain/ultra` | `4bcba7bb2d53408bf4a88f36e97715e4b19c1068c069b19c87497bd240ca17ab` | `86d1ac5666bf4f14130249f91b282578f062e00536f636ec00a553047f2d4f99` | `4c9f09789622fb2feff65c6814a82d88f2016680b37cd1ff6417100cbb6812d6` |
| `webgpu/automata/low` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `1b28c2ca9d3b17125f661f9649fa8e2702ede7c87cf6eefb54fff2b56ac86c02` |
| `webgpu/automata/medium` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `1b28c2ca9d3b17125f661f9649fa8e2702ede7c87cf6eefb54fff2b56ac86c02` |
| `webgpu/automata/high` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `1b28c2ca9d3b17125f661f9649fa8e2702ede7c87cf6eefb54fff2b56ac86c02` |
| `webgpu/automata/ultra` | `22b027a206a4dc806bc925a2976c8a8b9234ddb0a70d9552a8022e4cd0c1d22f` | `f02d3f78071a677cc27aaff84e8b2ea389a4e8218ca28fa45ccc7d9354912394` | `1b28c2ca9d3b17125f661f9649fa8e2702ede7c87cf6eefb54fff2b56ac86c02` |
| `webgpu/vintage/low` | `70aab74c5ff9d03a8d858e37fe271c3421fc929737f936bdfe408faf31a562c9` | `d4c915f9572337c3fc8fbce54b0b2d38a353028ddc19db49af788da5df1432c8` | `c986d039cb4bd3acea9fd053fd6f65fc276e0482535846b4347e5e3bf014d412` |
| `webgpu/vintage/medium` | `1d04c695451950fc2edfdfb546507a0ea3044be3ea80000389f85a65c8564b70` | `88403bbecdc825ba8be058186fdb85860200435d9ddb2cef9e75d3c13d25e4f7` | `15d58846442b2d7955b3f41cb61e49e1adc72ada3a562ed112539e889a535cbe` |
| `webgpu/vintage/high` | `ced496361693a84bd02a5929b5ad61c5f21f9f364d0f0abcf1dc095006687351` | `67f667c56f127c5a9cd92956ac02f9896c1d16faab7eba9e5b9bca62050de3e0` | `24fd966d4fb3aba264654888dbeb633a56098f1743801b2a36bc0da390c166c4` |
| `webgpu/vintage/ultra` | `2d01a10d894eb3d5dd0002612705bdfac7918e61cc6bf58faacdc20afa1279a0` | `4803ce0338f38a740746c9ee29769fe165db30d468fdb17ad4d677b041e2fd7e` | `b0d88062aac504496a1c02fa140ac808f99163b18bb6e84d196ec2bb4293cffb` |
| `webgpu/modern/low` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `90e3e213a24618fd52d47502f3379c034f62e322a633146c71055a2bcbad86ec` | `e1639e510f35955a4fd5b8356fd08140e4e621712d833eff15971cf0f30fd4eb` |
| `webgpu/modern/medium` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `c86eaded94cc02d82639954b2ce49fcfa958c834bc56f9674ae66e0df249f192` | `7a94849e707c70a2f04a5fa7fa2af274e07db9489c0a7f0f1ef6e6bfa27e4fc1` |
| `webgpu/modern/high` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `6f59f42dfefec87dbdb6dd8284ad561f36582cbb3ac748e10795998bf54478b7` | `c217d654680fcf258bc4feaedf7820f34965d7c86e556af5cc6892184b98d3cd` |
| `webgpu/modern/ultra` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `e6e53c062c5121c1337fc9a1a189b149f2d4913420da1ac7ef6532f16459b3b9` | `a7e2ad57f8ed0a5b3cc9c85390a7619ec5f3e96b79543f3b561cd0b4552c3144` |
| `webgl2/plain/low` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bd66a8ac99ea919fef4b234e8c5e17e7a9839117187bd256c0181d903d9deafa` |
| `webgl2/plain/medium` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bd66a8ac99ea919fef4b234e8c5e17e7a9839117187bd256c0181d903d9deafa` |
| `webgl2/plain/high` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bd66a8ac99ea919fef4b234e8c5e17e7a9839117187bd256c0181d903d9deafa` |
| `webgl2/plain/ultra` | `da9e6d54e4292cf7853a959ccfdc0668f98ad13d184c3466647a9bfe2c1222c7` | `2714f636cd2e7e2627c9560a6da3cb0e395d4b1299f5a19cde1ffc863432c103` | `bd66a8ac99ea919fef4b234e8c5e17e7a9839117187bd256c0181d903d9deafa` |
| `webgl2/automata/low` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `0ca66a41cd8bf2f6c5118b2439313195abffe93a222b2d52c30ccd97517f55de` |
| `webgl2/automata/medium` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `0ca66a41cd8bf2f6c5118b2439313195abffe93a222b2d52c30ccd97517f55de` |
| `webgl2/automata/high` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `0ca66a41cd8bf2f6c5118b2439313195abffe93a222b2d52c30ccd97517f55de` |
| `webgl2/automata/ultra` | `e03229c4fa8d51acc6d5cc203a3316184c7f98f3f13772259b074454f07fd4c4` | `a6a1313fb83d1508553a04b4b7fbaf7e7c97f3792cc8f49e0296dc60a2f34e44` | `0ca66a41cd8bf2f6c5118b2439313195abffe93a222b2d52c30ccd97517f55de` |
| `webgl2/vintage/low` | `c2011ae65fb060dbcb5d63a9b7aa01a86d39934354242986475a781b03ab24e4` | `bc27ebc42aef9e83e2624f387172e87571ce11664f28d651450260c6f8676d99` | `ee52e2da0fbe1ca8e986656bf29e508a8f1d85d40c1ae4e5eb40132928094e24` |
| `webgl2/vintage/medium` | `bbc072d6df42b711c5d2d56e7cd6064b4f55265c2c2ef76c681af6a466b276bc` | `dc31b18a68660f2fad645f20a821fc27d53b9fda126238511955bdc029367a21` | `09de85bd452361cef50ab53ccc583b9c4ebc12a0864d29847fdb6666956e5915` |
| `webgl2/vintage/high` | `2bc2e50eb7edea2495bb85f8ab20b33e824c972dacfb48c92d99a46db202dd81` | `9860b731f7176edd891fe57222dcea95047714637550f65cb067dfbc5cc13315` | `41411021d418b8cafe8c7e462e76bb83771fbae2ab7f1e8c46e499715173e894` |
| `webgl2/vintage/ultra` | `c2052d44e5ce8e8aedf8945b4af53bacba31eb7fbc4ec9541a578de4dc502687` | `5a50ac9ebfe89278dbca2a54091294e7ea95617aa357edc7082338ea79bb4fe2` | `b05f173e980a63c67c3a549f3c6835f623dcb8b1f3d2768d4177aa47060d9f9f` |
| `webgl2/modern/low` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `c4e5b541ee021aa6f81835633dabdcb46c2f8151b1514562a2a320f4e48ce379` |
| `webgl2/modern/medium` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `c4e5b541ee021aa6f81835633dabdcb46c2f8151b1514562a2a320f4e48ce379` |
| `webgl2/modern/high` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `c4e5b541ee021aa6f81835633dabdcb46c2f8151b1514562a2a320f4e48ce379` |
| `webgl2/modern/ultra` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `3ab7add0790a988a6758c616cc385268a9d5c978031f0053c904ce28e2129a9b` | `c4e5b541ee021aa6f81835633dabdcb46c2f8151b1514562a2a320f4e48ce379` |

## Reproduction

Run `pnpm install --frozen-lockfile`, `pnpm build` and `node scripts/characterize.ts` with Node 24.
For the pixel comparison, capture the [same games and tiers](../../../../../scripts/characterization/games.ts)
in both builds with the driver's `picture` option. Decode the PNGs, verify the RGBA hashes against
the table and compare corresponding RGB channels. Compare the owner and depth hashes separately.
