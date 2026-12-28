# Base figure sources

The owner used a third-party AI 3D generator to create both figures. Both rigs use UE5 joint names.

On 2026-12-20, McThayDT confirmed in writing:

> I confirm the generator's licence permits commercial use, public redistribution in `@automataframework/base-3d`, and removing the embedded provenance block under K3.

(A-33b renamed this package to `@automataframework/base-figures`.)

Each entry in `automataBase` records `"origin": "generated"`.

## Original files

| File | SHA-256 |
| --- | --- |
| automata_boy.glb | 7fec1f99022bdb0aa33b3ece49a32c00e9e682017560749ddb127137b07cdbf9 |
| automata_girl.glb | 70509a5794a44ca27b79667f99263fc37105df64b5816f06be6d58506887aec3 |

## Reproduction

From the repository root, set `SOURCE` to the directory containing the two original files.

```sh
node scripts/prepare-base-figure-3d.ts "$SOURCE/automata_boy.glb" packages/base-figures/models/automata-boy.glb --height 1.76
node scripts/prepare-base-figure-3d.ts "$SOURCE/automata_girl.glb" packages/base-figures/models/automata-girl.glb --height 1.64
```

Use the [README](README.md) to copy the two figure files and meshes into a game and register
both figures. From the game root, run

```sh
automata bake
```

Both figure files specify the humanoid rig, seed 1, 20,000 points, face density 4 and hand density 3.
Copy the two format-1 bakes from `public/models/` back to `packages/base-figures/models/`.

## Published models

| Path | Bytes | SHA-256 |
| --- | ---: | --- |
| models/automata-boy.glb | 4995292 | cb67eaf6f804a486c29411c3613bfaf060ab6545e9de5151b6f22418d19d63ce |
| models/automata-boy.splat.glb | 1543692 | cebb6b45682a0f1dcb64799f773316d02a428b8c1e7adb9f3bef00a748415d1c |
| models/automata-girl.glb | 5000152 | e850e7eef8dd551e00263f6cfbb83b8add8c65743da6486f2a2f2d323ea5524a |
| models/automata-girl.splat.glb | 1543740 | 3efd987b03331d39fd5a3b7d1690edf3bafa0786d7e9b7ab9fcf655e285dd7fd |

## 100STYLE Dataset

Verified on 2026-12-27 at [Ian Mason’s dataset page](https://www.ianxmason.com/100style/)
and [Zenodo record 8127870](https://zenodo.org/records/8127870). The **100STYLE Dataset**
by Ian Mason, Sebastian Starke and Taku Komura uses the
[Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/).
The authors allow commercial use with credit. The fitted clips retain that licence.

Download [100STYLE.zip](https://zenodo.org/records/8127870/files/100STYLE.zip)
(1,468,515,354 bytes, Zenodo MD5 `3cf627852fd8192024c04a8d0ef49583`) and unpack it outside
this repository. After the frozen install and build, run the following from the repository root.

```sh
node scripts/import-clips.ts "$SOURCE/100STYLE"
```

The argument contains `Frame_Cuts.csv` and `Neutral/`. The [cut list](clips/sources/100style.json)
pins the Neutral row, original SHA-256 hashes, inclusive one-based frames and headings.
We chose one stride on a straight section of each take and aligned the forward strides by leg phase.
The importer faces each clip along positive Z, removes horizontal travel and closes each loop
at 60 Hz. See the [ledger](clips/SOURCE.md) and [credit](clips/NOTICE.md).
