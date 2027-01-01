import { pickingDepth } from '../render-graph/order/owners.ts'
import { Matrix4, Vector3 } from 'three/webgpu'
import { distance3D, subtract3D, normalize3D, type Entity } from '@automataframework/core'
import { unpackDepth, unpackOwner, type RenderOwner } from '@automataframework/core/render'
import type { FrameView3D } from '../render-graph/types.ts'
import { spriteBatch } from '../sprites/batch.ts'
import { meshRays } from './meshes.ts'
import { quadHit } from './quads.ts'
import type { MeshView } from './editor.ts'

export function pickingView(owner: RenderOwner, { draws, camera, width, height }: FrameView3D): MeshView {
  const inverse = new Matrix4().fromArray(draws.projection).invert()
  const originalDepth = pickingDepth.get(draws)
  const mesh = meshRays(draws, inverse)
  const cards = [...(draws.raw ?? []), ...draws.faded.flatMap((group) => group.draws)].flatMap(
    (batch) => spriteBatch.get(batch) ?? [],
  )
  const entities = new Map<number, Entity>()
  for (const batch of draws.solid.draws) {
    for (const item of spriteBatch.get(batch)?.items ?? [])
      if (item.entity !== undefined) entities.set(item.owner, item.entity)
  }
  function position(x: number, y: number, depth: number) {
    const point = new Vector3(2 * x - 1, 1 - 2 * y, depth).applyMatrix4(inverse)
    return { x: point.x, y: point.y, z: point.z }
  }
  function line(x: number, y: number) {
    const origin3D = camera.projection.type === 'orthographic' ? position(x, y, 0) : camera.position3D
    const end = position(x, y, 1)
    return { origin3D, direction3D: normalize3D(subtract3D(end, origin3D)), end }
  }
  return {
    mesh,
    ground(x, y, query) {
      const { origin3D, end } = line(x, y)
      const hit = query.sight(origin3D, end)
      if (hit) return { layer: 'ground', id: hit.body, position3D: hit.position3D, entity: undefined }
    },
    async object(x, y) {
      const pixel = { x: Math.floor(x * width), y: Math.floor(y * height) }
      const [labels, depth] = await Promise.all([
        owner.read(owner.targets.get('owner'), pixel),
        owner.read(originalDepth ?? owner.targets.get('depth'), pixel),
      ])
      const ray = line(x, y)
      const result = mesh.originalHit(ray, unpackOwner(labels!)[0]!)
      let id = result.id
      if (id === 65535) id = 0
      let entity = entities.get(id)
      const surface = position(x, y, unpackDepth(depth!)[0]!)
      const { hit } = result
      let position3D =
        hit && (result.original || distance3D(hit.position3D, surface) < 0.001) ? hit.position3D : surface
      let distance = distance3D(ray.origin3D, position3D)
      for (const group of cards)
        for (const item of group.items) {
          const quad = quadHit(ray, camera, group, item)
          if (!quad || quad.distance >= distance) continue
          distance = quad.distance
          position3D = quad.position3D
          id = item.owner
          entity = item.entity
        }
      if (id) return { layer: 'object', id: String(id), entity, position3D }
    },
  }
}
