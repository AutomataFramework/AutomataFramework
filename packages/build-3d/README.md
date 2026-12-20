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
