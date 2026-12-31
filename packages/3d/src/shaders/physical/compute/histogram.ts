import {
  Fn,
  Loop,
  atomicAdd,
  float,
  floatBitsToUint,
  instanceIndex,
  int,
  storage,
  texture,
  uint,
  vec2,
} from 'three/tsl'
import type { BufferAttribute, Texture, TextureNode } from 'three/webgpu'
import { downsample, exposure, logLight } from '../../film/meter/bloom.ts'

// Count the unfiltered first bloom level. Resolution runs in a separate dispatch so all bins are complete.
export function countLight(image: Texture | TextureNode, bins: BufferAttribute, width: number, height: number) {
  const counts = storage(bins, 'uint').toAtomic()
  const source = 'isTexture' in image ? texture(image) : image
  return Fn(() => {
    const index = int(instanceIndex)
    const uv = vec2(float(index.mod(width)), float(index.div(width)))
      .add(0.5)
      .div(vec2(width, height))
    const bin = logLight(downsample(source, uv)).add(12).mul(4).clamp(0, 63)
    atomicAdd(counts.element(uint(bin)), uint(1))
  })()
    .compute(width * height)
    .setName('modern histogram')
}
export function resolveLight(bins: BufferAttribute) {
  const counts = storage(bins, 'uint')
  return Fn(() => {
    const total = float(0).toVar(),
      count = float(0).toVar()
    Loop(64, ({ i }) => {
      const samples = float(counts.element(i))
      total.addAssign(samples.mul(float(i).add(0.5).mul(0.25).sub(12)))
      count.addAssign(samples)
    })
    counts.element(64).assign(uint(floatBitsToUint(exposure(total.div(count.max(1)))) as never))
  })()
    .compute(1)
    .setName('modern histogram exposure')
}
