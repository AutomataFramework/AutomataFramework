import { existsSync, readFileSync } from 'node:fs'
import { checkPixelArt, type PixelArtMark } from '@automataframework/art/pixels'
import { local } from '../asset-source/source.ts'
import { decodePicture } from '../platform-decode/picture.ts'

export async function checkMarkedPicture(cwd: string, path: string, source: Buffer) {
  if (!/\.png$/i.test(path)) return
  const sidecar = local(cwd, path.slice(0, -4) + '.art.json')
  if (!existsSync(sidecar)) return
  let problems
  try {
    const mark: PixelArtMark = JSON.parse(readFileSync(sidecar, 'utf8'))
    if (
      !Number.isFinite(mark.cell) ||
      source.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      source.readUInt32BE(16) * source.readUInt32BE(20) > 10_000_000
    )
      throw Error()
    const { image } = await decodePicture(source)
    problems = checkPixelArt({ width: image.width, height: image.height, rgba: image.pixels }, mark)
  } catch {
    throw Error('Check the PNG and pixel-art mark for ' + path + '.')
  }
  if (problems.length)
    throw Error(path + ' ' + problems.map((problem) => problem.message).join(' ') + ' Run make-art clean ' + path + '.')
}
