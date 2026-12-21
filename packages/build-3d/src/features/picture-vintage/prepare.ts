import { classify, resize, type Settings } from '../picture-classes/classes.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'
import { checkSeams } from '../picture-tiling/seams.ts'
import { writePng } from '../pictures/png.ts'
import type { Picture } from '../pictures/picture.ts'
import { loadPalette3D, convertPicture3D } from '../picture-palette/palette.ts'
function vintage(image: Picture) {
  const scale = Math.min(1, 360 / Math.min(image.width, image.height))
  return resize(image, Math.round(image.width * scale), Math.round(image.height * scale))
}
type Options = Settings & {
  id: string
  tiling?: boolean | undefined
  vintage?: boolean | undefined
  palette?: string | undefined
}
export async function preparePictures(sources: Buffer[], options: Options, browser?: OpenBrowser, cwd = '.') {
  const palette = options.palette ? loadPalette3D(options.palette, cwd) : undefined
  if (options.flipGreen && options.class !== 'normal') throw Error('Use --flip-green only for normal maps.')
  const cube = options.class === 'cubemap'
  if (sources.length !== 1 && !(cube && sources.length === 6))
    throw Error('Supply one picture or six comma-separated cubemap faces.')
  const faces = await Promise.all(sources.map((data) => classify(data, options, browser)))
  const first = faces[0]!
  const files = new Map<string, Uint8Array>()
  for (const [index, { image, transparent, originalWidth, originalHeight }] of faces.entries()) {
    const { width, height } = image
    if (
      cube &&
      (faces.length === 1
        ? originalWidth !== 2 * originalHeight
        : originalWidth !== originalHeight || originalWidth !== first.originalWidth)
    )
      throw Error('Supply six matching square faces or one 2 by 1 equirectangular picture.')
    if (options.tiling) checkSeams(image)
    const stem = options.id + '.' + options.class + (faces.length === 1 ? '' : '.' + index)
    files.set(stem + '.png', writePng(image, transparent))
    files.set(stem + '.q1.png', writePng(resize(image, Math.max(1, width / 2), Math.max(1, height / 2)), transparent))
    if (options.vintage || palette) {
      const copy = vintage(image)
      const name = faces.length === 1 ? options.id : stem
      if (options.vintage) files.set(name + '.vintage.png', writePng(copy, transparent))
      if (palette) files.set(name + '.palette.png', writePng(convertPicture3D(copy, palette), transparent))
    }
  }
  return { files, range: first.range, platformDecode: faces.find((face) => face.platformDecode)?.platformDecode }
}
