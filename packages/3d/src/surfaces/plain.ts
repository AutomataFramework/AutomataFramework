import { figureOffset, plainOffset, batchFloats } from '../shaders/shared/layout.ts'
import type { Batch3D, Program3D } from '../geometry/batches.ts'
import type { BatchStore3D } from '../geometry/batches.ts'
import type { BuiltScene3D } from '../built-scene/types.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import type { Vector3D } from '@automataframework/core'
// One built-scene program per backend, shared by looks and quality tiers.
const scenePrograms = Symbol('scenePrograms')

export function plainMeshes3D() {
  let backend: BatchStore3D
  const built: Batch3D[] = []
  let opacity: BuiltScene3D['opacity']
  return {
    open(graphics: BatchStore3D, scene: BuiltScene3D | null) {
      backend = graphics
      opacity = scene?.opacity
      if (!scene?.meshes.length) return
      let program = (backend as { [scenePrograms]?: Program3D })[scenePrograms]
      if (!program) {
        program = { pass: 'scene' }
        Object.defineProperty(backend, scenePrograms, { value: program, configurable: true })
      }
      for (const { positions, normals, owner, material, lightmapRegion } of scene.meshes) {
        const vertices = new Float32Array((positions.length / 3) * 11)
        for (let i = 0; i < positions.length / 3; i++) {
          vertices.set(positions.subarray(i * 3, i * 3 + 3), i * 11)
          vertices.set(normals.subarray(i * 3, i * 3 + 3), i * 11 + 3)
        }
        const uniforms = new Float32Array(batchFloats)
        uniforms.set(
          material === 'wood' ? [0.75, 0.55, 0.38] : material === 'iron' ? [0.48, 0.55, 0.61] : [0.88, 0.85, 0.79],
          plainOffset.tint,
        )
        uniforms[plainOffset.open] = Number(!!lightmapRegion)
        uniforms[figureOffset.owner] = owner
        const geometry = backend.createGeometry({ program, vertices, live: {} })
        backend.account(vertices.byteLength)
        built.push({ geometry, uniforms })
      }
    },
    draw(projection: Matrix4, position3D: Vector3D) {
      for (const { uniforms } of built) {
        uniforms.set(projection)
        uniforms.set([position3D.x, position3D.y, position3D.z], plainOffset.eye)
        uniforms[plainOffset.opacity] = opacity?.(uniforms[figureOffset.owner]!) ?? 1
      }
      return built
    },
    close() {
      for (const { geometry } of built) {
        geometry.live?.release?.()
        backend.account(-geometry.vertices.byteLength)
      }
      built.length = 0
      opacity = undefined
    },
  }
}
