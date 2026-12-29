import type { BoneRows, ClothCollider, SecondaryFigure } from '@automataframework/3d'
import { length3D } from '@automataframework/core'

export function poseBodyColliders(figure: SecondaryFigure, bones: BoneRows): ClothCollider[] {
  return (figure.bodyColliders ?? []).map(({ joint, offset3D, tail3D, radius }) => {
    const at = joint * 12
    const scale = (column: number) =>
      length3D({ x: bones[at + column]!, y: bones[at + column + 4]!, z: bones[at + column + 8]! })
    function point([x, y, z]: [number, number, number]) {
      const row = (i: number) => bones[i]! * x + bones[i + 1]! * y + bones[i + 2]! * z + bones[i + 3]!
      return { x: row(at), y: row(at + 4), z: row(at + 8) }
    }
    return {
      shape: 'capsule',
      offset3D: point(offset3D),
      tail3D: point(tail3D),
      radius: radius * Math.max(scale(0), scale(1), scale(2)),
    }
  })
}

export const sheetColliderLimit = 16
export function sheetColliders(figure: SecondaryFigure, bones: BoneRows, objects: readonly ClothCollider[]) {
  return objects
    .concat(
      figure.colliders.filter((surface) => !surface.hairOnly),
      poseBodyColliders(figure, bones),
    )
    .slice(0, sheetColliderLimit)
}
