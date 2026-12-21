import { resources3D, type TextureSource3D } from '@automataframework/3d'
export { resources3D }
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
