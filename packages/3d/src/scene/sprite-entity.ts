import {
  trait,
  type QuadOptions,
  type Billboard,
  type Quaternion,
  type Vector3D,
  type TraitDefinition,
} from '@automataframework/core'

/** Positions a sprite in 3D with optional billboard alignment. */
export type Sprite = QuadOptions & {
  position3D: Vector3D
  rotation3D?: Quaternion
  scale?: number
  billboard?: Billboard
  sortingLayer?: string
}

type EntitySprite = Sprite & { picture: string }
/**
 * Adds a sprite in world space to an entity.
 * @param params - Initial field overrides for this trait.
 */
export const sprite3D: TraitDefinition<() => EntitySprite> = trait('sprite3D', (): EntitySprite => ({
  picture: '',
  position3D: { x: 0, y: 0, z: 0 },
}))
