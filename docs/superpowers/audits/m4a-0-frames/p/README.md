# M4A.0p bake encoding

This is the single encoding refresh against `5a2f4b6b`. Independent review of the digests and mesh pictures and owner sign-off remain pending.

## Clean builds

The preview builder timed the same 12 environment bakes on Apple M1 with Node 24.21.0. These times exclude the rest of the preview build. Byte totals count each changed path once, including repeated assets in different games.

| Measure | Original | Refresh | Second clean refresh |
| --- | ---: | ---: | ---: |
| Environment bake (ms) | 2,651.77 | 4,089.27 | 4,076.98 |
| Bytes in the 54 changed files | 148,129,806 | 77,779,814 | 77,779,814 |
| 2D starter JavaScript (bytes) | 3,601,687 | 3,601,687 | 3,601,687 |

The refresh saves 70,349,992 bytes (47.49%). The first bake took 1,437.50 ms longer.
All 251 files selected by `bakes` matched byte for byte across the two refreshed builds. The 247 tracked paths matched the corresponding original and refreshed snapshots. Four additional sound files were unchanged.
All 116 PNGs, including embedded pictures, matched in dimensions and every RGBA byte. Both readers agreed on all 48 RGBM maps.
The starter directory was unchanged. The package guards keep both encoders out of browser entries.

## Mesh comparison

Both simplified props retained their bounds, UV seams and sampled silhouettes. Each comparison uses an orthographic view with depth testing. The colour and UV overlay changed near the corners in 1,921 of 672,000 samples on the 400-triangle physics crate and 796 of 672,000 on the 1,000-triangle quay crate.
Neither prop has skin bindings. Their skin panels show unbound vertices in grey. The bound-primitive test keeps joint and weight indices intact.
The six before, after and difference panels and their manifest stay outside the repository.

## Changed bake digests

The [characterization reader](../../../../../scripts/characterization/bakes.ts) separates stamps from content before hashing. The accompanying stamp snapshot changes for 36 paths. Byte sizes include the stamps.

| File | Original digest | Refreshed digest | Original bytes | Refreshed bytes |
| --- | --- | --- | ---: | ---: |
| `camera/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `camera/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `capsule/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `capsule/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `figure/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `figure/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `looks/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `looks/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `modern/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `modern/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `orbit/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `orbit/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `pose/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `pose/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `props/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `props/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `sectors/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `sectors/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `troupe/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `troupe/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `world/built/keeper.glb` | `5eae4cc28b375d2a00e5dce16cbdb934a9c9d1a67c462bcdd5d60e7fa05786ab` | `7de93a474baf9359d4c66e80883bfb97d4ddbdc257b243f414c9320f6e24e430` | 6699796 | 3489276 |
| `world/built/watchman.glb` | `ef7f7390e5c601e4274183de4d85f28b2ad0a2c00cf43d1739dd0517cbf587ea` | `52ccee698dec17b12d75a717924cef5d7fd713eae520e94d70bdd3f6c8ea8b6a` | 6392352 | 3371496 |
| `camera/built/courtyard/light.bin` | `a5cf8a36309edf5a3b168938be7d3237f8deaa8290f7846455ef515243144723` | `0dfd04d7ed7987b99c1df3d62d489cfe165beaa3ac0b3de5a43667b002f68d81` | 285037 | 136938 |
| `capsule/built/course/light.bin` | `3524048bc826977f2beabe23ccc0201dbf6cce70214c550af172c4863c1491d9` | `c895e85afbc2fbc22ba6035ef38fd49a595739b6a08067498481cca5e542dda6` | 347145 | 188862 |
| `looks/built/courtyard/light.bin` | `aec6b5bb85de715f921b3ef580faf6cf24917a4924a64216581be9e7744ac142` | `cdfe626a2f2527aaf7a98f4e718211a8f399f2aaab0df73d8e3cb756952c3100` | 246296 | 126501 |
| `modern/built/hall/light.bin` | `2a6f325c9535f9b55b59dbf543eb2f5eb4a6a4e77ff549f2d230c7cfa97ad34a` | `57bf5c84be4e8316371da58b37771374fc8fd7736664b14321fb95916211bb03` | 248599 | 150652 |
| `orbit/built/courtyard/light.bin` | `aa2d337530dd7f97df1b6e9f50b4f355ff0b7514e21c7a659280d7c7ff8461e4` | `92e0af07f879d22a682d2f44324e54be48acf7633576bcea66041d91a3827718` | 36628 | 17316 |
| `physics/built/room/light.bin` | `eb3c8ef8d731bcd99a6cf7cbaf50d75bdf589059165e669c5eb94589fba65538` | `5cdfb96d030d20ff8cd8a3f3ebeb9a28906baef03c0da60c245f4c5389005f07` | 34486 | 16306 |
| `physics/models/crate/lod1.glb` | `deaae29c2f658e6f411ae025acb1cdadf0c2043692044aa37b1b41d9ef737199` | `33da63534cf52ea7207edfcbc3c5122d698b9c1f0573157c3bb61f76a3bce46f` | 46864 | 35548 |
| `pose/built/course/light.bin` | `3524048bc826977f2beabe23ccc0201dbf6cce70214c550af172c4863c1491d9` | `c895e85afbc2fbc22ba6035ef38fd49a595739b6a08067498481cca5e542dda6` | 347145 | 188862 |
| `props/built/courtyard/light.bin` | `15595b0132ade0b102be89dded69f9638f7dfdb14c6cdcee89fbf19050a2ad6a` | `14a7c7543f7998774f0523371c107313014d86f34477255887bcc8ee35baa5af` | 462722 | 223271 |
| `sectors/built/hall/light.bin` | `21622823141ab20e4ae1d4a2bb6de1d9433ab663aac52aa60359b15dcaa28a0f` | `a68d0f22b17321d19c3caab453db4001cd7d8107e05497cf89758dbf59353b0e` | 261780 | 157899 |
| `starter-3d/built/room/light.bin` | `af6814d2602ce0c6ef2536f16824598bba890dae773b6135bba042e68ee8efc4` | `b56788e59357cb85b657663435ba1aea83294f44b14751781c561cda433899be` | 269744 | 125729 |
| `troupe/built/courtyard/light.bin` | `d28414e9d6d48eb2c4385919c5b3024202255b9a931db47154441068b19627ec` | `20812fb970b1bfbc6c9764b003ab87f4c7b9e1fe991b2510219833512def0eb1` | 371594 | 181436 |
| `world/built/harbour/light.bin` | `f073da708316a7e403925ba59bedb79795054232e3cac01ad1e0f41f70d0bc25` | `04a9a709e33888ac53cef5d506771630859b11ba467b4b4d59146e4880b9a224` | 365695 | 191040 |
| `looks/built/courtyard/materials/brick.palette.png` | `4661c7d1c0f3a69512d41734eb72c2f022e549d1a4fe664c1057c77d31fcaf0c` | `d80ad64fb65fad07e927ec364c3db2e3dd987376fc41db94c5f8d331813e8698` | 2227 | 1058 |
| `looks/built/courtyard/materials/cobble.palette.png` | `d5ba3586b2cd032d9dc8ece6a4de1005523581ab76aa2577a1233b28ce90b5bf` | `09aec48a9ca6f7044f436e617444fd9df65a813cacefca9c31b5538b7503ecbb` | 1998 | 938 |
| `looks/built/courtyard/materials/glow.palette.png` | `82b1d5f8e97e007c902efde8d9675f22445b90a8ea23e72d34a3834c8dbdea98` | `908d5a87ca782c66b0d56599951e7c028d8109e08e44052fc8dc776a0801092f` | 340 | 183 |
| `looks/built/courtyard/materials/iron.palette.png` | `1dac8638f42a22f03b2d3b1ebebad2b522cf418c9bcac515bb9a49ed802e564b` | `9031a5fe1ec633490b34ed63dd2acd2e1fe00c384bc6c69106c922b59c57c14b` | 878 | 527 |
| `looks/built/courtyard/materials/plaster.palette.png` | `3cd47a2f9aa0399784e424b8a8d16d59dc811d7e45af88162cc491051edd42b1` | `6b32e6795a80b9cb87a330292775d49606065503a0f6fe449c1d0046c22b88f4` | 1203 | 407 |
| `looks/built/courtyard/materials/stone.palette.png` | `75f76ec64834fc9e2a099f2cc269648ebcfd293402cf3fb28a0202bf628b100b` | `23caedf49e28db2665810d364da9b2a8a54e0ddb7cf7021c3f3f6960c35836e6` | 1627 | 740 |
| `looks/built/courtyard/materials/wood.palette.png` | `4b5ccae9fcc2befef618ccb3ac96826ad9a68baee1e10aa08d0d3ea19433d17d` | `60eb70e58e132478cabdd071937cbf25875d8446724a45070ee4e08bd85da1b1` | 3056 | 1583 |
| `props/built/courtyard/materials/brick.palette.png` | `4661c7d1c0f3a69512d41734eb72c2f022e549d1a4fe664c1057c77d31fcaf0c` | `d80ad64fb65fad07e927ec364c3db2e3dd987376fc41db94c5f8d331813e8698` | 2227 | 1058 |
| `props/built/courtyard/materials/cobble.palette.png` | `d5ba3586b2cd032d9dc8ece6a4de1005523581ab76aa2577a1233b28ce90b5bf` | `09aec48a9ca6f7044f436e617444fd9df65a813cacefca9c31b5538b7503ecbb` | 1998 | 938 |
| `props/built/courtyard/materials/glow.palette.png` | `82b1d5f8e97e007c902efde8d9675f22445b90a8ea23e72d34a3834c8dbdea98` | `908d5a87ca782c66b0d56599951e7c028d8109e08e44052fc8dc776a0801092f` | 340 | 183 |
| `props/built/courtyard/materials/iron.palette.png` | `1dac8638f42a22f03b2d3b1ebebad2b522cf418c9bcac515bb9a49ed802e564b` | `9031a5fe1ec633490b34ed63dd2acd2e1fe00c384bc6c69106c922b59c57c14b` | 878 | 527 |
| `props/built/courtyard/materials/plaster.palette.png` | `3cd47a2f9aa0399784e424b8a8d16d59dc811d7e45af88162cc491051edd42b1` | `6b32e6795a80b9cb87a330292775d49606065503a0f6fe449c1d0046c22b88f4` | 1203 | 407 |
| `props/built/courtyard/materials/stone.palette.png` | `75f76ec64834fc9e2a099f2cc269648ebcfd293402cf3fb28a0202bf628b100b` | `23caedf49e28db2665810d364da9b2a8a54e0ddb7cf7021c3f3f6960c35836e6` | 1627 | 740 |
| `props/built/courtyard/materials/wood.palette.png` | `4b5ccae9fcc2befef618ccb3ac96826ad9a68baee1e10aa08d0d3ea19433d17d` | `60eb70e58e132478cabdd071937cbf25875d8446724a45070ee4e08bd85da1b1` | 3056 | 1583 |
| `props/built/public/models/quay/colour.png` | `354cbd930a41f26566116d609696502c16715300686a3dd5c0e790857daf471d` | `be072b132ec4f84761451f61b6a965c26c744dc1b356dd23039ccae4184e40ba` | 333727 | 206486 |
| `props/built/public/models/quay/lod0.glb` | `f3d8b04db6ba3097466307dacdb43e89ce2a6e6f025cb3fdebd5ae56372cd9a5` | `5587632dd812ded6d4db41c56c480bf30cb81cb5455d43bd28e23b4b440085bd` | 142812 | 131492 |
| `props/built/public/models/quay/lod1.glb` | `38093566770e1214438641dd690be742c916de480f238718d79bf846fae9afdb` | `9e4a9303732ee3a216aaae69a4998d82cd2ceda0053faf7e678bb3e90aec089e` | 63288 | 51968 |
| `props/built/public/models/quay/model.glb` | `f3d8b04db6ba3097466307dacdb43e89ce2a6e6f025cb3fdebd5ae56372cd9a5` | `5587632dd812ded6d4db41c56c480bf30cb81cb5455d43bd28e23b4b440085bd` | 142812 | 131492 |
| `props/built/public/models/quay/normal-depth.png` | `e63b99e02e92805681b737980a864d7c89a10c5cc8133b979ab9cce6868b4423` | `8b602aba01ba4b714ef9ab90523eff731527ff00a62f9bd3d4c9c749d448eeb1` | 87146 | 38652 |

## Additional fixture fingerprints

These tests hash the raw fixture files. They do not add to the savings above. Both outfit atlases also matched in every decoded RGBA byte.

| File | Original digest | Refreshed digest | Original bytes | Refreshed bytes |
| --- | --- | --- | ---: | ---: |
| `keeper.glb` | `5a3ddb9f97745d4b559c9f5c2a0ef78a405b8f65a5538fcb86305073e483c121` | `9335490181ffcde27c4c8501aaa3bc6b6726d3f8d20a80726a21fc0d70af7196` | 6699796 | 3489276 |
| `watchman.glb` | `8c3f011601b9babeeb435aa77581a5b19ffac536a331bbef4993b64cc745d9b9` | `e0250c64aabff5f2404fb451da91d70cef1567c1fb8c7fb6cc91b2ae32fa6639` | 6392352 | 3371496 |
| `automata-boy` outfit | `1f17b86dda6b5bb9ecf5d2dd00e1ad754e4c5802124257058225fc3e6273182d` | `01eb1e9d7b52c9235ff20860318e62bf57a81f3fa6d04df1b8b4e0703ffc4051` | 3478317 | 1093301 |
| `automata-girl` outfit | `994b25c006e99c88e6d1f80eb63175aed6e748a3f9d52bee4bf74f7724fde296` | `36ca11ff7619f9f9e347b1c582e7458b18dc393911388ef05b3d8219c139d29c` | 3495895 | 1103863 |
| Yard manifest | `c0b1a1acbbe434fa15f5382dbccd5b73c9a7aff3663b48feae9d76bb4b08c0d1` | `07680ff15cfe0f7635fe4456e848728c8c97a3ad139205ca79ed8717ca47c3d4` | 809 | 809 |
