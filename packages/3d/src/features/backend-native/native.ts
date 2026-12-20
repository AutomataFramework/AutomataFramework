import type { GraphicsBackend3D as SurfaceBackend3D } from '../backend/backend.ts'
import type { GraphicsBackend3D, Native3D } from '../backend/index.ts'

export function attachNative3D(backend: SurfaceBackend3D, native: Native3D): GraphicsBackend3D {
  let bytes = 0
  return Object.assign(backend, {
    native: () => native,
    account(change: number) {
      bytes += change
    },
    gpuBytes: () => bytes,
  })
}
