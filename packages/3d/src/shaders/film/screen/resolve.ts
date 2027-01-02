import { sunShare } from '../../screen/sun.ts'
import {
  Fn,
  Loop,
  dot,
  exp,
  float,
  int,
  ivec2,
  length,
  mix,
  screenCoordinate,
  screenUV,
  textureLoad,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import type { Pair } from '../../shared/records.ts'
import { frame } from '../../screen/slots.ts'
import { filmInput, imageAt, onScreen, pictures, pixelAt, sizeOf } from '../../shared/screen.ts'

function smoothEdge(image: TextureNode, uv: Pair) {
  const step = vec2(1).div(sizeOf(image))
  const at = (point: Pair) => image.sample(point).level(float(0)).rgb
  const luma = (point: Pair) => dot(at(point), vec3(0.299, 0.587, 0.114)).toVar()
  const centre = at(uv).toVar()
  const nw = luma(uv.sub(step)),
    ne = luma(uv.add(step.mul(vec2(1, -1))))
  const sw = luma(uv.add(step.mul(vec2(-1, 1)))),
    se = luma(uv.add(step))
  const low = luma(uv).min(nw.min(ne)).min(sw.min(se))
  const high = luma(uv).max(nw.max(ne)).max(sw.max(se))
  const axis = vec2(sw.add(se).sub(nw).sub(ne), nw.add(sw).sub(ne).sub(se))
  const scale = axis.x.abs().min(axis.y.abs()).add(nw.add(ne).add(sw).add(se).mul(0.03).max(0.008))
  const span = step.mul(axis.div(scale).clamp(-8, 8))
  const pair = (offset: Pair) =>
    at(uv.sub(offset))
      .add(at(uv.add(offset)))
      .mul(0.5)
  const inner = pair(span.div(6))
  const outer = mix(inner, pair(span.mul(0.5)), 0.5)
  const y = dot(outer, vec3(0.299, 0.587, 0.114))
  const edge = y.lessThan(low).or(y.greaterThan(high)).select(inner, outer)
  return high
    .sub(low)
    .lessThan(high.mul(0.12).max(0.04))
    .select(centre, mix(centre, edge, 0.5))
}
export const filmPresent: ShaderSource = {
  name: 'modern present',
  features: [],
  parameters: [],
  inputs: pictures('image'),
  build: ({ input }) => ({ colour: Fn(() => vec4(smoothEdge(imageAt(input), screenUV), 1))() }),
}
export const filmTemporal: ShaderSource = {
  name: 'modern temporal aa',
  features: ['SNAPPED_HISTORY', 'SHAFTS'],
  parameters: [],
  inputs: [
    filmInput,
    ...pictures('image', 'velocity', 'history'),
    { name: 'shafts', type: 'texture', feature: 'SHAFTS' },
    { name: 'owner', type: 'texture', feature: 'SNAPPED_HISTORY' },
    { name: 'priorOwner', type: 'texture', feature: 'SNAPPED_HISTORY' },
  ],
  build: ({ input, choice }) => ({
    colour: Fn(() => {
      const image = imageAt(input)
      const shafts = choice.features.includes('SHAFTS') ? imageAt(input, 'shafts') : undefined
      const centre = shafts ? pixelAt(image).add(shafts.sample(screenUV).level(float(0))) : pixelAt(image)
      const motion = pixelAt(imageAt(input, 'velocity')).xy
      const prior = screenUV.sub(motion)
      const sum = vec3(0).toVar(),
        squares = vec3(0).toVar()
      Loop(9, ({ i }) => {
        const offset = ivec2(i.mod(3), i.div(3)).sub(int(1))
        const coord = ivec2(screenCoordinate.xy.floor().add(vec2(offset)).clamp(vec2(0), sizeOf(image).sub(1)))
        const current = textureLoad(image, coord).rgb
        const rgb = (
          shafts ? current.add(shafts.sample(vec2(coord).add(0.5).div(sizeOf(image))).level(float(0)).rgb) : current
        ).toVar()
        sum.addAssign(rgb)
        squares.addAssign(rgb.mul(rgb))
      })
      const mean = sum.div(9)
      const spread = squares.div(9).sub(mean.mul(mean)).max(vec3(0)).sqrt().mul(1.25)
      const last = imageAt(input, 'history').sample(prior).level(float(0)).rgb
      const colour = last.clamp(centre.rgb.min(mean.sub(spread)), centre.rgb.max(mean.add(spread)))
      const weight = exp(length(motion).mul(-12)).mul(0.87)
      const valid = onScreen(prior).and(frame(input).hasPreviousFrame.notEqual(0))
      const resolved = vec4(mix(centre.rgb, colour, weight), 1)
      if (!choice.features.includes('SNAPPED_HISTORY')) return valid.select(resolved, centre)
      // A grid step exposes background pixels whose own velocity cannot describe the occluder.
      const owner = pixelAt(imageAt(input, 'owner'))
      const previous = imageAt(input, 'priorOwner').sample(prior).level(float(0))
      return valid.and(owner.equal(previous).all()).select(resolved, centre)
    })(),
  }),
}
export const filmCopy: ShaderSource = {
  name: 'modern colour copy',
  features: ['OCCLUSION', 'CONTACT'],
  parameters: [],
  inputs: [
    ...pictures('image'),
    { name: 'normal', type: 'texture', feature: 'OCCLUSION' },
    { name: 'occlusion', type: 'texture', feature: 'OCCLUSION' },
    { name: 'contact', type: 'texture', feature: 'CONTACT' },
  ],
  build({ input, choice }) {
    const original = pixelAt(imageAt(input))
    if (!choice.features.includes('OCCLUSION')) return { colour: original }
    const current = imageAt(input, 'occlusion').sample(screenUV).level(float(0))
    // Filtered occlusion can cross onto an unlit surface. Check the full-resolution pixel.
    const surface = pixelAt(imageAt(input, 'normal'))
    const lit = current.z.greaterThan(0).and(surface.w.greaterThan(0))
    const ambient = original.rgb.mul(lit.select(current.x, 1))
    if (!choice.features.includes('CONTACT')) return { colour: vec4(ambient, 1) }
    const green = imageAt(input, 'contact').sample(screenUV).level(float(0)).g
    const loss = sunShare(surface).mul(lit.select(green, 1).oneMinus())
    return { colour: vec4(ambient.mul(loss.oneMinus()), 1) }
  },
}
