import { classify, resize, type Settings } from '../picture-classes/classes.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'
import { checkSeams } from '../picture-tiling/seams.ts'
import { writePng } from '../pictures/png.ts'
import type { Picture } from '../pictures/picture.ts'

const colours = `2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2
   c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b
   fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954
   4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73
   91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
   0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6
   8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f
   cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0`
  .split(/\s+/)
  .map((value) => Buffer.from(value, 'hex'))
const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
function vintage(image: Picture, palette: boolean) {
  const scale = Math.min(1, 360 / Math.min(image.width, image.height))
  const copy = resize(image, Math.round(image.width * scale), Math.round(image.height * scale))
  if (!palette) return copy
  const pixels = new Uint8Array(copy.pixels)
  for (let index = 0; index < copy.width * copy.height; index++) {
    const x = index % copy.width,
      y = Math.floor(index / copy.width)
    const shift = 2 * order[(x % 4) + 4 * (y % 4)]! - 15
    let best = Infinity
    let nearest = colours[0]!
    for (const colour of colours) {
      const delta = (channel: number) => (colour[channel]! - pixels[index * 4 + channel]! - shift) ** 2
      const score = 3 * delta(0) + 6 * delta(1) + delta(2)
      if (score < best) {
        nearest = colour
        best = score
      }
    }
    pixels.set(nearest, index * 4)
  }
  return { ...copy, pixels }
}

type Options = Settings & {
  id: string
  tiling?: boolean | undefined
  vintage?: boolean | undefined
  palette?: boolean | undefined
}
export async function preparePictures(sources: Buffer[], options: Options, browser?: OpenBrowser) {
  if (options.palette && !options.vintage) throw Error('Use --vintage with --palette.')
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
    if (options.vintage) {
      const name = faces.length === 1 ? options.id : stem
      files.set(name + '.vintage.png', writePng(vintage(image, !!options.palette), transparent))
    }
  }
  return { files, range: first.range, platformDecode: faces.find((face) => face.platformDecode)?.platformDecode }
}
