import { readFileSync } from 'node:fs'
import { glbPictures, preparePixelPng, decodePng } from '@automataframework/art'
import { resurrect64, checkPixelArt } from '@automataframework/art/pixels'
import { resolvePalette, type AssetSettings, type PixelArtSettings } from '@automataframework/core'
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
export function preparePixels(cwd: string, source: Buffer, mark: PixelArtSettings) {
  return preparePixelPng(source, request(cwd, mark))
}

export function cleanModel(cwd: string, source: Buffer, settings: AssetSettings | undefined, clean: boolean) {
  const glb = glbPictures(source)
  const replacements = new Map<number, Uint8Array>()
  const tasks: Promise<void>[] = []
  for (const image of glb.images) {
    const entry = settings?.images?.[image.name ?? ''] ?? settings?.images?.[image.index]
    const mark = entry?.pixelArt ?? settings?.pixelArt
    if (!mark && !image.nearest) continue
    if (image.mimeType !== 'image/png') throw Error('Replace JPEG image ' + image.index + ' with a PNG for pixel art.')
    if (settings && !mark) throw Error('Set images.' + image.index + '.pixelArt in ' + settings.id + '.meta.json.')
    const options = request(cwd, mark ?? { origin: 'unknown', maxColours: 256 })
    if (!clean) {
      const problems = checkPixelArt(decodePng(image.bytes), options)
      if (problems.length)
        throw Error('Image ' + image.index + ' ' + problems[0]!.message + ' Run automata asset prepare.')
    } else
      tasks.push(
        preparePixelPng(image.bytes, options).then((png) => {
          if (png !== image.bytes) replacements.set(image.index, png)
        }),
      )
  }
  return tasks.length ? Promise.all(tasks).then(() => glb.replace(replacements)) : source
}
