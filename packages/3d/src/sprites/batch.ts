import { quadGeometry } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import type { Batch3D } from '../geometry/batches.ts'
import type { Vector3D } from '@automataframework/core'

export type Card = { position3D: Vector3D; width: number; height: number; owner: number; tint: Float32Array }
export const spriteBatch = attachment<Batch3D, Card[]>()

export function cardsGeometry(cards: Card[]) {
  const geometry = quadGeometry(cards.length)
  geometry.instanceCount = cards.length
  const { centre, axes, tint, region, cutout } = geometry.attributes
  for (const [index, card] of cards.entries()) {
    const { x, y, z } = card.position3D
    centre!.setXYZ(index, x, y, z)
    axes!.setXYZW(index, card.width / 2, card.height / 2, 0, 0)
    tint!.setXYZW(index, card.tint[0]!, card.tint[1]!, card.tint[2]!, card.owner)
    region!.setXY(index, 0, 1)
    cutout!.setX(index, 0.5)
  }
  return geometry
}
