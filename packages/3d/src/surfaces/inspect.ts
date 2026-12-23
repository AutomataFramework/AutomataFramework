import type { Geometry3D, SurfaceFrame3D } from '../gpu/backend.ts'
import type { GraphicsBackend3D } from '../gpu/index.ts'

// Software WebGL can spend longer dispatching thousands of four-vertex instances than shading them.
// Keep the strip's two triangles in the same order and supply their corners as vertex attributes.
const corners = Object.freeze([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])

export function inspectionSplats3D(backend: GraphicsBackend3D) {
  const batches = new Map<Geometry3D, Geometry3D>()
  function prepare(geometry: Geometry3D) {
    const cached = batches.get(geometry)
    if (cached) return cached
    const { program, vertices, skin } = geometry
    if (geometry.live || program?.pass !== 'splat' || !skin) return geometry
    const count = vertices.length / 16
    const points = new Float32Array(count * 6 * 18)
    const poses = new Float32Array(count * 6 * 8)
    for (let index = 0; index < count; index++) {
      const point = vertices.subarray(index * 16, index * 16 + 16)
      const pose = skin.subarray(index * 8, index * 8 + 8)
      for (let corner = 0; corner < 6; corner++) {
        const vertex = index * 6 + corner
        points.set(point, vertex * 18)
        points[vertex * 18 + 16] = corners[corner * 2]!
        points[vertex * 18 + 17] = corners[corner * 2 + 1]!
        poses.set(pose, vertex * 8)
      }
    }
    const batch = backend.createGeometry({ vertices: points, skin: poses, program, splatTriangles: true, live: {} })
    backend.account(points.byteLength + poses.byteLength)
    batches.set(geometry, batch)
    return batch
  }
  function drawSurfaces(frame: SurfaceFrame3D) {
    const draws = frame.draws.map((draw) => ({ ...draw, geometry: prepare(draw.geometry) }))
    backend.drawSurfaces({ ...frame, draws })
  }
  return {
    graphics: backend.name === 'webgl2' ? { ...backend, drawSurfaces } : backend,
    close() {
      for (const batch of batches.values()) {
        batch.live?.release?.()
        backend.account(-batch.vertices.byteLength - batch.skin!.byteLength)
      }
      batches.clear()
    },
  }
}
