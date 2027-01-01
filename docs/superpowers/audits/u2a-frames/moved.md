# U2a painted frame allowance

Base `d2f36c8e2753611a8c7bdd1aac6bd6cf2f39e011`. Only the following eight M4B.0c captures may change. The lamps-only and absent-stream controls stay fixed.

Run `bun scripts/looks/unread-audit.ts` from the repository root. At this base, none of the 14 look files writes an unread option. The four explicit changes to lighting are test inputs. Two exercise the selected definition and its WebGL2 cap, one verifies that other settings survive a switch, and one asks for unavailable lighting to check fallback. Switching those tests by preset name would bypass the behavior they cover. No game caller needs migration.

## frames-m4b-0.snap

```json
{
  "webgpu/vintage/vertex-light/painted": {
    "status": "provisional",
    "unit": "M4B.0c",
    "samples": [
      [
        42,
        40,
        38
      ],
      [
        113,
        106,
        96
      ],
      [
        17,
        55,
        91
      ],
      [
        34,
        125,
        231
      ],
      [
        20,
        21,
        21
      ],
      [
        36,
        36,
        36
      ],
      [
        130,
        130,
        130
      ],
      [
        193,
        139,
        86
      ]
    ],
    "presented": "4ce9d0e1ee48060b4dbb783e61dcfadca88f4588ac295c6f7310871d5c360bce",
    "width": 352,
    "height": 352,
    "omitted": false
  },
  "webgpu/vintage/vertex-light/both": {
    "status": "provisional",
    "unit": "M4B.0c",
    "samples": [
      [
        36,
        36,
        36
      ],
      [
        113,
        106,
        96
      ],
      [
        17,
        56,
        92
      ],
      [
        35,
        125,
        231
      ],
      [
        20,
        21,
        21
      ],
      [
        36,
        36,
        36
      ],
      [
        130,
        130,
        130
      ],
      [
        193,
        139,
        86
      ]
    ],
    "presented": "1f2475a56bfdf3b50bc0dacb3d4884d3a31e14b78a35b74ada1908108acb539e",
    "width": 352,
    "height": 352,
    "omitted": false
  },
  "webgl2/vintage/vertex-light/painted": {
    "status": "provisional",
    "unit": "M4B.0c",
    "samples": [
      [
        42,
        40,
        38
      ],
      [
        113,
        106,
        96
      ],
      [
        17,
        55,
        91
      ],
      [
        34,
        125,
        231
      ],
      [
        20,
        21,
        21
      ],
      [
        36,
        36,
        36
      ],
      [
        130,
        130,
        130
      ],
      [
        193,
        139,
        86
      ]
    ],
    "presented": "c6da1077bca005e3b71e53b5e7bd05efc7b64fe67248c3170f37587cce401975",
    "width": 352,
    "height": 352,
    "omitted": false
  },
  "webgl2/vintage/vertex-light/both": {
    "status": "provisional",
    "unit": "M4B.0c",
    "samples": [
      [
        36,
        36,
        36
      ],
      [
        113,
        106,
        96
      ],
      [
        17,
        56,
        92
      ],
      [
        35,
        125,
        231
      ],
      [
        20,
        21,
        21
      ],
      [
        36,
        36,
        36
      ],
      [
        130,
        130,
        130
      ],
      [
        193,
        139,
        86
      ]
    ],
    "presented": "0c4d4c9c0a6d60217aa2326b787844dcea8a5da1d33e3f0ed9fba9c4055cc389",
    "width": 352,
    "height": 352,
    "omitted": false
  }
}
```

## frames-unify.snap

```json
{
  "webgpu/looks/vintage/medium/0c/painted": {
    "status": "provisional",
    "unit": "U1a",
    "renderer": "webgpu",
    "width": 640,
    "height": 360,
    "presented": "87ce36cf4da623abc2df3b2abd461484c45f830ac2707c32893d994df1d1c2ba",
    "colour": "6e4a5fdeb80d32b9f21ff9286184c695f62132420ac81b7e600d647e18cf2ce0",
    "owner": "2a671a8804e908bec52e2bf953737a07f83e6321fe90c59d6ed2503f281bd9ff",
    "depth": "7d76849eb96f0b6d7c87f5c82ecd9bea53f711a6ab9bf7ed14287f535038e3fe",
    "passes": [
      "render shadow",
      "render scene",
      "render screen",
      "render screen",
      "render screen",
      "render screen"
    ]
  },
  "webgl2/looks/vintage/medium/0c/painted": {
    "status": "provisional",
    "unit": "U1a",
    "renderer": "webgl2",
    "width": 640,
    "height": 360,
    "presented": "5336c6059bbc67c89671a4d370f1c33c8d0936af82cc486f90fe6da118835512",
    "colour": "30b13664d24c86b099d4927335c528e692cfdcaec12af0f835470f8fc5f44664",
    "owner": "8f9131aefe8cb3c04f8d4bed7b2fa8a09b423ef8697a0351d0012199bf2dda4a",
    "depth": "c8cf4ee4ec663f3eea74803bfd702837a66d5a685088375477e94b91506a125e",
    "passes": [
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,6,6,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,84,36,36,36,36,6,768,3759,6,6,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,660,84,36,36,36,36,84,84,84,84,36,84,36,84,36,36,84,36,36,36,36,36,36,36,5844,5844,6,5844,6,6,84,228,6",
      "1390f5e506ee2f9a56c7ea43ab3068b1637000e729141baff371cd8a1d192bc4 10548",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 84",
      "1390f5e506ee2f9a56c7ea43ab3068b1637000e729141baff371cd8a1d192bc4 10812",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 17001,1758",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 228,18,84",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 2169,11046,14133,1863,13032",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 60,84",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 1038",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 30,84,228,84,12,30,6,6,6,84,18,6,6,6,228,84,21,228,18,9,6,6,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 5448",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 12,36",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 4896",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 228,228,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 11532,11532",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,84,84,9,21,6,84,6,84,36,30,6,84,84,12,24,30,6,6,6,84,18,84,6,6,18,30,6,6,12,84,84,6,30,84,84,228,12,30,84,6,6,84,18,18,6,6,18,6,6,6,12,228,84,6,6,24,6,24,6,6,228,6,24,84,6,6,6,228,6,6,24,6,24,6,6,18,6,6,18,6,36,36,36,36,12,6,6,12,12,6,6,6,12,6",
      "557491b17e7d195d3c45573dccd93d2de5703b7ab47c6c54f186c4f7a0d6afd9 3759,768,18,24,24,24,12,18,6,6,6,6,24,24,24,12,18,6,6,6,30,6,6,6,30,6,6,6,21,6,21,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,18,6,12,6,6,12,6,9,6,9,6,6,6,6,6,6,12,6,18,6,18,6,12,6,6,6,12,6,18,6,18,6,12,6,6,6,12,6,18,6,18,6,12,6,6,6,6,6,6,228,228,228,228,84,84,84,84,84,84,60,84,84,84,84,84,84,84,84,84,84,84,84,84,84,228,228,36,228,228,36,228,84,228,84,84,228,84,5844,5844,5844,36,36,84,36,36,36,36,84,36,36,660,84,84,84,84,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36",
      "17135d01722c2ebcca8324903fa727a19eaa72cb31b5cfeedca445e72ad2c033 17001,5448,11532,2169,11046,1758",
      "642f0f816242523b3fafc3b688221d480af2f2f63d3eeccb7da81d3f1171e651 10548",
      "17135d01722c2ebcca8324903fa727a19eaa72cb31b5cfeedca445e72ad2c033 14133,4896,11532,1863,13032,1038",
      "642f0f816242523b3fafc3b688221d480af2f2f63d3eeccb7da81d3f1171e651 10812",
      "8737dc75c969c2fb7d5bdc1c10b78ba4d4395699372c418a55283afb7f790b4c 240,48,48,48,48,240,48,48,48,48",
      "89bbea335dab28ee5f9a4895859051ba310b314166eaeab295356723e6ea67e2 3",
      "0f3930b7f026282af913be2d45f9d2071ef9ca1e2515836ce010a8132f71b718 3"
    ]
  },
  "webgpu/looks/vintage/medium/0c/both": {
    "status": "provisional",
    "unit": "U1a",
    "renderer": "webgpu",
    "width": 640,
    "height": 360,
    "presented": "2d995eb68af5f8c146582e02eab691274c8ae492527f7bee432ed3aa3029ac05",
    "colour": "b8b47e0b02a31f2f783e6d94bd57a62bc420c07f3ca19a3793918cdc2bda2951",
    "owner": "2a671a8804e908bec52e2bf953737a07f83e6321fe90c59d6ed2503f281bd9ff",
    "depth": "7d76849eb96f0b6d7c87f5c82ecd9bea53f711a6ab9bf7ed14287f535038e3fe",
    "passes": [
      "render shadow",
      "render scene",
      "render screen",
      "render screen",
      "render screen",
      "render screen"
    ]
  },
  "webgl2/looks/vintage/medium/0c/both": {
    "status": "provisional",
    "unit": "U1a",
    "renderer": "webgl2",
    "width": 640,
    "height": 360,
    "presented": "4895796bd0d797b2c4d5aae7e9bc78081f532f2f4913d965514e60cff0e86d9d",
    "colour": "0e76bec90aca9c843f67b33584b393b28e22f8615bfd2cf56adf5b1ba14350ce",
    "owner": "8f9131aefe8cb3c04f8d4bed7b2fa8a09b423ef8697a0351d0012199bf2dda4a",
    "depth": "c8cf4ee4ec663f3eea74803bfd702837a66d5a685088375477e94b91506a125e",
    "passes": [
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,6,6,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,84,36,36,36,36,6,768,3759,6,6,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,660,84,36,36,36,36,84,84,84,84,36,84,36,84,36,36,84,36,36,36,36,36,36,36,5844,5844,6,5844,6,6,84,228,6",
      "1390f5e506ee2f9a56c7ea43ab3068b1637000e729141baff371cd8a1d192bc4 10548",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 84",
      "1390f5e506ee2f9a56c7ea43ab3068b1637000e729141baff371cd8a1d192bc4 10812",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 17001,1758",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 228,18,84",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 2169,11046,14133,1863,13032",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 60,84",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 1038",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 30,84,228,84,12,30,6,6,6,84,18,6,6,6,228,84,21,228,18,9,6,6,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 5448",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 12,36",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 4896",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 228,228,6",
      "a8c51cc4b9c4b2a5115f14755ab13a9ff0415963b99ffb3899e8e7a146e3544a 11532,11532",
      "fdfd5e4c5c88cdafd5951897b1ea1133437e82ec9a275aced61baa9a72658b13 6,84,84,9,21,6,84,6,84,36,30,6,84,84,12,24,30,6,6,6,84,18,84,6,6,18,30,6,6,12,84,84,6,30,84,84,228,12,30,84,6,6,84,18,18,6,6,18,6,6,6,12,228,84,6,6,24,6,24,6,6,228,6,24,84,6,6,6,228,6,6,24,6,24,6,6,18,6,6,18,6,36,36,36,36,12,6,6,12,12,6,6,6,12,6",
      "85c045d5400ca014c1a80de1ffe4d401a7d101f74e8c309540c0db3625aabf5a 3759,768,18,24,24,24,12,18,6,6,6,6,24,24,24,12,18,6,6,6,30,6,6,6,30,6,6,6,21,6,21,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,30,6,6,6,18,6,12,6,6,12,6,9,6,9,6,6,6,6,6,6,12,6,18,6,18,6,12,6,6,6,12,6,18,6,18,6,12,6,6,6,12,6,18,6,18,6,12,6,6,6,6,6,6,228,228,228,228,84,84,84,84,84,84,60,84,84,84,84,84,84,84,84,84,84,84,84,84,84,228,228,36,228,228,36,228,84,228,84,84,228,84,5844,5844,5844,36,36,84,36,36,36,36,84,36,36,660,84,84,84,84,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,84,36,36,36,36,36,36,36,36,36,84,36,36,36,36,36,36",
      "e5709ab78e00eb49e9be25014022405a5cbd53d3e9d41aeb3fb8b5e497819463 17001,5448,11532,2169,11046,1758",
      "09cef26a98da1d4f49ea06887dd11a1d8cb2edf28dd18b880dbf71578fffe533 10548",
      "e5709ab78e00eb49e9be25014022405a5cbd53d3e9d41aeb3fb8b5e497819463 14133,4896,11532,1863,13032,1038",
      "09cef26a98da1d4f49ea06887dd11a1d8cb2edf28dd18b880dbf71578fffe533 10812",
      "e724529a19e40c02b6aaa62af6d04636df3ffa05efae69dd7f3cb1b7f5694e48 240,48,48,48,48,240,48,48,48,48",
      "89bbea335dab28ee5f9a4895859051ba310b314166eaeab295356723e6ea67e2 3",
      "0f3930b7f026282af913be2d45f9d2071ef9ca1e2515836ce010a8132f71b718 3"
    ]
  }
}
```
