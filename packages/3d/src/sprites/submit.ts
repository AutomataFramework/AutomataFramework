import { batchFloats, figureOffset } from '../shaders/shared/layout.ts'
import { clamp } from '@automataframework/core'
import type { Batch, TextureSource } from '../geometry/batches.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import { place3D, type DrawLight, type Placement } from '../surfaces/surfaces.ts'
import type { Finish } from '../surfaces/finishes.ts'
import { spriteBatch } from './batch.ts'
import type { SpriteCommand } from './sprite.ts'

export function spriteDraws(images: Map<string, TextureSource>, finishes: Map<string, Finish>) {
  const vertices = new Float32Array(0)
  function picture(id: string) {
    const image = images.get(id)
    if (!image) throw Error('List "' + id + '" as an image in automata.json.')
    return image
  }
  return (
    shape: SpriteCommand,
    placement: Placement,
    index: number,
    layers: readonly string[],
    projection: Matrix4,
    light: DrawLight,
  ) => {
    const id = shape.picture
    const sprite = {
      ...shape.sprite,
      position3D: placement.position3D,
      ...(placement.rotation3D && { rotation3D: placement.rotation3D }),
    }
    const finish = sprite.material ? finishes.get(sprite.material) : undefined
    if (sprite.material && !finish) throw Error('Missing material "' + sprite.material + '".')
    const shading = sprite.shading ?? (finish ? (finish.shading ?? 'lit') : 'unlit')
    const atlas = shape.card?.image ?? picture(id)
    const name = sprite.normalMap ?? finish?.file.maps.normal
    const normal =
      shading === 'lit' ? (shape.card?.normal ?? (name ? picture(name) : images.get(id + '-normal'))) : undefined
    const layer = sprite.sortingLayer ? layers.indexOf(sprite.sortingLayer) : 0
    if (layer < 0) throw Error('Unknown sprite sorting layer "' + sprite.sortingLayer + '".')
    projection = shape.projection ?? projection
    const batch: Batch = { geometry: { vertices }, shading, picture: atlas, uniforms: new Float32Array(batchFloats) }
    if (sprite.material) batch.material = sprite.material
    place3D(batch, { ...sprite, color: sprite.colour ?? '#ffffff' }, projection, light, index + 1)
    const tint = batch.uniforms.slice(figureOffset.tint, figureOffset.owner)
    if (finish) for (const [channel, value] of finish.tint.entries()) tint[channel] = tint[channel]! * value
    if (finish?.file.afterFinish) sprite.cutout = 0
    const blend = sprite.cutout === 0
    const owner = clamp(sprite.owner ?? index + 1, 0, 65535)
    spriteBatch.set(batch, {
      items: [{ ...shape, sprite: { ...sprite, alpha: (sprite.alpha ?? 1) * (finish?.opacity ?? 1) }, owner, tint }],
      projection,
      view: projection,
      images,
      atlas,
      normal,
      material: finish?.file,
      nearest: sprite.filter !== 'linear',
      blend,
      groundOrder: shape.afterGround ? index + 1 : 0,
      layer: shape.card?.layer ?? layer,
      order: sprite.order ?? 0,
      castsShadow: !!sprite.castsShadow && !blend && shading !== 'raw',
    })
    return batch
  }
}
