import { vec2, vec3, vec4 } from 'three/tsl'
import type { Pair, Triple } from '../shared/records.ts'

// The full film pass leaves four attachment bytes per sample. Each half float
// stores an exact signed 12-bit integer, with one blue nibble beside red or green.
export function packAlbedo(base: Triple) {
  const bytes = base.clamp(0, 1).mul(255).round()
  const blue = vec2(bytes.b.mod(16), bytes.b.div(16).floor())
  return vec4(bytes.rg.mul(16).add(blue).sub(2048), 0, 1)
}

export function unpackAlbedo(sample: Pair) {
  const packed = sample.add(2048)
  const blue = packed.x.mod(16).add(packed.y.mod(16).mul(16))
  return vec3(packed.div(16).floor(), blue).div(255)
}
