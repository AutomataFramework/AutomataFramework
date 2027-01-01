import type { TextureNode } from 'three/webgpu'
import { Fn, dFdx, dFdy, int, mix, smoothstep, uint, vec2, vec4 } from 'three/tsl'
import { cellNoise } from '../../shared/hash.ts'
import type { Pair, Row } from '../../shared/records.ts'

export function brokenTiling(uv: Pair, sample: (at: Pair, dx: Pair, dy: Pair) => Row, normalMap = false) {
  return Fn(() => {
    const dx = dFdx(uv)
    const dy = dFdy(uv)
    const cell = uv.floor().toVar()
    const weight = smoothstep(vec2(0.25), vec2(0.75), uv.fract())
    function tile(x: number, y: number) {
      const index = cell.add(vec2(x, y))
      const seed = uint(int(index.x))
        .mul(uint(1597334677))
        .bitXor(uint(int(index.y)).mul(uint(3812015801)))
      const noise = (salt: number) => cellNoise(seed, uint(salt))
      const turn = noise(0).mul(4).floor()
      function rotate(value: Pair, inverse = false) {
        const quarter = vec2(value.y.negate(), value.x)
        const rotated = turn
          .mod(2)
          .equal(1)
          .select(inverse ? quarter.negate() : quarter, value)
        return turn.greaterThanEqual(2).select(rotated.negate(), rotated)
      }
      const at = rotate(uv).add(vec2(noise(1), noise(2)))
      const texel = sample(at, rotate(dx), rotate(dy))
      return normalMap ? vec4(rotate(texel.xy, true), texel.zw) : texel
    }
    const row = (y: number) => mix(tile(0, y), tile(1, y), weight.x)
    return mix(row(0), row(1), weight.y)
  })()
}

export function sampleMap(map: TextureNode, uv: Pair, broken: boolean, normalMap: boolean) {
  function sample(at: Pair, dx?: Pair, dy?: Pair) {
    const texel = dx && dy ? map.sample(at).grad(dx, dy) : map.sample(at)
    return normalMap ? vec4(texel.xyz.mul(255).sub(128).div(127), 1) : texel
  }
  return broken ? brokenTiling(uv, sample, normalMap) : sample(uv)
}
