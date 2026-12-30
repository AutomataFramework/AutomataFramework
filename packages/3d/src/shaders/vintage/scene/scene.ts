import { mapRows } from '../../shared/layout.ts'
import { faceViewer } from '../../surface/glass.ts'
import { wetColour, wetRoughness, wetSurface } from '../../surface/puddles.ts'
import { sheltered } from '../light/environment.ts'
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
import type { Row } from '../../shared/records.ts'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '@automataframework/core/render'
import { parallelEye } from '../../shared/view-position.ts'
import { surfaceLight, vertexFeatures, vertexLighting } from '../painted/light.ts'
import { peak, vintageGrade } from '../light/light.ts'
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
function sceneProgram({ input, choice, globals }: ShaderContext, decal: boolean) {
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
  const settings = vertexLighting(data, choice.features, place, axis)
  const lighting = (normal: Triple) => surfaceLight(settings, world, normal, light.rgb, light.w)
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
      const metal = sceneDraw.metallic
      const transmission = draw(mapRows.transmission.index).x
      const ambient = data.lights.sunTintAmbient.w
      // Strong ambient gain already lifts shadows. Reserve the full tint lift for daylight.
      const lift = smoothstep(0.75, 1, ambient)
      const exposure = lift.mul(smoothstep(2.4, 3.7, ambient).mul(0.22).oneMinus())
      const tintLift = transmission.greaterThan(0).select(0, exposure.mul(metal.oneMinus()))
      const albedo = mix(sceneDraw.colour, sceneDraw.colour.sqrt(), tintLift).toVar()
      const base = mix(albedo, picture.sample(uv).rgb, sceneDraw.hasPicture).toVar()
      const normal = axis.toVar()
      const footprint = footprintOf(uv).toVar()
      const properties = sceneDraw.finish
      const rough = properties.x.toVar()
      const sheen = metal.mul(lift.oneMinus()).mul(0.08).add(0.16)
      If(maps.enabled, () => {
        normal.assign(maps.normal())
        rough.assign(maps.rough)
        base.assign(maps.colour(albedo))
      }).ElseIf(sceneDraw.hasPicture.equal(0), () => {
        const wear = info.y
        rough.assign(properties.x.add(wear.equal(2).select(0.2, wear.mul(0.09))).min(1))
        base.assign(wornColour(base, uv, footprint, wear))
      })
      const view = normalize((eye ?? air.eye).sub(world)).toVar()
      If(transmission.greaterThan(0), () => {
        normal.assign(faceViewer(normal, view))
      })
      const wet = wetSurface(globals, world, normal, footprintOf(world.xz), () =>
        transmission
          .greaterThan(0)
          .or(sheltered(data.record, data.lights.hasEnvironment, world))
          .select(0, 1),
      ).toVar()
      normal.assign(wet.xyz)
      // Exposed paving absorbs rain before the first puddles have filled.
      const rain = (globals('surfaceRain') as Row).x
      If(rain.greaterThan(0).and(axis.y.greaterThan(0.7)).and(transmission.equal(0)), () => {
        If(sheltered(data.record, data.lights.hasEnvironment, world).not(), () => {
          const damp = smoothstep(1, 2, ambient).mul(0.28).add(0.65)
          base.mulAssign(mix(1, damp, rain.clamp(0, 1)))
        })
      })
      base.assign(wetColour(base, wet.w))
      const stockMaterial = maps.enabled.or(sceneDraw.hasPicture.equal(0))
      If(stockMaterial, () => {
        base.addAssign(wetRoughness(rough, wet.w).oneMinus().mul(sheen))
      })
      const irradiance = lighting(normal).toVar()
      const daylight = smoothstep(0.5, 1, data.lights.sunDirectionStrength.w).mul(exposure)
      const upwardLight = stockMaterial.select(daylight.mul(normal.y.max(0)).mul(0.24), 0)
      const diffuse = irradiance.mul(upwardLight.add(1))
      // Compress the reflected light before tinting it so a strong blue sky cannot bleach the metal.
      const energy = dot(irradiance, vec3(0.2126, 0.7152, 0.0722)).toVar()
      const sky = sceneDraw.skyTop.mul(0.08).add(air.fog.rgb.mul(daylight).mul(0.1))
      // As the low sun brightens, dim the specular response to keep metal free of warm diffuse light.
      const lowSun = air.lowSun.mul(smoothstep(0.15, 0.45, data.lights.sunDirectionStrength.w))
      const gain = mix(0.72, lift.mul(0.5).add(0.22), lowSun)
      const reflection = sky.add(energy.div(energy.add(0.3)).mul(gain))
      const reflected = metal.mul(mix(lift.mul(0.85).add(0.15), 1, lowSun))
      const lit = base.mul(mix(diffuse, reflection, reflected)).toVar()
      If(properties.z.greaterThan(0), () => {
        // Keep the hue of the light when its brightest channel exceeds the display range.
        const emission = sceneDraw.colour.mul(properties.z).add(base.mul(irradiance).mul(properties.y)).toVar()
        lit.assign(emission.div(peak(emission).max(1)))
      })
      Discard(air.ditherFade.greaterThan(bayerThreshold(screenCoordinate.xy)).or(back.and(sceneDraw.opacity.equal(1))))
      const finish = finishSurface(data, lit, world, normal, uv, transmission, wet.w, view).toVar()
      return vec4(grade(finish.rgb), finish.a)
    })(),
  }
}
export const vintageScene: ShaderSource = {
  name: 'vintage scene',
  features: [...vertexFeatures, 'ORTHOGRAPHIC', 'DEPTH_ONLY'],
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
