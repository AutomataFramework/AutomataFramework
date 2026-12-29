import { trait, type SimulationView, type Vector3D } from '@automataframework/core'
import { pose } from '@automataframework/3d/scene'
import type { ClothCollider } from '@automataframework/3d'
import { Matrix4, Vector3 } from 'three/webgpu'

/** A collision surface relative to an object's pose, including a pose driven by attachTo.
 * @param params - Shape and dimensions in local space.
 */
export const clothCollider = trait('clothCollider', (): ClothCollider => ({ shape: 'ball', radius: 0.1 }))

export function resolveCollider(collider: ClothCollider, root?: readonly number[]): ClothCollider {
  if (!root?.length) return collider
  const matrix = new Matrix4().fromArray(root)
  const point = (position?: Vector3D) => new Vector3().copy(position ?? { x: 0, y: 0, z: 0 }).applyMatrix4(matrix)
  const offset3D = point(collider.offset3D)
  if (collider.shape === 'plane')
    return { shape: 'plane', offset3D, normal3D: new Vector3().copy(collider.normal3D).transformDirection(matrix) }
  const radius = collider.radius * matrix.getMaxScaleOnAxis()
  return collider.shape === 'ball'
    ? { shape: 'ball', radius, offset3D }
    : { shape: 'capsule', radius, offset3D, tail3D: point(collider.tail3D) }
}
export function sceneColliders(view: Pick<SimulationView, 'query'>) {
  return Array.from(view.query(clothCollider), (item) =>
    resolveCollider(item.get(clothCollider)!, item.get(pose)?.root),
  )
}
