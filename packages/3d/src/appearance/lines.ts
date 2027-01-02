import { clamp } from '@automataframework/core'
import type { LookSettings, PassSettings } from './types.ts'

type LineFrame = { readonly lines: number; readonly milliseconds: number }
type Grid = Pick<LookSettings, 'gridLines'>
type Scale = Pick<PassSettings, 'lineScale' | 'lineDistance'>

function lineStep(step = 2) {
  return Number.isFinite(step) && step >= 1 ? Math.floor(step) : 2
}

function lineRate(rate = 2) {
  return Number.isFinite(rate) && rate >= 0 ? rate : 2
}

function travel(elapsed: number, step: number, rate: number) {
  const ticks = Math.floor(elapsed / 25)
  return ticks === 0 ? 0 : step * Math.floor((ticks * rate) / step)
}

function count({ gridLines = 0 }: Grid, scale: number, height: number, step: number) {
  if (!Number.isFinite(gridLines) || gridLines <= 0 || !Number.isFinite(height) || height < step) return 0
  const scaled = gridLines * (Number.isFinite(scale) ? scale : 1)
  return step * clamp(Math.round(scaled / step), 1, Math.floor(height / step))
}

export function mostLines(look: Grid, { lineScale, lineDistance }: Scale, outputHeight: number) {
  const scale = lineScale * Math.max(1, lineDistance?.farScale ?? 1)
  return count(look, scale, outputHeight, lineStep(lineDistance?.step))
}

// Keep the unused time when a whole step costs more than one frame.
export function lineClock({ lineDistance }: Scale, previous: LineFrame, lines: number, milliseconds: number) {
  if (!Number.isFinite(milliseconds))
    return { lines, milliseconds: Number.isFinite(previous.milliseconds) ? previous.milliseconds : 0 }
  const elapsed = Math.max(0, milliseconds - previous.milliseconds)
  if (!Number.isFinite(elapsed)) return { lines, milliseconds }
  const rate = lineRate(lineDistance?.maxRate)
  const step = lineStep(lineDistance?.step)
  const spent = Math.abs(lines - previous.lines)
  const limited = rate && previous.lines && lines && spent === travel(elapsed, step, rate)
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
  if (lineDistance && Number.isFinite(distance)) {
    const { near, far, farScale } = lineDistance
    const share = clamp((distance - near) / (far - near), 0, 1)
    scale *= 1 + (farScale - 1) * share * share * (3 - 2 * share)
  }
  const step = lineStep(lineDistance?.step)
  const rate = lineRate(lineDistance?.maxRate)
  const wanted = count(look, scale, outputHeight, step)
  if (!Number.isFinite(previous.lines) || !previous.lines || !wanted || !rate) return wanted
  const start = step * Math.max(1, Math.round(previous.lines / step))
  const elapsed = milliseconds - previous.milliseconds
  const limit = Number.isFinite(elapsed) ? travel(Math.max(0, elapsed), step, rate) : 0
  return Math.min(start + clamp(wanted - start, -limit, limit), step * Math.floor(outputHeight / step))
}
