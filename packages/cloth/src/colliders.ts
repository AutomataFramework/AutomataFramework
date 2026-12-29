import { length3D, normalize3D, trait, type SimulationView, type Vector3D } from '@automataframework/core'
import { pose, transform } from '@automataframework/3d/scene'
import type { ClothCollider } from '@automataframework/3d'

export { poseBodyColliders } from './components/pose.ts'

/** A collision surface relative to an object's pose, including a pose driven by attachTo.
 * @param params - Shape and dimensions in local space.
 */
export const clothCollider = trait('clothCollider', (): ClothCollider => ({ shape: 'ball', radius: 0.1 }))

export function resolveCollider(collider: ClothCollider, root?: readonly number[]): ClothCollider {
  if (!root?.length) return collider
  const matrix = new Float32Array(root)
  const point = (position: Vector3D = { x: 0, y: 0, z: 0 }) => {
    const { x, y, z } = transform(matrix, position)
    return { x, y, z }
  }
  const offset3D = point(collider.offset3D)
  if (collider.shape === 'plane')
    return { shape: 'plane', offset3D, normal3D: normalize3D(transform(matrix, collider.normal3D, 0)) }
  const scale = (column: number) => length3D({ x: root[column]!, y: root[column + 1]!, z: root[column + 2]! })
  const radius = collider.radius * Math.max(scale(0), scale(4), scale(8))
  return collider.shape === 'ball'
    ? { shape: 'ball', radius, offset3D }
    : { shape: 'capsule', radius, offset3D, tail3D: point(collider.tail3D) }
}
export function sceneColliders(view: Pick<SimulationView, 'query'>) {
  return Array.from(view.query(clothCollider), (item) =>
    resolveCollider(item.get(clothCollider)!, item.get(pose)?.root),
  )
}
