import { decodePng } from '../../lib/png.ts'
import {
  cleanPixelArt,
  checkPixelArt,
  type PixelArtMark,
  type PixelArtRequest,
  type Picture,
} from '../../pixels/index.ts'

/** The MIT source of the pipeline. */
export const UNFAKE = {
  repo: 'https://github.com/jenissimo/unfake.js',
  commit: '663686899e8394dfda25efd7f2a947f008c6f676',
}

export type Cleaned = Picture & { scale: number }
export async function clean(png: Uint8Array, request: PixelArtRequest = { maxColours: 256 }): Promise<Cleaned> {
  const { picture, report } = await cleanPixelArt(decodePng(png), request)
  return { ...picture, scale: (report.cell.width + report.cell.height) / 2 }
}

export function checkedMark(png: Uint8Array, picture: Cleaned, request: PixelArtRequest): PixelArtMark {
  const mark = { ...request, cell: picture.scale }
  const problems = checkPixelArt(picture, mark)
  if (!problems.length) return mark
  if (problems.length === 1 && problems[0]?.rule === 'cell') {
    const original = decodePng(png)
    if (picture.width < original.width && picture.height < original.height) return { ...mark, cell: 1 }
  }
  throw Error(problems.map((problem) => problem.message + ' ' + problem.fix).join(' '))
}
