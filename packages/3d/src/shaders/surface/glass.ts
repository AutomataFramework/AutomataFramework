import { Fn, dot, mix, smoothstep, vec4 } from 'three/tsl'
import type { Pair, Scalar, Triple } from '../shared/records.ts'

export const paneReflectance = Fn(([cosine]: [Scalar]) => {
  const fresnel = cosine.abs().min(1).oneMinus().pow(5).mul(0.96).add(0.04)
  return fresnel.mul(2).div(fresnel.add(1))
})

export const faceViewer = (normal: Triple, view: Triple) =>
  dot(normal, view).lessThan(0).select(normal.negate(), normal)

export const glassSurface = Fn(
  ([lit, reflection, glint, pane, cosine, opacity]: [Triple, Triple, Triple, Pair, Scalar, Scalar]) => {
    const share = paneReflectance(cosine).toVar()
    const edge = smoothstep(0.82, 1, pane.x.abs().max(pane.y.abs()))
    const colour = mix(lit, reflection, share).add(glint).mul(edge.mul(0.2).oneMinus())
    return vec4(colour, opacity.add(opacity.oneMinus().mul(share)).min(1))
  },
)
