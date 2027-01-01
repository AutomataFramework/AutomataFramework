# @automataframework/world-builder

Use the main entry in Node for asset preparation, environment builds and inspection.
In a game, import `sectorsKinds` from `@automataframework/world-builder/kinds` to register sector plans
without loading Node modules. Use `@automataframework/world-builder/pictures` in a page to convert colours,
paint UV gutters and write PNGs. Pass palette data to `readPalette3D`. To load a file in Node, use
`loadPalette3D` from the main entry.

## Prepare textures

Use this package in Node 24 or later to prepare a baseline JPEG for a mesh. Each picture holds its width, height and row-major RGBA bytes. The UV mask uses one byte per texel.

```ts
import { decodeJpeg, downscale } from '@automataframework/world-builder'
import { dilateGutter, uvCoverage, writePng } from '@automataframework/world-builder/pictures'

const picture = downscale(decodeJpeg(jpegBytes))
const mask = uvCoverage(picture, meshes)
const pngBytes = writePng(dilateGutter(picture, mask))
```

The decoder accepts 8-bit greyscale and 4:4:4, 4:2:2 or 4:2:0 colour up to 67,108,864 pixels. It repeats each chroma sample across its block. Downscaling uses the smallest whole factor that brings both sides within 2,048 pixels by default. Pass a different limit as the second argument to `downscale`.

Each of the eight gutter layers takes the mean of its already painted neighbours. The writer drops alpha for an RGB texture. To write an indexed PNG, pass `width`, `height`, byte `indices`, an RGB `palette` and optional `transparency` bytes instead.

## Inspect a built game

Install this package beside the game and build the game into `dist/`. Run `automata inspect` for its default
recipe. To inspect a named figure at a nested route and compare two builds, run the first command before
the change and the next two after rebuilding.

```sh
automata inspect hero --route /figure/ --output shots/before
automata inspect hero --route /figure/ --output shots/after
automata inspect compare shots/before shots/after
```

Each station and look gets a folder with `native.png`, `upscaled.png` and `inspect.json`. The default output is
`shots/inspect`. Compare whole runs using the top-level report or compare two individual view folders.

For the built Vintage courtyard, run `automata inspect --route /looks/ --output shots/courtyard`.
Each of day, dusk, night, rain and fog has a `vintage/` folder. The native picture is
640 × 360 and the 3× picture is 1,920 × 1,080. Compare two runs with `automata inspect compare` and
the two output directories.

### Connect a game

Expose an `Inspection` object as `globalThis.__automata3D.inspect` when the built game is ready.

- `stations(id)` selects the requested recipe, chooses a repeatable tick and returns its
  `{ station, look }` pairs. Use letters, digits, underscores and hyphens, starting with a letter or digit.
- `render({ station, look, offset, layers })` sets that camera and look and resolves to the native RGBA
  picture. Offset is absolute. Move the image right by that many native pixels. Draw afresh on every call.
- When `layers` is true, include a `layers` object with the owner names in `owners`, the subject name in
  `figure`, and one owner index and one depth byte per pixel. Use `Uint8Array` or `Uint16Array` for `ownerIds`
  and linear depth from near 0 to far 255 for `depth`.
  Include `background` RGBA bytes rendered without the figure, plus counts for `lights` in view, `triangles`
  and `drawCalls`. Store buffers in row order. Use `Uint8Array` for RGBA and depth.
- The command calls the optional `release()` after the last station or if capture fails.

The histogram uses rounded Rec. 709 luma. Value and depth bands start at 0, 85 and 170. Palette share counts
pixels matching Resurrect 64. Silhouette contrast is the mean absolute luma difference against the background
at figure edges, divided by 255. A missing edge gives zero.

The still score counts the fraction of pixels that change at least once over 30 draws at offset zero. The
slide score averages 30 comparisons at offsets 1 through 30 against the preceding image shifted right one
pixel. Only overlapping columns count. Both scores compare RGB, like the saved pictures.

## Baked light

With the [courtyard plan](../../docs/examples/sectors3D.json) built in `public/built/yard/`, run
`automata environment light yard` to replace only `light.bin`. Omit the id to bake each listed sector plan.
The command reads `world.json`, `shell.glb` and optional static `anatomy.glb`. Keep moving parts out of both meshes.

Run `automata environment light yard --keep` to save a replayable job under `public/built/yard/bake/`.
Without the flag the job stays in memory. The game reads only the encoded `public/built/yard/light.bin`.

- `scene.json` format 1 records lights and settings, material names and definitions, mesh ranges, probes and regional atlas sizes. The original shell and anatomy preserve the exact hash inputs and moving owners.
- `geometry.bin` starts with ASCII `AFLB`, then five little-endian unsigned 32-bit integers for version 1, vertices, indices, triangles and ranges. Positions, normals and lightmap coordinates follow as three, three and two little-endian floats per vertex in separate arrays. The expanded triangles use sequential 32-bit indices and one 16-bit material index per triangle. Index zero means no material. Static asset occluders have zero normals and coordinates.
- `bake/light.bin` stores each atlas in layout order with four normalized 32-bit RGBM floats per texel, then the existing light header, probes, sky, bent normals and supplemental streams. The command reads these values back into the game encoder.
- `report.json` identifies the baker and version, SHA-256 of the intermediate light file, elapsed seconds, traced rays, bounce limit and warnings.

Replay with `typescriptBaker.bake({ scene, geometry, out, threads: 1, seed: 7 })` from `@automataframework/world-builder`.
Pass paths to the two inputs and a separate output directory. The TypeScript baker runs in one thread for any positive thread count.

Preview builds and browser tests have 60 seconds to bake the examples. Both use a coarse bake with 2 samples and 8-metre probe spacing.
The light command keeps that profile when the built manifest records `"coarse"`. Otherwise it uses
the default 64 samples and 2-metre spacing. Run `automata environment build yard` before shipping.
It always uses the default profile. `automata check` rejects coarse builds and old `"test"` manifests.

```ts
import { bakeLight, lightHash } from '@automataframework/world-builder'
import { irradianceAt, readBuiltScene, readLightField } from '@automataframework/3d/scene'

const input = { world, shell }
const options = { seed: 7, samples: 64, spacing: 2 }
const bytes = bakeLight(input, options)
const light = readLightField(bytes, lightHash(input, options))
const scene = readBuiltScene(shell, { light })
const rgb = irradianceAt(light, { x: 3, y: 1, z: 3 }, { x: 0, y: 1, z: 0 }, { from: 'day', to: 'dusk', mix: 0.5 })
```

Spacing is in metres and halves near portals. Supply up to four `sunKeys` with a name, direction toward the sun,
linear RGB colour and sky colour. Static `lamps` take a position3D, linear RGB colour and optional spherical radius.

Version 1 starts with SHA-256 of the UTF-8 revision, shell bytes, optional anatomy bytes and UTF-8 JSON of the
resolved settings in schema order. After `LITE`, four little-endian unsigned 32-bit integers give the version,
expanded vertex count, probe count and key count. Each key has a one-byte length and UTF-8 name. Float32 positions
come first, then 27 float32 values per probe per key in probe, key, harmonic, RGB order, all little-endian.
Sky bytes and signed octahedral normal pairs follow in shell then anatomy order. Readers ignore trailing sections.

## Building all four layers

Run `automata environment check` to check the plan, kits, placements and scatter targets.
Run `automata environment build` to write each plan to `public/built/<id>/`.
The shell, world, colliders and baked light are always present. Trim and prepared signs add
`anatomy.glb`. Placed models add `assets.json` and their camera collision shapes.
Mark a placement `"moving": true` to keep its initial pose out of baked light, as for dropping cargo.
Scatter entries add `splats.json` and one `<id>.splat.glb` per entry.
Rebuilding removes retired layer files. The manifest records the prepared inputs and each output
so `automata check` can flag stale or edited files.

## Scattering splats

Copy the [grove plan](../../docs/examples/splat-scatter.json) to `public/grove.json` and list it in
`public/automata.json` under `content` as `{ "id": "grove", "kind": "sectors3D", "path": "grove.json" }`.
Run `automata splats scatter grove` or call `splats_scatter` with `{ "id": "grove" }`.
Omit the id to process all listed plans. Each entry writes `public/built/grove/<id>.splat.glb`.
The plan seed and entry id determine its points, so reordering entries keeps the same files.

- Attach a `canopy` to `asset:<id>` with class `tree`. Give its bough centre as `target3D` in world metres
  or let it default to one radius above the tree's base.
- Put `bush`, `moss` or `ivy` on `floor:<sector>`, `wall:<wall-id>` or `wall:<wall-id>-<span-index>`.
  Wall and span indices start at zero. Growth follows surface area and leaves openings clear.
- Use `sector:<id>` for `cloud` above the ceiling, `mist` near the floor or a `vista` beyond the plan's
  greatest x coordinate. The radius sets the depth of the volume.

Each entry takes 1 to 262144 points. The command checks the stored point centres against the sloped floor,
holes and solid wall spans. It reports an error if it cannot fit the requested count.
Only assets with class `foliage` or `soft` may set `surface`. Other placements keep their mesh.

## Kit blueprints

Put a [blueprint](../../docs/examples/blueprint3D.json) in `public/content/kits/` and list it as
`blueprint3D` in the manifest. Each instruction has an id unique within its block. A `use` instruction
names another blueprint. A primitive names a finish from the builder's material table.
Run `automata check --write` to give older listed kits a format, kind, uid and instruction ids.
The compiler also accepts the original objects in code.

`compileBlueprint(blueprint, span, parameters, kits)` measures lengths in metres. The last two arguments
default to an empty set of overrides and an empty list of other blueprints. Try this blueprint with a span of 3.

```json
{
  "id": "posts",
  "parameters": { "count": { "min": 2, "neutral": 3, "max": 12 } },
  "body": [
    { "kind": "let", "name": "spacing", "value": "span / (count - 1)" },
    {
      "kind": "repeat",
      "name": "index",
      "count": "count",
      "body": [
        {
          "kind": "box",
          "position3D": ["index * spacing", 0.5, 0],
          "size3D": [0.1, 1, 0.1],
          "material": "wood",
          "tag": "structural"
        }
      ]
    }
  ]
}
```

A block sees its parent's variables. A repeat index starts at zero. Use `forEach` with a name and values,
`if` with a condition, body and optional else array, or `use` with a kit id, optional position3D and parameters.
Each kit sees its own parameters and the measured span. Expressions support arithmetic, comparisons, a lazy
conditional (`span > 1 ? 2 : 1`), min, max, clamp, abs, floor, ceil and round.

Primitives are centred at their position. Depth runs along Z. Use thickness for bevels and hollow parts,
segments for round sections and count for louvers and fasteners. A lathe profile gives radius fractions at evenly spaced depths. Each material group contains triangle
positions, normals and metre-scale UVs. Part ranges count vertices and carry a structural or detail tag.

## Prepare a picture

```sh
automata asset prepare intake/textures/cobble.albedo.png cobble --class albedo --fit --tiling --vintage --palette resurrect64 \
  --origin 'made by hand' --clearance '2026-12-20 I painted these stones and may ship them commercially.'
automata check
```

Choose `albedo`, `normal`, `orm`, `height`, `emissive`, `decal`, `sign` or `cubemap`. For a cubemap, supply a
2 by 1 panorama or six comma-separated intake paths to equal square faces in axis order (+X, -X, +Y, -Y, +Z, -Z).
Use `--flip-green` for inverted normal maps. Use `--fit` to round dimensions down to powers of two and
`--tiling` to check wrapped edges. WebP and progressive JPEG need a browser.

The command writes full and half-size PNGs and a manifest for each class in `public/textures/cobble/`.
The albedo manifest reports the value range and the shares at both extremes. Use `--vintage` for a pre-filtered `cobble.vintage.png`
with a short side of at most 360 pixels. Use `--palette resurrect64` or `--palette intake/ink.json` for
`cobble.palette.png` at the same density. Either flag works alone. The palette file contains an array of
1 to 256 unique `#rrggbb` colours or an object with a `colours` array. Conversion uses Oklab distances and
a repeating 4 × 4 dither anchored to the texture.

For the same conversion in code, use `readPalette3D` to validate the colours and `nearestColour`
to look up one swatch. `convertPicture(picture, palette, { dither: false })` maps each pixel to
its nearest swatch and preserves alpha. Omit the options for ordered dithering.

Set `"palette": "resurrect64"` or `"palette": "content/ink.json"` on a sectors plan. Palette files for
plans live under `public/`. Run `automata environment build` for a copy of each used material in
`public/built/<id>/materials/<name>.palette.png`. In the browser, call `await loadPalette3D(read, 'built/yard')`
from `@automataframework/3d` with a function that reads each path as a `Promise<Blob>`.
Pass the result as `palette` to both adapters alongside the source `textures` for Vintage and
`materials` for Modern. Switch with `stage.setLook3D({ textures: 'palette' })`.
Missing copies fall back to their source textures. For a fixed selection, `materialTextures`
returns both adapters' input maps.

## Brief an asset

Run `automata asset brief prop quay --subject "a wooden crate" --longest 1.2` to write Markdown and JSON in
`intake/briefs/`. In `quay.prop.json`, `request` records the options you supplied, here `{ "longest": 1.2 }`.
Pass `prepare` to `asset_prepare` after supplying any missing `origin` and `clearance`. The `then` commands
show the same steps for a shell.

## Prepare a model

Put a triangle GLB with embedded PNG or baseline JPEG maps in `intake/models/`. Supply your own dated
clearance and choose the origin from `made by hand`, `recorded`, `licensed` or `generated`.

```sh
automata asset prepare intake/models/quay.glb quay --class prop --longest 1.2 \
  --origin 'made by hand' --clearance '2026-12-20 I made this crate and may ship it commercially.'
automata check
```

The MCP tool `asset_prepare` takes the same fields, with `file` and `id` for the two positional arguments.
Use `--up z --units cm` for centimetre exports with vertical Z. The defaults are vertical Y and metres.
Choose one of `--height`, `--longest` (both in metres) or `--scale` (a multiplier). Without one, the
longest side must be between 0.05 and 50 metres.

Choose `prop-small`, `prop`, `prop-large`, `structure`, `tree`, `foliage`, `soft` or `figure`. Figures need
one skin with up to 128 named joints and four weights per vertex. State `--camera world` or `--camera props`
for structures and models over three metres along all three axes. Foliage and soft assets default to no
camera collision. Other small models default to `props`.

Keep `SOURCE.md` and `public/models/<id>/` together. The check compares the fitted shape, camera, clearance
and file hashes, including the original when present. Keep intake files local. Open `/props/` to orbit the
quay crate and press A or tap **Show collision** to see its fitted box.

### Model detail and budgets

For static models, preparation keeps the cleaned `model.glb` for collision and verification. Load
`lod0.glb` nearby and `lod1.glb` at middle distance. The two 512 × 512 PNGs hold 16 views.
`colour.png` carries base colour and coverage. `normal-depth.png` carries object-space normals and
depth. Small props use the first 64 × 64 pixels of each 128 × 128 cell. The other classes use the full cell.

Run `automata asset inspect quay` (`asset_inspect` with `id`) for dimensions, provenance, collision and limits.
Run `automata asset budget courtyard` (`asset_budget` with `plan`) for sector totals. Omit the plan to check
all plans, or the model library when there are no plans. Low counts the middle mesh. Higher tiers count
the near mesh. Each placement adds triangles. Each distinct model adds its decoded textures and both
atlases once per sector. The class allowance covers three RGBA maps at the class size and both atlases.

List both meshes with `detailAssets` and pass the result of `selectDetail` to `drawModel`
with the same owner at every distance. The stage uses `lod0` up to half the class far distance
and `lod1` beyond that point, including at Far. On `/props/`, tap **LOD** or press D to cycle
through the three distances.

## Prepare a sound

Put your recording in `intake/sounds/` and supply your own dated clearance. For a looping world sound, run

```sh
automata asset prepare intake/sounds/hum.wav hum --class emitter --loop \
  --origin recorded --clearance '2026-12-20 I recorded this hum and may ship it commercially.'
```

If the seam clicks, add `--crossfade 50` to blend the ends over 50 milliseconds. Leave off both flags for
one-shot sounds. Use `emitter`, `voice` or `interface` for mono output and `ambience` or `music` for stereo.
Keep `public/sounds/hum/sound.wav`, its adjacent `manifest.json` and the matching `SOURCE.md` row together.
The manifest reports loudness and true peak before and after applying gain.

The command decodes MP3 and Ogg in the installed browser and records its version. To supply a custom decoder,
call `prepareSound(cwd, options, decodeAudio)`.
The decoder receives the source bytes and format and returns the sample rate, floating-point channels and browser version.
