import { clipTransform } from '../../shared/slots.ts'
import { atmosphereSlots } from '../light/slots.ts'
import { vintageSceneSlots } from './slots.ts'
import {
  Discard,
  Fn,
  If,
  attribute,
  dFdx,
  dFdy,
  dot,
  fwidth,
  int,
  length,
  mix,
  normalize,
  screenCoordinate,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '@automataframework/core/render'
import { parallelEye } from '../../shared/view-position.ts'
import { illuminate, vintageGrade } from '../light/light.ts'
import { lightingInputs, litInputs, recordAt, type Triple } from '../light/inputs.ts'
import { finishSurface, perturbNormalTan } from './finish.ts'
import { mappedSurface } from '../../surface/tint.ts'
import { surface } from './material.ts'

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
      const base = mix(sceneDraw.colour, picture.sample(uv).rgb, sceneDraw.hasPicture).toVar()
      const normal = axis.toVar()
      const footprint = length(fwidth(uv)).toVar()
      If(maps.enabled, () => {
        normal.assign(maps.normal())
        const sheen = maps.rough.oneMinus().mul(0.16)
        base.assign(maps.colour(sceneDraw.colour).add(sheen))
      }).Else(() => {
        normal.assign(perturbNormalTan(axis, tangent, uv, footprint, sceneDraw.finish))
      })
      const lit = surface(
        uv,
        base,
        info,
        sceneDraw.finish,
        lighting(normal),
        sceneDraw.glowRegion,
        footprint,
        dFdx(uv),
        dFdy(uv),
      ).toVar()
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
