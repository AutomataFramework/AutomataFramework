import { nativePool3D, type BoneRowPool3D } from '../bone-rows/pool.ts'
import type { GraphicsBackend3D as SurfaceBackend3D } from '../backend/backend.ts'
import type { GraphicsBackend3D, Native3D } from '../backend/index.ts'

export function attachNative3D(
  create: (pool: BoneRowPool3D, account: (bytes: number) => void) => SurfaceBackend3D,
  native: Native3D,
): GraphicsBackend3D {
  let bytes = 0
  const account = (change: number) => backend.account(change)
  const pool = nativePool3D(native, account)
  const backend: GraphicsBackend3D = Object.assign(create(pool, account), {
    native: () => native,
    account(change: number) {
      bytes += change
    },
    gpuBytes: () => bytes,
  })
  return backend
}
