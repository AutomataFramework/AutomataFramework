import { readFileSync } from 'node:fs'
import { bakeDigest } from '@automataframework/3d/bake'
import { compose, multiply, transform, type Matrix4, type ResolvedScene } from '@automataframework/3d/scene'
import type { Quaternion, Vector3D } from '@automataframework/core'
import { placedMeshes3D } from '../asset-collision/placed.ts'
import { local } from '../asset-settings/local.ts'

type Shape = { shape: string; size3D: Vector3D; position3D?: Vector3D; rotation3D?: Quaternion }
type Object3D = ResolvedScene['objects'][number]

export function boxTriangles(box?: Shape, parent?: Matrix4) {
  const localBox = compose(box?.position3D ?? { x: 0, y: 0, z: 0 }, box?.rotation3D, box?.size3D)
  const matrix = parent ? multiply(parent, localBox) : localBox
  const coordinates: number[] = []
  for (const axis of [0, 1, 2])
    for (const sign of [-1, 1])
      for (const corner of [0, 1, 3, 0, 3, 2]) {
        const point = [sign / 2, (corner & 1 ? 0.5 : -0.5) * sign, corner & 2 ? 0.5 : -0.5]
        const { x, y, z } = transform(matrix, { x: point[axis]!, y: point[(axis + 1) % 3]!, z: point[(axis + 2) % 3]! })
        coordinates.push(x, y, z)
      }
  return [coordinates]
}
export function sceneTriangles(
  cwd: string,
  { id, model, components, world }: Object3D,
  assets: { id: string; path: string }[] = [],
  sources: { path: string; sha256: string }[],
) {
  const shapes = (components?.body3D as { shapes: Shape[] } | undefined)?.shapes
  if (shapes?.length === 1 && shapes[0]?.shape === 'box') return boxTriangles(shapes[0], world)
  const path = assets.find((asset) => asset.id === model)?.path
  if (!path) {
    if (shapes || model) throw Error('Give ' + id + ' a convex model or one box.')
    return boxTriangles(undefined, world)
  }
  if (!/^(?:[\w.-]+\/)*[\w.-]+\.glb$/.test(path) || path.split('/').includes('..')) throw Error('Use a local GLB.')
  const source = 'public/' + path
  const bytes = readFileSync(local(cwd, source))
  if (!sources.some((entry) => entry.path === source)) sources.push({ path: source, sha256: bakeDigest(bytes) })
  const coordinates: number[] = []
  for (const { positions, indices } of placedMeshes3D(bytes))
    for (const index of indices) {
      const { x, y, z } = transform(world, {
        x: positions[index * 3]!,
        y: positions[index * 3 + 1]!,
        z: positions[index * 3 + 2]!,
      })
      coordinates.push(x, y, z)
    }
  return [coordinates]
}
