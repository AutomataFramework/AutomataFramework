import { clipTransform } from '../../shared/slots.ts'
import { atmosphereSlots } from '../light/slots.ts'
import { vintageSceneSlots } from './slots.ts'
import {
  Discard,
  Fn,
  If,
  attribute,
  dot,
  int,
  mix,
  normalize,
  screenCoordinate,
  smoothstep,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '../../shared/bayer.ts'
import { parallelEye } from '../../shared/view-position.ts'
import { illuminate, peak, vintageGrade } from '../light/light.ts'
import { lightingInputs, litInputs, recordAt, type Triple } from '../light/inputs.ts'
import { finishSurface } from './finish.ts'
import { mappedSurface, wornColour } from '../../surface/tint.ts'
import { footprintOf } from '../../surface/band-limit.ts'

export const skyLight = Fn(([sky, tint]: [Triple, Triple]) => {
  const z = sky.y.abs().oneMinus().sub(sky.z.abs())
  const sign = vec2(sky.y.greaterThanEqual(0).select(1, -1), sky.z.greaterThanEqual(0).select(1, -1))
  const bent = vec3(sky.yz.sub(sign.mul(z.negate().max(0))), z)
  const hemi = mix(vec3(0.76, 0.56, 0.44), vec3(0.78, 0.87, 1), normalize(bent).y.mul(0.5).add(0.5))
  return vec4(tint.mul(vec3(0.27, 0.23, 0.21).add(hemi.mul(sky.x.mul(0.46).add(0.2)))), sky.x.mul(0.75).add(0.25))
})
const inputs = [...litInputs, { name: 'picture', type: 'texture' }] as const
function sceneProgram({ input, choice }: ShaderContext, decal: boolean) {
  const data = lightingInputs(input),
    { draw } = data
  const place = attribute<'vec3'>('position', 'vec3')
  const position = clipTransform(draw).mul(vec4(place, 1))
  if (choice.features.includes('DEPTH_ONLY')) return { position, colour: vec4(0) }
  const sceneDraw = vintageSceneSlots(draw)
  const air = atmosphereSlots(draw)
  const world = varying(place),
    axis = varying(attribute<'vec3'>('normal', 'vec3'))
  const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
  const light = varying(skyLight(attribute<'vec3'>('tint', 'vec3'), sceneDraw.daylight))
  const picture = input('picture') as TextureNode
  const eye = choice.features.includes('ORTHOGRAPHIC')
    ? parallelEye({ projection: clipTransform(draw), eye: air.eye }, world)
    : undefined
  const grade = (lit: Triple) => vintageGrade(lit, world, eye ?? air.eye, air.fog, air.lowSun)
  const lighting = (normal: Triple) => illuminate(data, world, normal, light.rgb, light.w)
  const back = dot(axis, (eye ?? air.eye).sub(world)).lessThan(0)
  if (decal)
    return {
      position,
      colour: Fn(() => {
        const ink = picture.sample(vec2(uv.x, uv.y.oneMinus())).toVar()
        Discard(ink.a.lessThan(0.08).or(back))
        return vec4(grade(ink.rgb.mul(lighting(axis))), ink.a.mul(sceneDraw.opacity))
      })(),
    }
  // Two records per vertex keep the tangent and material outside the common mesh layout.
  const read = recordAt(input('details') as TextureNode),
    index = int(vertexIndex).mul(2)
  const tangent = varying(read(index).xyz),
    info = varying(read(index.add(1))).setInterpolation('flat')
  return {
    position,
    colour: Fn(() => {
      const maps = mappedSurface(input, draw, uv, axis, tangent)
      // Fade the display-space lift out in low ambient light to retain the dark end of the Vintage grade.
      const exposure = smoothstep(0.75, 1, data.lights.sunTintAmbient.w)
      const albedo = mix(sceneDraw.colour, sceneDraw.colour.sqrt(), exposure).toVar()
      const base = mix(albedo, picture.sample(uv).rgb, sceneDraw.hasPicture).toVar()
      const normal = axis.toVar()
      const footprint = footprintOf(uv).toVar()
      const properties = sceneDraw.finish
      const sheen = sceneDraw.metallic.mul(0.08).add(0.16)
      If(maps.enabled, () => {
        normal.assign(maps.normal())
        base.assign(maps.colour(albedo).add(maps.rough.oneMinus().mul(sheen)))
      }).ElseIf(sceneDraw.hasPicture.equal(0), () => {
        const wear = info.y
        const roughness = properties.x.add(wear.equal(2).select(0.2, wear.mul(0.09))).min(1)
        base.assign(wornColour(base, uv, footprint, wear).add(roughness.oneMinus().mul(sheen)))
      })
      const irradiance = lighting(normal).toVar()
      const lit = base.mul(irradiance).toVar()
      If(properties.z.greaterThan(0), () => {
        // Keep the hue of the light when its brightest channel exceeds the display range.
        const emission = sceneDraw.colour.mul(properties.z).add(base.mul(irradiance).mul(properties.y)).toVar()
        lit.assign(emission.div(peak(emission).max(1)))
      })
      Discard(air.ditherFade.greaterThan(bayerThreshold(screenCoordinate.xy)).or(back.and(sceneDraw.opacity.equal(1))))
      const finish = finishSurface(data, lit, world, normal, uv, info.x, footprint, eye).toVar()
      return vec4(grade(finish.rgb), finish.a)
    })(),
  }
}
export const vintageScene: ShaderSource = {
  name: 'vintage scene',
  features: ['ORTHOGRAPHIC', 'DEPTH_ONLY'],
  parameters: [],
  inputs: [
    ...inputs,
    { name: 'details', type: 'texture' },
    { name: 'bumps', type: 'texture' },
    { name: 'roughnessMap', type: 'texture' },
  ],
  build: (context) => sceneProgram(context, false),
}
export const vintageDecal: ShaderSource = {
  name: 'vintage decal',
  features: ['ORTHOGRAPHIC'],
  parameters: [],
  inputs,
  build: (context) => sceneProgram(context, true),
}
