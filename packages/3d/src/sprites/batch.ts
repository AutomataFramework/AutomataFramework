import { channels } from '../materials/colour.ts'
import type { InputValue, GpuTexture } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import type { Batch, TextureSource } from '../geometry/batches.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import type { SpriteCommand } from './sprite.ts'
import { glow, type Material } from '../materials/material.ts'

type Card = SpriteCommand & { owner: number; tint: Float32Array }
export type Cards = {
  items: Card[]
  facing?: GpuTexture
  projection: Matrix4
  orthographic?: boolean
  view: Matrix4
  images: ReadonlyMap<string, TextureSource>
  atlas: TextureSource
  normal?: TextureSource | undefined
  material?: Material | undefined
  nearest: boolean
  castsShadow: boolean
  blend: boolean
  layer: number
  order: number
  groundOrder: number
}
export const hasSprites = attachment<object, boolean>()
export const spriteBatch = attachment<Batch, Cards>()

export function spriteInputs(cards: Cards, picture: (source: TextureSource, nearest: boolean) => InputValue) {
  const { view, normal, nearest, material } = cards
  const emission = material ? (material.physical?.emission ?? glow(material)) : 0
  return {
    spriteView: view,
    finish: [material?.physical?.roughness ?? material?.roughness ?? 1, material?.metallic ?? 0],
    emission: channels(material?.emissive ?? '#000000').map((channel) => channel * emission),
    facing: cards.facing!,
    normalMap: cards.items[0]!.card?.image.target ?? picture(normal ?? cards.atlas, nearest),
    normalStrength: normal ? (material?.normalStrength ?? 1) : 0,
  }
}

export function compareSprites(first?: Batch, second?: Batch) {
  const left = first && spriteBatch.get(first)
  const right = second && spriteBatch.get(second)
  return (
    (left?.layer ?? 0) - (right?.layer ?? 0) ||
    (left?.order ?? 0) - (right?.order ?? 0) ||
    (left?.groundOrder ?? 0) - (right?.groundOrder ?? 0)
  )
}
export function joinSprites(previous: Batch | undefined, next: Batch) {
  const left = previous && spriteBatch.get(previous)
  const right = spriteBatch.get(next)
  if (
    !left ||
    !right ||
    previous?.shading !== next.shading ||
    left.projection !== right.projection ||
    left.atlas !== right.atlas ||
    (left.items[0]!.radial && left.layer !== right.layer) ||
    left.material !== right.material ||
    left.items[0]!.sprite.shader !== right.items[0]!.sprite.shader ||
    (left.items[0]!.sprite.params !== right.items[0]!.sprite.params &&
      JSON.stringify(left.items[0]!.sprite.params) !== JSON.stringify(right.items[0]!.sprite.params)) ||
    left.normal !== right.normal ||
    left.nearest !== right.nearest ||
    left.castsShadow !== right.castsShadow ||
    left.blend !== right.blend ||
    (left.blend && (left.layer !== right.layer || left.order !== right.order))
  )
    return false
  left.items.push(...right.items)
  return true
}
