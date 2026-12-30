import type { Vector3D } from '@automataframework/core'
import type { Sprite } from '../scene/sprite-entity.ts'

export type SpriteCommand = {
  entity?: import('@automataframework/core').Entity
  afterGround?: boolean
  card?: Pick<import('@automataframework/core').StageCard2D, 'image' | 'normal' | 'layer'>
  radial?: {
    strip: import('@automataframework/core').RenderType<'texture'>
    settings: Float32Array
    filter: readonly number[]
  }
  stageEye?: Vector3D
  projection?: import('../geometry/matrix.ts').Matrix4
  picture: string
  sprite: Sprite
  size?: readonly [number, number]
}

export type SpritePicture = string | import('@automataframework/core').RenderType<'renderTexture'>

export function spriteCommand(source: SpritePicture, sprite: Sprite): SpriteCommand {
  if (typeof source === 'string') return { picture: source, sprite: { ...sprite } }
  const { name, width, height, texture } = source
  const image = { width, height, bytes: new Uint8Array(0), target: texture }
  return { picture: name, sprite: { ...sprite }, card: { image } }
}
