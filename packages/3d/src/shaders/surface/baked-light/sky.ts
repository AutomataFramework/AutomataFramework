import type { ShaderContext } from '@automataframework/core/render'
import { mix, normalize, varying, vec2, vec3 } from 'three/tsl'
import { sceneRows } from '../../shared/layout.ts'
import { rows, type Rows, type Triple } from '../../shared/records.ts'

export const bakedSkyInput = { name: 'bakedSky', type: 'vec4', length: 3, feature: 'BAKED_SKY' } as const

// Decode before interpolation. Two neighbours can lie on opposite sides of the octahedral seam.
export function bakedSkyLight(context: ShaderContext, sample: Triple, draw?: Rows) {
  if (!context.choice.features.includes(bakedSkyInput.feature)) return
  const sky = draw ?? rows(context.input, bakedSkyInput.name)
  const top = sky(draw ? sceneRows.skyTop.index : 0).rgb
  const horizon = sky(draw ? sceneRows.skyHorizon.index : 1).rgb
  const ground = sky(draw ? sceneRows.skyGround.index : 2).rgb
  const encoded = sample.yz
  const z = encoded.x.abs().add(encoded.y.abs()).oneMinus()
  const signs = vec2(encoded.x.greaterThanEqual(0).select(1, -1), encoded.y.greaterThanEqual(0).select(1, -1))
  const height = normalize(vec3(encoded.sub(signs.mul(z.negate().max(0))), z)).y
  const pole = height.greaterThanEqual(0).select(top, ground)
  return varying(mix(horizon, pole, height.abs()).mul(sample.x))
}
