import { Discard, Fn, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import { unitNormal } from '../shared/light.ts'
import { decodeDisplay } from '../shared/curves.ts'
import type { Row, Scalar, Triple } from '../shared/records.ts'

export function overlayColour(context: ShaderContext, normal: Triple, view: () => Triple, exposure?: Scalar) {
  const colour = context.input('passColour') as Row
  const rim = unitNormal(normal).dot(unitNormal(view())).abs().saturate().oneMinus()
  const rim2 = rim.mul(rim)
  const strength = context.choice.features.includes('FRESNEL') ? rim2.mul(rim2).mul(rim).mul(colour.a) : colour.a
  return Fn(() => {
    Discard(strength.lessThanEqual(0))
    const rgb = colour.rgb.mul(strength)
    return vec4(exposure ? decodeDisplay(rgb.min(0.95), exposure) : rgb, 1)
  })()
}
