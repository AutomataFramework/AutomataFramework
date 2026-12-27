import { dirname } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { resolvePalette, type ContentProblem } from '@automataframework/core'
import { checkPixelArt, resurrect64, type PixelArtMark } from '@automataframework/art/pixels'
import { local } from './source.ts'
import { decodePicture } from '../picture-classes/picture.ts'

export async function checkMarkedPicture(cwd: string, path: string, source: Buffer) {
  if (!/\.png$/i.test(path)) return
  const sidecar = local(cwd, path.slice(0, -4) + '.art.json')
  if (!existsSync(sidecar)) return
  let problems: ContentProblem[]
  try {
    const { palette, ...mark }: Omit<PixelArtMark, 'palette'> & { palette?: string | readonly string[] } = JSON.parse(
      readFileSync(sidecar, 'utf8'),
    )
    const colours =
      typeof palette === 'string'
        ? resolvePalette(palette, resurrect64, (file, from) => {
            const target = from === 'public' ? local(cwd, 'public/' + file) : local(dirname(sidecar), file)
            return JSON.parse(readFileSync(target, 'utf8'))
          })
        : palette
    if (
      !Number.isFinite(mark.cell) ||
      source.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      source.readUInt32BE(16) * source.readUInt32BE(20) > 10_000_000
    )
      throw Error()
    const { image } = await decodePicture(source)
    const picture = { width: image.width, height: image.height, rgba: image.pixels }
    problems = checkPixelArt(picture, colours !== undefined ? { ...mark, palette: colours } : mark).map(
      ({ message, fix }) => ({
        file: path,
        path: [],
        message,
        fix,
      }),
    )
  } catch {
    throw Error('Check the PNG and pixel-art mark for ' + path + '.')
  }
  if (!problems.length) return
  const found = problems.map((problem) => problem.message).join(' ')
  throw Object.assign(Error(path + ' ' + found + ' Run make-art clean ' + path + '.'), { problems })
}
