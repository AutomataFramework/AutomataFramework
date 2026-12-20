# 3D texture preparation

Use this package in Node 24 or later to prepare a baseline JPEG for a mesh. Each picture holds its width, height and row-major RGBA bytes. The UV mask uses one byte per texel.

```ts
import { decodeJpeg, dilateGutter, downscale, uvCoverage, writePng } from '@automataframework/build-3d'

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

### Connect a game

Expose an `Inspection3D` object as `globalThis.__automata3D.inspect` when the built game is ready.

- `stations(id)` selects the requested recipe, pauses the simulation at a repeatable tick and returns its
  `{ station, look }` pairs. Use letters, digits, underscores and hyphens, starting with a letter or digit.
- `render({ station, look, offset, layers })` sets that camera and look and resolves to the native RGBA
  picture. Offset is absolute. Move the image right by that many native pixels. Draw afresh on every call.
- When `layers` is true, include a `layers` object with the owner names in `owners`, the subject name in
  `figure`, and one byte per pixel in both `ownerIds` (indices into owners) and `depth` (linear, near 0 to far 255).
  Include `background` RGBA bytes rendered without the figure, plus counts for `lights` in view, `triangles`
  and `drawCalls`. All byte buffers are row-major Uint8Array values.

The histogram uses rounded Rec. 709 luma. Value and depth bands start at 0, 85 and 170. Palette share counts
pixels matching Resurrect 64. Silhouette contrast is the mean absolute luma difference against the background
at figure edges, divided by 255. A missing edge gives zero.

The still score counts the fraction of pixels that change at least once over 30 draws at offset zero. The
slide score averages 30 comparisons at offsets 1 through 30 against the preceding image shifted right one
pixel. Only overlapping columns count. Both scores compare RGB, like the saved pictures.
