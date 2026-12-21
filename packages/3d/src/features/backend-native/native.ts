import { nativePool3D, type BoneRowPool3D } from '../bone-rows/pool.ts'
import type { GraphicsBackend3D as SurfaceBackend3D } from '../backend/backend.ts'
import type { GraphicsBackend3D, Native3D } from '../backend/index.ts'

export function attachNative3D(create: (pool: BoneRowPool3D) => SurfaceBackend3D, native: Native3D): GraphicsBackend3D {
  let bytes = 0
  const pool = nativePool3D(native, (change) => backend.account(change))
  const backend: GraphicsBackend3D = Object.assign(create(pool), {
    native: () => native,
    account(change: number) {
      bytes += change
    },
    gpuBytes: () => bytes,
  })
  return backend
}
