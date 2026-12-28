import { clamp } from '@automataframework/core'
import type { LookSettings, PassSettings } from './types.ts'

type Grid = Pick<LookSettings, 'gridLines'>
type Scale = Pick<PassSettings, 'lineScale' | 'lineDistance'>

function count(grid: Grid, scale: number, height: number) {
  if (!grid.gridLines || height < 2) return 0
  return 2 * clamp(Math.round((grid.gridLines * scale) / 2), 1, Math.floor(height / 2))
}

export function mostLines(look: Grid, { lineScale, lineDistance }: Scale, outputHeight: number) {
  return count(look, lineScale * Math.max(1, lineDistance?.farScale ?? 1), outputHeight)
}

export function renderLines(
  look: Grid,
  { lineScale, lineDistance }: Scale,
  distance: number,
  outputHeight: number,
  previous: { readonly lines: number; readonly milliseconds: number },
  milliseconds: number,
) {
  let scale = lineScale
  if (lineDistance) {
    const { near, far, farScale } = lineDistance
    const share = clamp((distance - near) / (far - near), 0, 1)
    scale *= 1 + (farScale - 1) * share * share * (3 - 2 * share)
  }
  const wanted = count(look, scale, outputHeight)
  if (!previous.lines || !wanted) return wanted
  const delta = wanted - previous.lines
  const limit = 2 * Math.max(0, Math.floor((milliseconds - previous.milliseconds) / 25))
  const change = Math.abs(delta) < 2 ? 0 : clamp(delta, -limit, limit)
  return Math.min(previous.lines + change, 2 * Math.floor(outputHeight / 2))
}
