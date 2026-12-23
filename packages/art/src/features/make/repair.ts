import { readFileSync, writeFileSync } from 'node:fs'
import { checkedMark, clean } from '../clean/clean.ts'
import { sidecarPath } from '../sidecar/sidecar.ts'
import { decodePng, encodePng } from '../../lib/png.ts'
import { checkPixelArt, type PixelArtMark } from '../../pixels/index.ts'

export async function cleanMarkedFile(path: string) {
  const sidecar = sidecarPath(path)
  const mark: PixelArtMark = JSON.parse(readFileSync(sidecar, 'utf8'))
  if (!Number.isFinite(mark.cell)) throw Error('The pixel-art mark needs a cell size.')
  const bytes = readFileSync(path)
  const problems = checkPixelArt(decodePng(bytes), mark)
  if (!problems.length) return
  // A mark describes the original grid. Re-quantizing an edited finished file
  // must not shrink it a second time.
  const request = problems.some((problem) => problem.rule === 'cell') ? mark : { ...mark, cell: 1 }
  const result = await clean(bytes, request)
  const updated = checkedMark(bytes, { ...result, scale: mark.cell }, mark)
  writeFileSync(path, encodePng(result.width, result.height, result.rgba))
  if (updated.cell !== mark.cell) writeFileSync(sidecar, JSON.stringify(updated, null, 2) + '\n')
}
