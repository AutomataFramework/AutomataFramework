import { readFileSync } from 'node:fs'
import { readRgba3D } from '@automataframework/3d/bake'
import {
  resurrect64,
  checkPixelArt,
  cleanPixelArt,
  glbPictures,
  type PixelArtRequest,
} from '@automataframework/art/pixels'
import { resolvePalette, type AssetSettings, type PixelArtSettings } from '@automataframework/core'
import { decodePicture } from '../picture-classes/picture.ts'
import { writePng } from '../pictures/png.ts'
import { local } from './local.ts'

function request(cwd: string, mark: PixelArtSettings) {
  const { palette, cell, maxColours } = mark
  const colours =
    palette &&
    resolvePalette(palette, resurrect64, (key, from) =>
      JSON.parse(
        readFileSync(local(cwd, from === 'public' ? 'public/' + key : 'public/content/assets/' + key), 'utf8'),
      ),
    )
  return {
    maxColours,
    ...(cell !== undefined && { cell }),
    ...(colours && { palette: colours }),
  }
}
async function preparePng(source: Uint8Array, options: PixelArtRequest) {
  const data = Buffer.from(source.buffer, source.byteOffset, source.length)
  if (data.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw Error('Use a PNG for pixel art.')
  const { image } = await decodePicture(data)
  const input = { width: image.width, height: image.height, rgba: image.pixels }
  if (!checkPixelArt(input, options).length) return source
  const { picture } = await cleanPixelArt(input, options)
  const problems = checkPixelArt(picture, options)
  if (problems.length) throw Error(problems.map((item) => item.message + ' ' + item.fix).join(' '))
  const { width, height, rgba: pixels } = picture
  const alpha = pixels.some((value, index) => index % 4 === 3 && value !== 255)
  return writePng({ width, height, pixels }, alpha)
}

export function preparePixels(cwd: string, source: Buffer, mark: PixelArtSettings) {
  return preparePng(source, request(cwd, mark))
}

export function cleanModel(cwd: string, source: Buffer, settings: AssetSettings | undefined, clean: boolean) {
  const glb = glbPictures(source)
  const replacements = new Map<number, Uint8Array>()
  const tasks: Promise<void>[] = []
  for (const image of glb.images) {
    const entry = settings?.images?.[image.name ?? ''] ?? settings?.images?.[image.index]
    const mark = entry?.pixelArt ?? settings?.pixelArt
    if (!mark && !image.nearest) continue
    if (image.mimeType !== 'image/png')
      throw Error('Replace ' + image.mimeType + ' image ' + image.index + ' with a PNG for pixel art.')
    if (settings && !mark) throw Error('Set images.' + image.index + '.pixelArt in ' + settings.id + '.meta.json.')
    const options = request(cwd, mark ?? { origin: 'unknown', maxColours: 256 })
    if (!clean) {
      const { width, height, pixels } = readRgba3D(image.bytes)
      const problems = checkPixelArt({ width, height, rgba: pixels }, options)
      if (problems.length)
        throw Error('Image ' + image.index + ' ' + problems[0]!.message + ' Run automata asset prepare.')
    } else
      tasks.push(
        preparePng(image.bytes, options).then((png) => {
          if (png !== image.bytes) replacements.set(image.index, png)
        }),
      )
  }
  return tasks.length ? Promise.all(tasks).then(() => glb.replace(replacements)) : source
}
