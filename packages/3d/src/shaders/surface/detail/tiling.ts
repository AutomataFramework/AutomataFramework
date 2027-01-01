import { Fn, int, mix, smoothstep, uint, vec2 } from 'three/tsl'
import { cellNoise } from '../../shared/hash.ts'
import type { Pair, Row } from '../../shared/records.ts'

export function brokenTiling(uv: Pair, sample: (at: Pair) => Row) {
  return Fn(() => {
    const cell = uv.floor().toVar()
    const weight = smoothstep(vec2(0.25), vec2(0.75), uv.fract())
    function tile(x: number, y: number) {
      const index = cell.add(vec2(x, y))
      const seed = uint(int(index.x))
        .mul(uint(1597334677))
        .bitXor(uint(int(index.y)).mul(uint(3812015801)))
      const noise = (salt: number) => cellNoise(seed, uint(salt))
      const turn = noise(0).mul(4).floor()
      const quarter = vec2(uv.y.negate(), uv.x)
      const rotated = turn.mod(2).equal(1).select(quarter, uv)
      return sample(
        turn
          .greaterThanEqual(2)
          .select(rotated.negate(), rotated)
          .add(vec2(noise(1), noise(2))),
      )
    }
    const row = (y: number) => mix(tile(0, y), tile(1, y), weight.x)
    return mix(row(0), row(1), weight.y)
  })()
}
