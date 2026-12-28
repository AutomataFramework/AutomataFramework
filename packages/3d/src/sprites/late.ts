import type { Vector3D } from '@automataframework/core'
import type { Batch } from '../geometry/batches.ts'
import type { Placement } from '../surfaces/surfaces.ts'
import { spriteBatch } from './batch.ts'

export type LateDraw = {
  draws: Batch[]
  root: Vector3D
  owner: number | undefined
  layer: number
  order: number
}

export function lateDraws(layers: readonly string[]) {
  const late: LateDraw[] = []
  const roots = new Map<number, Vector3D>()
  function add(placement: Placement, root = placement.position3D, batch?: Batch) {
    const cards = batch && spriteBatch.get(batch)
    const layer = cards?.layer ?? (placement.sortingLayer ? layers.indexOf(placement.sortingLayer) : 0)
    if (layer < 0) throw Error('Unknown sorting layer "' + placement.sortingLayer + '".')
    const draws = batch ? [batch] : []
    late.push({
      draws,
      root,
      owner: placement.owner,
      layer,
      order: cards?.order ?? placement.order ?? 0,
    })
    return draws
  }
  function finish() {
    if (!late.length) return {}
    for (const card of late) {
      if (card.owner === undefined) continue
      const root = roots.get(card.owner) ?? card.root
      roots.set(card.owner, root)
      card.root = root
    }
    return { late: late.filter((card) => card.draws.length) }
  }
  return { add, finish, roots }
}
