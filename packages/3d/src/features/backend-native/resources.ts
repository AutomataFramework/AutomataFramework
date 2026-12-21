import { boneRowPool3D } from '../bone-rows/pool.ts'
import { keeper3D } from '../bone-rows/lifetime.ts'
import type { GraphicsBackend3D } from '../backend/index.ts'

export function resources3D(backend: GraphicsBackend3D) {
  let pool: ReturnType<typeof boneRowPool3D> | undefined
  const resources = keeper3D((change) => backend.account(change))
  return {
    bones: () => (pool ??= boneRowPool3D(backend)),
    keep: resources.keep,
    close() {
      pool?.close()
      resources.close()
    },
  }
}
