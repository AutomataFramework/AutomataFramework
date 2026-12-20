# Base figure sources

The owner used third-party AI software to generate both 3D figures. Both rigs use UE5 joint names.

On 2026-12-20, McThayDT confirmed that the licence permits commercial use and public redistribution
of the prepared figures in this package. In response to the redistribution question, the owner wrote

> I confirm commercial clearance

On 2026-12-20, McThayDT also approved removal of the embedded provenance block under K3.
Each entry in `automataBase3D` records `"origin": "generated"`.

## Original files

| File | SHA-256 |
| --- | --- |
| automata_boy.glb | 7fec1f99022bdb0aa33b3ece49a32c00e9e682017560749ddb127137b07cdbf9 |
| automata_girl.glb | 70509a5794a44ca27b79667f99263fc37105df64b5816f06be6d58506887aec3 |

## Reproduction

From the repository root, set `SOURCE` to the directory containing the two original files.

```sh
node scripts/prepare-base-figure-3d.ts "$SOURCE/automata_boy.glb" packages/base-3d/models/automata-boy.glb --height 1.76
node scripts/prepare-base-figure-3d.ts "$SOURCE/automata_girl.glb" packages/base-3d/models/automata-girl.glb --height 1.64
```

Use the [README](README.md) to copy the two figure files and meshes into a game and register
both figures. From the game root, run

```sh
automata bake
```

Both figure files specify the humanoid rig, seed 1, 20,000 points, face density 4 and hand density 3.
Copy the two format-1 bakes from `public/models/` back to `packages/base-3d/models/`.

## Published models

| Path | Bytes | SHA-256 |
| --- | ---: | --- |
| models/automata-boy.glb | 4995292 | cb67eaf6f804a486c29411c3613bfaf060ab6545e9de5151b6f22418d19d63ce |
| models/automata-boy.splat.glb | 1543692 | cebb6b45682a0f1dcb64799f773316d02a428b8c1e7adb9f3bef00a748415d1c |
| models/automata-girl.glb | 5000152 | e850e7eef8dd551e00263f6cfbb83b8add8c65743da6486f2a2f2d323ea5524a |
| models/automata-girl.splat.glb | 1543740 | 3efd987b03331d39fd5a3b7d1690edf3bafa0786d7e9b7ab9fcf655e285dd7fd |
