import { boneRowPool3D, type GraphicsBackend3D, type TextureSource3D } from '@automataframework/3d'
export function resources3D(backend: GraphicsBackend3D) {
  let pool: ReturnType<typeof boneRowPool3D> | undefined
  const releases: (() => void)[] = []
  return {
    bones: () => (pool ??= boneRowPool3D(backend)),
    keep<Value>(value: Value, bytes: number, release: (value: Value) => void) {
      if (bytes) backend.account(bytes)
      releases.push(() => {
        release(value)
        if (bytes) backend.account(-bytes)
      })
      return value
    },
    close() {
      pool?.close()
      while (releases.length) releases.pop()!()
    },
  }
}
export type Resources3D = ReturnType<typeof resources3D>
export type Pixels3D = TextureSource3D | { offsets: Float32Array<ArrayBuffer> }
export const white3D = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) }
export const still3D = { offsets: new Float32Array(4) }
export function targetTextures3D(device: GPUDevice, targets: Resources3D, width: number, height: number) {
  return function target(format: GPUTextureFormat) {
    const size = width * height * (format === 'r16uint' ? 2 : format === 'rgba16float' ? 8 : 4)
    const usage =
      GPUTextureUsage.RENDER_ATTACHMENT |
      GPUTextureUsage.TEXTURE_BINDING |
      (format === 'depth24plus' ? 0 : GPUTextureUsage.COPY_SRC)
    return targets.keep(device.createTexture({ size: [width, height], format, usage }), size, (value) =>
      value.destroy(),
    )
  }
}
declare const GPUTextureUsage: Record<'TEXTURE_BINDING' | 'COPY_DST' | 'RENDER_ATTACHMENT' | 'COPY_SRC', number>
