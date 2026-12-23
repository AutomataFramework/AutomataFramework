import { readFileSync, writeFileSync } from 'node:fs'
import { checkedMark, clean } from '../clean/clean.ts'
import { sidecarPath, type Sidecar } from '../sidecar/sidecar.ts'
import { decodePng, encodeCleanPng } from '../../lib/png.ts'
import { checkPixelArt, type Picture, type PixelArtRequest } from '../../pixels/index.ts'
import { tiledEdgeDetect } from '../../pixels/unfake/edge-detect.js'

// A free palette can retain several shades per block. Measure the grid before quantizing.
function originalGrid({ width, height, rgba }: Picture, cell?: number): number | undefined {
  if (cell !== undefined && (cell < 2 || Math.min(width, height) < 2 * cell)) return
  const data = new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength)
  const detected = tiledEdgeDetect({ width, height, data })
  if (cell === undefined) return detected >= 3 ? detected : undefined
  if (detected >= 2 && Math.abs(detected - cell) <= 1) return cell
}

export async function cleanMarkedFile(path: string) {
  const sidecar = sidecarPath(path)
  const mark: PixelArtRequest & Partial<Sidecar> = JSON.parse(readFileSync(sidecar, 'utf8'))
  const bytes = readFileSync(path)
  const original = decodePng(bytes)
  const problems = checkPixelArt(original, mark)
  const grid = originalGrid(original, mark.cell)
  const cell = mark.cell ?? grid
  if (cell === undefined) throw Error('The pixel-art mark needs a cell size.')
  if (!problems.length && grid === undefined) return

  const finished = Array.isArray(mark.steps) && mark.steps.length > 0
  const repairAtNativeSize = finished && cell > 1 && grid === undefined && !problems.some(({ rule }) => rule === 'cell')
  let result = await clean(bytes, { ...mark, cell: repairAtNativeSize ? 1 : cell })
  // Quantization can reveal a replacement PNG's grid. Shrink from the original pixels.
  if (repairAtNativeSize && checkPixelArt(result, mark).some(({ rule }) => rule === 'cell'))
    result = await clean(bytes, mark)

  const updated = checkedMark(bytes, { ...result, scale: cell }, mark)
  writeFileSync(path, encodeCleanPng(result))
  const firstShrink = !finished && result.width < original.width && result.height < original.height
  if (firstShrink || updated.cell !== mark.cell) {
    const record = firstShrink ? { ...updated, steps: [`Cleaned to ${result.width} by ${result.height}`] } : updated
    writeFileSync(sidecar, JSON.stringify(record, null, 2) + '\n')
  }
}
