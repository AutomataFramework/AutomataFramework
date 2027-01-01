import { Discard, Fn, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import { unitNormal } from '../shared/light.ts'
import type { Row, Triple } from '../shared/records.ts'

export function overlayColour(context: ShaderContext, normal: Triple, view: () => Triple) {
  const colour = context.input('passColour') as Row
  const rim = unitNormal(normal).dot(unitNormal(view())).abs().saturate().oneMinus()
  const rim2 = rim.mul(rim)
  const strength = context.choice.features.includes('FRESNEL') ? rim2.mul(rim2).mul(rim).mul(colour.a) : colour.a
  return Fn(() => {
    Discard(strength.lessThanEqual(0))
    return vec4(colour.rgb.mul(strength), 1)
  })()
}
