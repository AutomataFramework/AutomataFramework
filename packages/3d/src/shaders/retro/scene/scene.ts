import { bakedSkyLight } from '../../surface/baked-light/sky.ts'
import { layerBlend } from '../../surface/layers/layers.ts'
import { localReflection } from '../../shared/probes/sample.ts'
import { globalProbeLight } from '../../surface/probes.ts'
import { radiance } from '../../shared/radiance.ts'
import { snowCover } from '../../surface/snow/ground.ts'
import { sceneLightmap } from '../../surface/lightmap.ts'
import { specularFootprint } from '../../surface/specular/widen.ts'
import { bentSpecularVisibility } from '../../surface/specular/occlusion.ts'
import { cornerOcclusion } from '../../shared/corners.ts'
import { pixelInput, warp } from '../../geometry/grid.ts'
import { mapRows } from '../../shared/layout.ts'
import { faceViewer } from '../../surface/glass.ts'
import { wetColour, wetRoughness, wetSurface } from '../../surface/puddles.ts'
import { sheltered } from '../light/environment.ts'
import { clipTransform } from '../../shared/slots.ts'
import { atmosphereSlots } from '../light/slots.ts'
import { sceneRows } from './layout.ts'
import { retroSceneSlots } from './slots.ts'
import {
  Discard,
  Fn,
  If,
  attribute,
  float,
  dot,
  int,
  mix,
  normalize,
  reflect,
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
import { bayerThreshold, type ShaderContext, type ShaderSource } from '@automataframework/core/render'
import { parallelBack, parallelEye } from '../../shared/view-position.ts'
import { paintInput, paintedInput, surfaceLight, vertexFeatures, vertexLighting } from '../../painted/light.ts'
import { skyLight, peak, encodeRetro, filmOutputs } from '../light/light.ts'
import { lightingInputs, litInputs, recordAt, type Triple } from '../light/inputs.ts'
import { finishSurface } from './finish.ts'
import { shellSign, surfaceMapping } from '../../surface/detail/detail.ts'
import { wornColour } from '../../surface/tint.ts'
import { footprintOf } from '../../surface/band-limit.ts'

const inputs = [...litInputs, pixelInput, { name: 'picture', type: 'texture' }] as const
function sceneProgram(context: ShaderContext, decal: boolean) {
  const { input, choice, globals } = context
  const data = lightingInputs(context),
    { draw } = data
  const place = attribute<'vec3'>('position', 'vec3')
  const position = clipTransform(draw).mul(vec4(place, 1))
  if (choice.features.includes('DEPTH_ONLY')) return { position, colour: vec4(0) }
  const sceneDraw = retroSceneSlots(draw)
  const air = atmosphereSlots(draw)
  const rawNormal = attribute<'vec3'>('normal', 'vec3')
  const world = varying(place),
    axis = varying(rawNormal)
  const uv = warp(position, context)
  const sample = attribute<'vec3'>('tint', 'vec3')
  const light = varying(skyLight(sample, sceneDraw.daylight))
  const skyFill = bakedSkyLight(context, sample, draw)
  const picture = input('picture') as TextureNode
  const eye = choice.features.includes('ORTHOGRAPHIC')
    ? parallelEye({ projection: clipTransform(draw), eye: air.eye }, world)
    : undefined
  const grade = (lit: Triple, alpha: Row['a']) =>
    encodeRetro(data, lit, alpha, world, eye ?? air.eye, air.fog, air.lowSun)
  const settings = vertexLighting(data, choice.features, place, rawNormal)
  const indirect = choice.features.includes('GLOBAL_PROBES')
  const corners = cornerOcclusion(choice.features)
  if (corners && settings.paint) settings.paint = settings.paint.mul(corners)
  const lighting = (normal: Triple, ambient: Triple = light.rgb) => {
    const shade = corners ? ambient.mul(corners) : ambient
    if (!indirect) return surfaceLight(settings, world, normal, shade, light.w)
    const { probe: _probe, ...lights } = settings
    lights.sky = undefined
    if (lights.paint) lights.paint = shade
    return surfaceLight(lights, world, normal, shade, light.w)
  }
  const back = dot(axis, (eye ?? air.eye).sub(world)).lessThan(0)
  if (decal) {
    const colour = Fn(() => {
      const ink = picture.sample(vec2(uv.x, uv.y.oneMinus())).toVar()
      Discard(ink.a.lessThan(0.08).or(back))
      return grade(ink.rgb.mul(lighting(axis)), ink.a.mul(sceneDraw.opacity))
    })()
    return { position, priorPoint: place, colour, outputs: filmOutputs(context, data, world, axis, colour) }
  }
  // Two records per vertex keep the tangent and material outside the common mesh layout.
  const read = recordAt(input('details') as TextureNode),
    index = int(vertexIndex).mul(2)
  const tangent = varying(read(index).xyz),
    info = varying(read(index.add(1))).setInterpolation('flat')
  const local = localReflection(context)
  const finishData = choice.features.includes('REFLECTIVE')
    ? { rough: float(1).toVar(), metal: sceneDraw.metallic }
    : undefined
  const baked =
    !indirect && choice.features.includes('BAKED_LIGHTMAP') ? sceneLightmap(context, read, index) : undefined
  if (baked && settings.paint) settings.paint = settings.paint.mul(baked)
  if (skyFill && settings.paint && !indirect) settings.paint = settings.paint.add(skyFill)
  const skyAccess =
    indirect || choice.features.includes('BENT_OCCLUSION') || choice.features.includes('WEATHERING')
      ? varying(attribute<'vec3'>('tint', 'vec3'))
      : undefined
  const receiver = choice.features.includes('SCREEN_ALBEDO') ? vec3(0).toVar() : undefined
  const shaded = choice.features.includes('FILM_NORMAL') ? vec3(0).toVar() : undefined
  const colour = Fn(() => {
    const bitangentSign = shellSign(draw(mapRows.transmission.index).y, axis)
    const maps = surfaceMapping(
      context,
      draw,
      { uv, axis, tangent, point: world },
      () => (choice.features.includes('ORTHOGRAPHIC') ? parallelBack(clipTransform(draw)) : air.eye.sub(world)),
      bitangentSign,
    )
    let metal = sceneDraw.metallic
    const transmission = draw(mapRows.transmission.index).x
    const ambient = data.lights.sunTintAmbient.w
    const lift = smoothstep(0.75, 1, ambient)
    const exposure = lift.mul(smoothstep(2.4, 3.7, ambient).mul(0.22).oneMinus())
    const tintLift = transmission.greaterThan(0).select(0, exposure.mul(metal.oneMinus()))
    const tint = sceneDraw.colour
    const albedo = settings.paint ? tint : mix(tint, tint.sqrt(), tintLift).toVar()
    const base = mix(albedo, picture.sample(uv).rgb, sceneDraw.hasPicture).toVar()
    const normal = axis.toVar()
    const footprint = footprintOf(uv).toVar()
    const properties = sceneDraw.finish
    const rough = properties.x.toVar()
    If(maps.enabled, () => {
      normal.assign(maps.normal())
      rough.assign(maps.rough)
      base.assign(maps.colour(albedo))
    }).ElseIf(sceneDraw.hasPicture.equal(0), () => {
      const wear = info.y
      rough.assign(properties.x.add(wear.equal(2).select(0.2, wear.mul(0.09))).min(1))
      base.assign(wornColour(base, uv, footprint, wear))
    })
    if (choice.features.includes('SURFACE_LAYERS') || choice.features.includes('WEATHERING')) {
      const finish = layerBlend(
        context,
        { point: world, axis, uv, sky: skyAccess?.x ?? float(1) },
        { base, rough, metal },
        (row) => draw(sceneRows.layers.index + row),
      )
      base.assign(finish.base)
      rough.assign(finish.rough)
      metal = finish.metal
    }
    const sheen = metal.mul(lift.oneMinus()).mul(0.08).add(0.16)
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
    shaded?.assign(normal)
    finishData?.rough.assign(wetRoughness(rough, wet.w).max(0.004))
    // Exposed paving absorbs rain before the first puddles have filled.
    const rain = (globals('surfaceRain') as Row).x
    If(rain.greaterThan(0).and(axis.y.greaterThan(0.7)).and(transmission.equal(0)), () => {
      If(sheltered(data.record, data.lights.hasEnvironment, world).not(), () => {
        const damp = smoothstep(1, 2, ambient).mul(0.28).add(0.65)
        base.mulAssign(mix(1, damp, rain.clamp(0, 1)))
      })
    })
    base.assign(wetColour(base, wet.w))
    const snow = choice.features.includes('SNOW')
      ? snowCover(
          context,
          world,
          normal,
          transmission
            .greaterThan(0)
            .or(sheltered(data.record, data.lights.hasEnvironment, world))
            .select(0, 1),
          view,
          data.lights.sunDirectionStrength.xyz,
        )
      : undefined
    if (snow) {
      normal.assign(snow.normal)
      base.assign(snow.colour(base))
      rough.assign(snow.roughness(rough))
      shaded?.assign(normal)
    }
    if (receiver) {
      const diffuse = sceneDraw.hasPicture.equal(0).select(tint, base)
      receiver.assign(diffuse.mul(metal.oneMinus()))
    }
    const stockMaterial = maps.enabled.or(sceneDraw.hasPicture.equal(0))
    const filtered = choice.features.includes('SPECULAR_AA')
      ? specularFootprint(wetRoughness(rough, wet.w), normal, axis)
      : undefined
    const access =
      choice.features.includes('BENT_OCCLUSION') && skyAccess && filtered
        ? sceneDraw.probePivot
            .greaterThan(0)
            .select(1, bentSpecularVisibility(skyAccess, reflect(view.negate(), filtered.direction), filtered.rough))
        : undefined
    if (!settings.paint)
      If(stockMaterial, () => {
        base.addAssign((filtered?.rough ?? wetRoughness(rough, wet.w)).oneMinus().mul(sheen))
      })
    const bounce = indirect
      ? globalProbeLight(context, world, axis, sceneDraw.probePivot.greaterThan(0).select(float(-1), skyAccess!.x))
      : baked
    const ambientLight = skyFill ? (bounce ?? light.rgb).add(skyFill) : bounce
    const irradiance = lighting(normal, ambientLight).toVar()
    const daylight = smoothstep(0.5, 1, data.lights.sunDirectionStrength.w).mul(exposure)
    const upwardLight = stockMaterial.select(daylight.mul(normal.y.max(0)).mul(0.24), 0)
    const diffuse = irradiance.mul(upwardLight.add(1))
    const energy = dot(irradiance, vec3(0.2126, 0.7152, 0.0722)).toVar()
    const globalSky =
      settings.probe?.(reflect(view.negate(), filtered?.direction ?? normal), filtered?.rough ?? rough) ??
      (finishData && data.sky
        ? radiance(data.sky, reflect(view.negate(), filtered?.direction ?? normal), (filtered?.rough ?? rough).mul(5))
        : sceneDraw.skyTop.mul(0.08).add(air.fog.rgb.mul(daylight).mul(0.1)))
    const sky =
      local?.(world, reflect(view.negate(), filtered?.direction ?? normal), filtered?.rough ?? rough, globalSky) ??
      globalSky
    const lowSun = air.lowSun.mul(smoothstep(0.15, 0.45, data.lights.sunDirectionStrength.w))
    const gain = mix(0.72, lift.mul(0.5).add(0.22), lowSun)
    const highlight = energy.div(energy.add(0.3)).mul(gain)
    const environment = sky.add(
      filtered ? mix(highlight, ambient.div(ambient.add(0.3)).mul(gain), filtered.weight) : highlight,
    )
    const reflection = access ? environment.mul(access) : environment
    const reflected = metal.mul(mix(lift.mul(0.85).add(0.15), 1, lowSun))
    const lit = base.mul(settings.paint ? irradiance : mix(diffuse, reflection, reflected)).toVar()
    if ((finishData || local) && settings.paint) {
      const skyWeight = smoothstep(0.35, 0.6, finishData?.rough ?? rough)
        .oneMinus()
        .mul(mix(0.04, 0.35, metal))
      lit.assign(mix(lit, sky, skyWeight))
    }
    if (snow) lit.addAssign(snow.shine.mul(data.lights.sunDirectionStrength.w.min(1)))
    If(properties.z.greaterThan(0), () => {
      // Keep the hue of the light when its brightest channel exceeds the display range.
      const emission = sceneDraw.colour.mul(properties.z).add(base.mul(irradiance).mul(properties.y)).toVar()
      data.share?.mulAssign(
        base
          .mul(irradiance)
          .mul(properties.y)
          .div(emission.max(vec3(0.000001))),
      )
      lit.assign(data.linear ? emission : emission.div(peak(emission).max(1)))
    })
    Discard(air.ditherFade.greaterThan(bayerThreshold(screenCoordinate.xy)).or(back.and(sceneDraw.opacity.equal(1))))
    const finish = finishSurface(
      data,
      lit,
      world,
      normal,
      uv,
      transmission,
      wet.w,
      view,
      filtered?.rough,
      access,
      local && ((ray, fallback) => local(world, ray, filtered?.rough ?? rough, fallback)),
    ).toVar()
    return grade(finish.rgb, finish.a)
  })()
  return {
    position,
    priorPoint: place,
    colour,
    albedo: receiver,
    outputs: filmOutputs(context, data, world, shaded ?? axis, colour, finishData),
  }
}
export const buildRetroScene: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['PIXEL_GRID', ...vertexFeatures, 'ORTHOGRAPHIC', 'DEPTH_ONLY', 'CLOUD_SHADOW'],
  inputs: [
    ...inputs,
    paintedInput,
    paintInput,
    { name: 'details', type: 'texture' },
    { name: 'indirect', type: 'texture' },
    { name: 'bumps', type: 'texture' },
    { name: 'roughnessMap', type: 'texture' },
  ],
  build: (context) => sceneProgram(context, false),
}
export const buildRetroDecal: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['PIXEL_GRID', 'ORTHOGRAPHIC', 'CLOUD_SHADOW', 'PAINTED', 'VERTEX_LAMPS'],
  inputs: [...inputs, paintInput],
  build: (context) => sceneProgram(context, true),
}
