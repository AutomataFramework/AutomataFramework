import type { Vector3D } from '@automataframework/core'
import type { Sprite } from '../scene/sprite-entity.ts'

export type SpriteCommand = {
  entity?: import('@automataframework/core').Entity
  afterGround?: boolean
  card?: import('@automataframework/core').StageCard2D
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
