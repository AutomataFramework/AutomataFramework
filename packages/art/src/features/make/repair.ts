import { readFileSync, writeFileSync } from 'node:fs'
import { checkedMark, clean } from '../clean/clean.ts'
import { sidecarPath, type Sidecar } from '../sidecar/sidecar.ts'
import { decodePng, encodeCleanPng } from '../../lib/png.ts'
import { checkPixelArt, type PixelArtMark } from '../../pixels/index.ts'

export async function cleanMarkedFile(path: string) {
  const sidecar = sidecarPath(path)
  const mark: PixelArtMark & Partial<Sidecar> = JSON.parse(readFileSync(sidecar, 'utf8'))
  if (!Number.isFinite(mark.cell)) throw Error('The pixel-art mark needs a cell size.')
  const bytes = readFileSync(path)
  const original = decodePng(bytes)
  const problems = checkPixelArt(original, mark)
  if (!problems.length) return

  // Noise can hide a grid. Only a recorded cleanup makes the cell historical.
  const finished = Array.isArray(mark.steps) && mark.steps.length > 0
  const repairAtNativeSize = finished && mark.cell > 1 && !problems.some(({ rule }) => rule === 'cell')
  let result = await clean(bytes, repairAtNativeSize ? { ...mark, cell: 1 } : mark)
  // Quantization can reveal a replacement PNG's grid. Shrink from the original pixels.
  if (repairAtNativeSize && checkPixelArt(result, mark).some(({ rule }) => rule === 'cell'))
    result = await clean(bytes, mark)

  const updated = checkedMark(bytes, { ...result, scale: mark.cell }, mark)
  writeFileSync(path, encodeCleanPng(result))
  const firstShrink = !finished && result.width < original.width && result.height < original.height
  if (firstShrink || updated.cell !== mark.cell) {
    const record = firstShrink ? { ...updated, steps: [`Cleaned to ${result.width} by ${result.height}`] } : updated
    writeFileSync(sidecar, JSON.stringify(record, null, 2) + '\n')
  }
}
