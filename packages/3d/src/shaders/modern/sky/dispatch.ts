import { Fn, instanceIndex, textureStore, uint, uvec2, vec2 } from 'three/tsl'
import type { StorageTextureNode } from 'three/webgpu'
import type { Pair, Row } from '../../shared/records.ts'

export function dispatch(output: StorageTextureNode, shade: (uv: Pair) => Row) {
  const { width, height, name } = output.value
  return Fn(() => {
    const index = uint(instanceIndex)
    const pixel = uvec2(index.mod(width), index.div(width))
    textureStore(output, pixel, shade(vec2(pixel).add(0.5).div(vec2(width, height))))
  })()
    .compute(width * height)
    .setName(name)
}
