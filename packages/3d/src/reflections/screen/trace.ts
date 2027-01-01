import {
  Break,
  Continue,
  Fn,
  If,
  Loop,
  dot,
  float,
  ivec2,
  mix,
  normalize,
  reflect,
  screenUV,
  smoothstep,
  textureLoad,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { filmInput, imageAt, pictures, pixelAt, sizeOf, viewFilm } from '../../shaders/shared/screen.ts'
import { parallelEye, worldPosition } from '../../shaders/shared/view-position.ts'
import { readFinish, reflectionNormal } from '../../shaders/screen/sun.ts'
import { depthLevels } from '../pyramid/depth.ts'

function march({ input, choice }: ShaderContext) {
  const image = imageAt(input)
  const depth = imageAt(input, 'depth')
  const normals = imageAt(input, 'normals')
  const levels = depthLevels.map((name) => imageAt(input, name))
  const film = viewFilm(input)
  const contact = choice.features.includes('CONTACT')
  const retro = choice.features.includes('RETRO')
  const parallel = choice.features.includes('ORTHOGRAPHIC')
  const size = sizeOf(depth)
  const pixel = screenUV.mul(size).floor()
  const origin = pixel.add(0.5)
  const uv = origin.div(size)
  const z = textureLoad(depth, ivec2(pixel)).r
  const surface = textureLoad(normals, ivec2(pixel))
  const { rough, metal } = readFinish(surface, contact)
  const hit = vec4(0).toVar()
  If(z.lessThan(1).and(rough.lessThan(0.6)), () => {
    const point = worldPosition(film, uv, z).toVar()
    const eye = parallel ? parallelEye(film, point) : film.eye
    const incident = normalize(point.sub(eye))
    const channels = reflectionNormal(surface, contact)
    const normal = normalize(channels.mul(2).sub(1))
    const ray = reflect(incident, normal)
    // Differentiate the perspective divide. The projected ray is linear in
    // pixel coordinates and device depth, even when it approaches the eye.
    const delta = film.projection.mul(vec4(ray, 0))
    const ndc = vec3(uv.mul(vec2(2, -2)).add(vec2(-1, 1)), z)
    const slope = delta.xyz.sub(ndc.mul(delta.w)).mul(vec3(size.mul(vec2(0.5, -0.5)), 1))
    const step = slope.div(slope.x.abs().max(slope.y.abs()).max(0.000001)).toVar()
    const distance = float(2).toVar()
    const span = float(8).toVar()
    const facing = dot(incident.negate(), normal).clamp(0, 1)
    const fresnel = facing.oneMinus().pow(5)
    const base = metal.select(retro ? 0.52 : 0.72, retro ? 0.14 : 0.04)
    const weight = mix(base, 1, fresnel).mul(smoothstep(0.35, 0.6, rough).oneMinus())
    Loop(96, ({ i }) => {
      const sample = vec3(origin, z).add(step.mul(distance)).toVar()
      const at = sample.xy
      If(
        at.x
          .min(at.y)
          .lessThan(0)
          .or(at.x.greaterThanEqual(size.x))
          .or(at.y.greaterThanEqual(size.y))
          .or(sample.z.lessThanEqual(0))
          .or(sample.z.greaterThanEqual(1)),
        () => {
          Break()
        },
      )
      const cell = at.div(span).floor()
      const edge = cell.add(vec2(step.x.greaterThan(0).select(1, 0), step.y.greaterThan(0).select(1, 0))).mul(span)
      const crossing = edge
        .sub(at)
        .abs()
        .div(step.xy.abs().max(vec2(0.000001)))
      const advance = crossing.x.min(crossing.y).add(0.001)
      const farZ = sample.z.add(step.z.mul(advance))
      const tolerance = step.z.abs().mul(1.5).add(sample.z.oneMinus().mul(0.012))
      If(span.greaterThan(1), () => {
        const range = vec2(0).toVar()
        for (const [index, level] of levels.entries())
          If(span.equal(2 ** (index + 1)), () => {
            range.assign(textureLoad(level, ivec2(cell)).xy)
          })
        const beyond = sample.z.min(farZ).sub(tolerance).greaterThan(range.x.oneMinus())
        const before = sample.z.max(farZ).lessThan(range.y.oneMinus())
        If(before.or(beyond).not(), () => {
          span.mulAssign(0.5)
          Continue()
        })
      }).Else(() => {
        const scene = textureLoad(depth, ivec2(at)).r
        If(scene.lessThan(1).and(sample.z.max(farZ).greaterThanEqual(scene)), () => {
          If(sample.z.min(farZ).sub(scene).lessThan(tolerance), () => {
            const border = at.min(size.sub(at))
            const budget = smoothstep(72, 96, float(i)).oneMinus()
            const fade = smoothstep(0, 8, border.x.min(border.y)).mul(budget)
            hit.assign(vec4(textureLoad(image, ivec2(at)).rgb, weight.mul(fade)))
          })
          Break()
        })
      })
      distance.addAssign(advance)
      span.assign(span.mul(2).min(8))
    })
  })
  return hit
}

export const screenReflections: ShaderSource = {
  name: 'screen reflections',
  features: ['ORTHOGRAPHIC', 'CONTACT', 'RETRO'],
  parameters: [],
  get inputs() {
    return [filmInput, ...pictures('image', 'normals', ...depthLevels), { name: 'depth', type: 'depth' as const }]
  },
  build: (context) => ({ colour: Fn(() => march(context))() }),
}

export const reflectionBlend: ShaderSource = {
  name: 'reflection blend',
  features: ['CONTACT'],
  parameters: [],
  get inputs() {
    return pictures('image', 'hits', 'normals')
  },
  build: ({ input, choice }) => {
    // Misses keep forward lighting, including the filtered environment or sky.
    // Check the full-resolution surface too so a hit never spills onto matte pixels.
    const image = imageAt(input)
    const original = pixelAt(image)
    // Fade at full resolution so neighbouring rows do not share a half-resolution step.
    const margin = screenUV.min(screenUV.oneMinus()).mul(sizeOf(image))
    const edgeFade = smoothstep(2, 18, margin.x.min(margin.y))
    const hit = imageAt(input, 'hits').sample(screenUV).level(float(0))
    const { rough } = readFinish(pixelAt(imageAt(input, 'normals')), choice.features.includes('CONTACT'))
    return { colour: vec4(mix(original.rgb, hit.rgb, rough.lessThan(0.6).select(hit.a.mul(edgeFade), 0)), original.a) }
  },
}
