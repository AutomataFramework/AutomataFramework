import { Discard, Fn, normalize, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import { unitNormal } from '../shared/light.ts'
import type { Row, Triple } from '../shared/records.ts'

export function overlayColour(context: ShaderContext, normal: Triple, view: () => Triple) {
  const colour = context.input('passColour') as Row
  const strength = context.choice.features.includes('FRESNEL')
    ? unitNormal(normal).dot(normalize(view())).abs().saturate().oneMinus().pow(5).mul(colour.a)
    : colour.a
  return Fn(() => {
    Discard(strength.lessThanEqual(0))
    return vec4(colour.rgb.mul(strength), 1)
  })()
}
