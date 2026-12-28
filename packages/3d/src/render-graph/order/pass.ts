import { distance3D, type Vector3D } from '@automataframework/core'
import { compareSprites } from '../../sprites/batch.ts'
import type { DrawList, FrameTargets } from '../../draw/list.ts'

export function fadePass3D(targets: Pick<FrameTargets, 'drawFaded'>, objects: DrawList['faded']) {
  if (objects.length)
    targets.drawFaded(
      objects.toSorted(
        (first, second) =>
          compareSprites(first.draws[0], second.draws[0]) ||
          second.distance - first.distance ||
          first.owner - second.owner,
      ),
    )
}

export function postSolid3D(after?: (targets: FrameTargets, frame: DrawList) => void) {
  return (targets: FrameTargets, frame: DrawList) => {
    fadePass3D(targets, frame.faded)
    after?.(targets, frame)
  }
}

export function orderedCards(cards: NonNullable<DrawList['late']>, eye: Vector3D) {
  const groups = new Map<number, number>()
  const ordered = cards.map((card, index) => {
    const { owner } = card
    if (owner !== undefined && !groups.has(owner)) groups.set(owner, index)
    return { card, distance: distance3D(eye, card.root), group: owner === undefined ? index : groups.get(owner)! }
  })
  ordered.sort(
    (a, b) =>
      a.card.layer - b.card.layer || b.distance - a.distance || a.group - b.group || a.card.order - b.card.order,
  )
  return ordered.flatMap(({ card }) => card.draws)
}
