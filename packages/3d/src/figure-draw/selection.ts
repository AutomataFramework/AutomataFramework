import type { Geometry } from '../geometry/batches.ts'
import { derived } from '../geometry/lifetime.ts'
import type { PreparedFigure } from './overlays/overlays.ts'
import { capRegion, visibility } from './parts/mask.ts'
import { preparedLevels } from './splats/levels.ts'

export function selectedParts(figure: PreparedFigure, regions?: Uint32Array, loose = false) {
  const { parts } = figure
  if (!regions)
    return parts.some((part) => capRegion(part) !== undefined)
      ? parts.filter((part) => capRegion(part) === undefined)
      : parts
  const selections = (figure.selections ??= new WeakMap())
  let cache = selections.get(regions)
  if (!cache) selections.set(regions, (cache = new WeakMap()))
  const selected = (region: number) => (regions[region >>> 5]! >>> (region & 31)) & 1
  const shown: Geometry[] = []
  for (const part of parts) {
    const cap = capRegion(part)
    if (cap !== undefined) {
      if (!loose && !selected(cap)) shown.push(part)
      continue
    }
    if (!part.regions) {
      if (!loose) shown.push(part)
      continue
    }
    const previous = cache.get(part.vertices)
    if (previous) {
      shown.push(previous)
      continue
    }
    const view: Geometry = Object.create(part)
    const levels = preparedLevels.get(part)
    if (levels)
      preparedLevels.set(
        view,
        levels.filter(({ region }) => selected(region)),
      )
    const current = visibility.get(part)
    const bytes = part.regions.map((region, index) => (selected(region) && current?.bytes[index] !== 0 ? 1 : 0))
    if (!bytes.some(Boolean)) continue
    view.vertices = derived(part.vertices, part.vertices.subarray())
    view.live = derived(part.vertices, {})
    const discard = bytes.some((value, index) => index % 3 !== 0 && value !== bytes[index - 1])
    visibility.set(view, { bytes, discard })
    cache.set(part.vertices, view)
    shown.push(view)
  }
  return shown
}
