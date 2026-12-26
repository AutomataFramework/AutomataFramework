import type { CardFrame2D, Renderer } from '@automataframework/core'
import { ShapeUtils, Vector2 } from 'three/webgpu'
import { queue } from '../../draw/commands.ts'
import { meshVertices3D } from '../../surfaces/mesh.ts'
import { dispose3D, own3D, type Lifetime3D } from '../../geometry/lifetime.ts'

type Blocker = NonNullable<CardFrame2D['occluders']>[number]

function geometry({ polygon }: Blocker, lifetime: Lifetime3D) {
  const corners = polygon.map(({ x, y }) => new Vector2(x, -y))
  const triangles = ShapeUtils.triangulateShape(corners, [])
  const positions = new Float32Array(corners.flatMap(({ x, y }) => [x, y, 0]))
  const vertices = meshVertices3D({
    positions,
    normals: new Float32Array(positions.length),
    indices: new Uint32Array(triangles.flat()),
  })
  return own3D(lifetime, vertices)
}

export function shadowShapes(renderer: Renderer) {
  const shapes = new Map<Blocker['polygon'], { mesh: ReturnType<typeof geometry>; lifetime: Lifetime3D }>()
  return (occluders: CardFrame2D['occluders'] = []) => {
    if (!occluders.length && !shapes.size) return
    const active = new Set(occluders.map((item) => item.polygon))
    for (const [polygon, shape] of shapes) {
      if (active.has(polygon)) continue
      dispose3D(shape.lifetime)
      shapes.delete(polygon)
    }
    for (const item of occluders) {
      const { polygon, position3D, rotation, scale } = item
      let shape = shapes.get(polygon)
      if (!shape) {
        const lifetime: Lifetime3D = new Set()
        shape = { mesh: geometry(item, lifetime), lifetime }
        shapes.set(polygon, shape)
      }
      if (shape.mesh.length)
        queue(
          renderer,
          { parts: [{ vertices: shape.mesh, shadowOnly: item.oneWay ? 'front' : 'both' }] },
          {
            position3D,
            rotation3D: { x: 0, y: 0, z: -Math.sin(rotation / 2), w: Math.cos(rotation / 2) },
            scale3D: { x: scale, y: scale, z: 1 },
          },
        )
    }
  }
}
