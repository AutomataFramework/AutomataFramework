import type { Vector3D } from '@automataframework/core'
import type { Sprite } from '../scene/sprite-entity.ts'

export type SpriteCommand = {
  entity?: import('@automataframework/core').Entity
  card?: import('@automataframework/core').StageCard2D
  stageEye?: Vector3D
  projection?: import('../geometry/matrix.ts').Matrix4
  picture: string
  sprite: Sprite
  size?: readonly [number, number]
}
