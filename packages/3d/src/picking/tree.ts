import { attachment } from '../geometry/attachment.ts'
import { MeshBVH } from 'three-mesh-bvh'
import { DoubleSide, Ray, Vector3, Matrix3, type Matrix4, type BufferGeometry } from 'three/webgpu'
import type { Ray3D, RayCollision3D } from '../primitives/rays.ts'
import type { Vector3D } from '@automataframework/core'

const trees = attachment<BufferGeometry, MeshBVH>()
const vector = ({ x, y, z }: Vector3D) => new Vector3(x, y, z)
const point = ({ x, y, z }: Vector3) => ({ x, y, z })
export function meshHit(ray: Ray3D, geometry: BufferGeometry, model: Matrix4): RayCollision3D {
  let tree = trees.get(geometry)
  if (!tree) {
    tree = new MeshBVH(geometry, { indirect: true })
    trees.set(geometry, tree)
  }
  const origin = vector(ray.origin3D)
  const local = new Ray(origin.clone(), vector(ray.direction3D).normalize()).applyMatrix4(model.clone().invert())
  const hit = tree.raycastFirst(local, DoubleSide)
  if (!hit?.face) return null
  const position = hit.point.applyMatrix4(model)
  const normal = hit.face.normal.applyNormalMatrix(new Matrix3().getNormalMatrix(model))
  return { position3D: point(position), distance: position.distanceTo(origin), normal3D: point(normal) }
}
