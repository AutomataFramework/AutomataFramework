import {
  trait,
  type QuadOptions,
  type Billboard,
  type Quaternion3D,
  type Vector3D,
  type TraitDefinition,
} from '@automataframework/core'

export type Sprite3D = QuadOptions & {
  position3D: Vector3D
  rotation3D?: Quaternion3D
  scale?: number
  billboard?: Billboard
  sortingLayer?: string
}

type EntitySprite = Sprite3D & { picture: string }
export const sprite3D: TraitDefinition<() => EntitySprite> = trait('sprite3D', (): EntitySprite => ({
  picture: '',
  position3D: { x: 0, y: 0, z: 0 },
}))

export type SpriteCommand = {
  card?: import('@automataframework/core').StageCard2D
  stageEye?: Vector3D
  projection?: import('../geometry/matrix.ts').Matrix4
  picture: string
  sprite: Sprite3D
  size?: readonly [number, number]
}
