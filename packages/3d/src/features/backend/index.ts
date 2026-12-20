export type { Targets3D, GeometryDescription3D, TextureSource3D, Texture3D, LookUniforms3D } from './backend.ts'
import type { GraphicsBackend3D as Base } from './backend.ts'
export type Native3D =
  { kind: 'webgpu'; device: GPUDevice; context: GPUCanvasContext } | { kind: 'webgl2'; gl: WebGL2RenderingContext }
export type GraphicsBackend3D = Base & {
  native(): Native3D
  account(bytes: number): void
  gpuBytes(): number
}
