import type { Vector3D } from '@automataframework/core'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import { figureLayer3D } from './layers.ts'

export const cardLayer = attachment<Geometry, { layer: number; afterFinish: boolean }>()
export const cardOwner = Symbol('figure root')
type Owner = { root: Vector3D; owner: number | undefined; layer: number }
type Group = Owner & { order: number; draws: Batch[] }

export function loadCard(geometry: Geometry, extras: unknown, mesh: boolean) {
  if (!extras || typeof extras !== 'object') return
  const afterFinish = 'automataAfterFinish' in extras && extras.automataAfterFinish
  if (typeof afterFinish !== 'boolean' || (!mesh && afterFinish)) throw Error('Invalid afterFinish on figure part.')
  if (!afterFinish && !('automataCardLayer' in extras)) return
  if (!mesh) throw Error('A splat cloud cannot have a card layer.')
  const layer = figureLayer3D('automataCardLayer' in extras ? extras.automataCardLayer : geometry.layer)
  cardLayer.set(geometry, { layer, afterFinish })
}

// The visibility bit belongs to the whole hairstyle. Only after masking do its
// individual cards get their draw order, independent of garment slots.
export function separateCards(frame: {
  solid: { draws: Batch[] }
  faded: { draws: Batch[] }[]
  raw?: Batch[]
  late?: Group[]
}) {
  const cards: Group[] = []
  let anonymous: Group[] = []
  function flush() {
    cards.push(...anonymous.toSorted((a, b) => a.order - b.order))
    anonymous = []
  }
  function split(draws: (Batch & { [cardOwner]?: Owner })[]) {
    let kept = 0
    for (let index = 0; index < draws.length; index++) {
      const batch = draws[index]!
      const owner = batch[cardOwner]
      const card = owner && cardLayer.get(batch.geometry)
      if (card && owner && 'layer' in batch) {
        batch.layer = card.layer
        if (card.afterFinish) {
          // The shared sorter treats anonymous draws independently, even at equal distances.
          if (anonymous.length && anonymous[0]!.root !== owner.root) flush()
          const group = owner.owner === undefined ? anonymous : cards
          group.push({ ...owner, order: card.layer, draws: [batch] })
          continue
        }
      }
      if (kept !== index) draws[kept] = batch
      kept++
    }
    if (kept < draws.length) draws.length = kept
  }
  split(frame.solid.draws)
  if (frame.raw) split(frame.raw)
  for (const group of frame.faded) split(group.draws)
  if (frame.late) for (const group of frame.late) split(group.draws)
  if (anonymous.length) flush()
  if (!cards.length) return
  frame.faded = frame.faded.filter((group) => group.draws.length)
  const late = frame.late?.filter((group) => group.draws.length) ?? []
  frame.late = late.concat(cards)
}
