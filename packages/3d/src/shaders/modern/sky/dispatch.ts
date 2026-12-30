import { Fn, instanceIndex, textureStore, uint, uvec2, vec2 } from 'three/tsl'
import type { StorageTexture, Texture } from 'three/webgpu'
import type { Pair, Row } from '../../shared/records.ts'

export function dispatch(output: Texture, shade: (uv: Pair) => Row) {
  const { width, height } = output
  return Fn(() => {
    const index = uint(instanceIndex)
    const pixel = uvec2(index.mod(width), index.div(width))
    textureStore(output as StorageTexture, pixel, shade(vec2(pixel).add(0.5).div(vec2(width, height))))
  })()
    .compute(width * height)
    .setName(output.name)
}
