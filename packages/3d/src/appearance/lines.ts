import { clamp } from '@automataframework/core'
import type { LookSettings, PassSettings } from './types.ts'

type LineFrame = { readonly lines: number; readonly milliseconds: number }
type Grid = Pick<LookSettings, 'gridLines'>
type Scale = Pick<PassSettings, 'lineScale' | 'lineDistance'>

function count(grid: Grid, scale: number, height: number, step = 2) {
  if (!grid.gridLines || height < step) return 0
  return step * clamp(Math.round((grid.gridLines * scale) / step), 1, Math.floor(height / step))
}

export function mostLines(look: Grid, { lineScale, lineDistance }: Scale, outputHeight: number) {
  return count(look, lineScale * Math.max(1, lineDistance?.farScale ?? 1), outputHeight, lineDistance?.step)
}

// Keep the unused time when a whole step costs more than one frame.
export function lineClock({ lineDistance }: Scale, previous: LineFrame, lines: number, milliseconds: number) {
  const rate = lineDistance?.maxRate ?? 2
  const step = lineDistance?.step ?? 2
  const elapsed = milliseconds - previous.milliseconds
  const spent = Math.abs(lines - previous.lines)
  const limited =
    rate && previous.lines && lines && spent === step * Math.floor((Math.floor(elapsed / 25) * rate) / step)
  const remaining = limited ? elapsed - (25 * spent) / rate : elapsed % 25
  return { lines, milliseconds: milliseconds - remaining }
}

export function renderLines(
  look: Grid,
  { lineScale, lineDistance }: Scale,
  distance: number,
  outputHeight: number,
  previous: LineFrame,
  milliseconds: number,
) {
  let scale = lineScale
  if (lineDistance) {
    const { near, far, farScale } = lineDistance
    const share = clamp((distance - near) / (far - near), 0, 1)
    scale *= 1 + (farScale - 1) * share * share * (3 - 2 * share)
  }
  const step = lineDistance?.step ?? 2
  const rate = lineDistance?.maxRate ?? 2
  const wanted = count(look, scale, outputHeight, step)
  if (!previous.lines || !wanted || !rate) return wanted
  const start = step * Math.max(1, Math.round(previous.lines / step))
  const ticks = Math.max(0, Math.floor((milliseconds - previous.milliseconds) / 25))
  const limit = step * Math.floor((rate * ticks) / step)
  return Math.min(start + clamp(wanted - start, -limit, limit), step * Math.floor(outputHeight / step))
}
