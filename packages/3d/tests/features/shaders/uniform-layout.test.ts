import { expect, test } from 'bun:test'
import { vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Row, Rows } from '../../../src/shaders/shared/records.ts'
import { contactStride, figureOffset, plainOffset } from '../../../src/shaders/shared/layout.ts'
import {
  clipTransform,
  figureModel,
  figureNormals,
  figureOpacity,
  figureTint,
  splatSettings,
} from '../../../src/shaders/shared/slots.ts'
import { materialOpacity, materialSlots, sunDirection, sunRadiance } from '../../../src/shaders/material/slots.ts'
import {
  cascadeOffset,
  drawView,
  filmLayout,
  filmOffset,
  lightOffset,
  pointOffset,
} from '../../../src/shaders/modern/frame/layout.ts'
import { drawEye, filmSlots, modernLightSlots, previousClipTransform } from '../../../src/shaders/modern/frame/slots.ts'
import { creaseMaximum, creaseMinimum, sceneOffset } from '../../../src/shaders/modern/forward/layout.ts'
import { modernSceneSlots } from '../../../src/shaders/modern/forward/slots.ts'
import { lightingMode, materialOffset } from '../../../src/shaders/modern/lighting/layout.ts'
import { directionalEnergy, figureRim } from '../../../src/shaders/modern/lighting/slots.ts'
import { probeOffsets, splatOffset } from '../../../src/shaders/modern/figures/layout.ts'
import { previousModel, probeSlots, splatSky, splatTransmission } from '../../../src/shaders/modern/figures/slots.ts'
import { pondRows } from '../../../src/shaders/modern/water/layout.ts'
import { pondSlots } from '../../../src/shaders/modern/water/slots.ts'
import { atmosphereOffset, pointStride, vintageLightRows } from '../../../src/shaders/vintage/light/layout.ts'
import { atmosphereSlots, vintageLightSlots } from '../../../src/shaders/vintage/light/slots.ts'
import { vintageSceneOffset } from '../../../src/shaders/vintage/scene/layout.ts'
import { rainEyeTime, vintageSceneSlots } from '../../../src/shaders/vintage/scene/slots.ts'
import { figureSlots, probeLobes, probeStart } from '../../../src/shaders/vintage/figures/slots.ts'
import { screenOffset } from '../../../src/shaders/vintage/screen/layout.ts'
import { screenSlots } from '../../../src/shaders/vintage/screen/slots.ts'
import { air3D } from '../../../src/vintage/light/atmosphere.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import { glowRegion3D } from '../../../src/vintage/materials/material.ts'
import { rain3D } from '../../../src/vintage/scene/rain.ts'
import { environmentFlag } from '../../../src/vintage/light/sun.ts'
import { packPhysical } from '../../../src/modern/materials/settings.ts'
import { updatePond3D } from '../../../src/modern/surface/scene.ts'
import { probeBinding3D } from '../../../src/modern/baked-light/field.ts'

// Give each channel its own float address. Run the real slot getters against these rows.
const addresses: Rows = (index) => {
  const x = Number(index) * 4,
    y = x + 1,
    z = x + 2,
    w = x + 3
  return {
    x,
    y,
    z,
    w,
    a: w,
    xy: [x, y],
    xw: [x, w],
    yz: [y, z],
    zw: [z, w],
    xyz: [x, y, z],
    rgb: [x, y, z],
  } as unknown as Row
}

function channels(slot: unknown, offsets: number | number[]) {
  expect(slot).toEqual(offsets)
}

function indexAt(value: number): Node<'int'> {
  return {
    valueOf: () => value,
    mul: (scale: number) => indexAt(value * scale),
    div: (divisor: number) => indexAt(Math.floor(value / divisor)),
    add: (offset: number) => indexAt(value + offset),
    toVar: () => indexAt(value),
  } as unknown as Node<'int'>
}

function columns(read: (rows: Rows) => unknown, offset: number, count = 4) {
  const starts: number[] = []
  read((index) => {
    starts.push(Number(index) * 4)
    return vec4(0)
  })
  expect(starts).toEqual(Array.from({ length: count }, (_, column) => offset + column * 4))
}

test('figure transforms, surface values and splat settings use the packed batch channels', () => {
  columns(clipTransform, 0)
  columns(figureNormals, figureOffset.normals, 3)
  columns(figureModel, figureOffset.model)
  columns(previousClipTransform, figureOffset.previousClip)
  columns(previousModel, figureOffset.previousModel)
  const figure = figureSlots(addresses)
  channels(figure.sunWeight, figureOffset.sunWeight)
  channels(figure.glow, figureOffset.glow)
  channels(figure.cutout, figureOffset.cutout)
  channels(figure.bark, figureOffset.bark)
  channels(figureTint(addresses), [figureOffset.tint, figureOffset.tint + 1, figureOffset.owner - 1])
  channels(figure.daylight, [40, 41, 42])
  channels(figureRim(addresses), [40, 41, 42])
  channels(figureOpacity(addresses), figureOffset.opacity)
  const splat = splatSettings(addresses)
  channels(splat.x, figureOffset.splatSettings)
  channels(splat.y, figureOffset.pixelWidth)
  channels(splat.z, figureOffset.pixelHeight)
  channels(splat.w, figureOffset.splatSettings + 3)
  expect(figureOffset.lighting).toBe(40)
  expect(figureOffset.sunDirection).toBe(36)
  expect(plainOffset).toEqual({ tint: 16, opacity: 19, eye: 20, open: 23 })
})

test('probe order preserves the splat channels and the non-contiguous quadratic terms', () => {
  const probe = probeSlots(addresses)
  const coefficients = [
    probe.constant,
    probe.linearY,
    probe.linearZ,
    probe.linearX,
    probe.crossXY,
    probe.crossYZ,
    probe.polar,
    probe.crossXZ,
    probe.equator,
  ]
  expect<unknown>(coefficients).toEqual(probeOffsets.map((offset) => [offset, offset + 1, offset + 2]))
  channels(splatSky(addresses), splatOffset.sky)
  channels(splatTransmission(addresses), splatOffset.transmission)
  const data = new Float32Array(128).fill(-1)
  probeBinding3D()({ x: 0, y: 0, z: 0 }, data)
  expect(Array.from(data.slice(44, 52))).toEqual([4, 4, 4, -1, 0, 0, 0, -1])
  for (const [axisIndex, axis] of (['x', 'y', 'z'] as const).entries()) {
    const lobes = probeLobes(addresses, axis)
    const start = probeStart + axisIndex * 8
    channels(lobes.positive, [start, start + 1, start + 2])
    channels(lobes.negative, [start + 4, start + 5, start + 6])
  }
})

test('material and scene draws agree on the shared finish and use distinct fourth channels', () => {
  const material = materialSlots(addresses)
  const scene = modernSceneSlots(addresses)
  channels(material.sunDirection, [sunDirection.x, sunDirection.y, sunDirection.z])
  channels(material.ambient, sunDirection.w)
  channels(material.sunRadiance, [sunRadiance.x, sunRadiance.y, sunRadiance.z])
  channels(drawEye(addresses), [drawView.x, drawView.y, drawView.z])
  for (const slots of [material, scene]) {
    channels(slots.albedo, [materialOffset.albedo, 17, 18])
    channels(slots.metallic, 19)
    channels(slots.roughness, materialOffset.roughness)
    channels(slots.emission, materialOffset.emission)
    channels(slots.repeat, [materialOffset.repeat, 26])
  }
  channels(scene.repeatWidth, materialOffset.repeat)
  channels(material.baseOpacity, 19)
  channels(material.opacity, materialOpacity)
  channels(scene.lightingMode, sceneOffset.lightingMode)
  channels(scene.normalStrength, 21)
  channels(scene.roughnessOffset, 27)
  channels(scene.creaseMinimum, [creaseMinimum.x, creaseMinimum.y])
  channels(scene.creaseMaximum, [creaseMaximum.x, creaseMaximum.y])
  channels(scene.decalCutout, sceneOffset.decalCutout)
  channels(scene.hasLightmapRegion, sceneOffset.hasLightmapRegion)
  channels(scene.opacity, sceneOffset.opacity)
  channels(directionalEnergy(addresses, indexAt(2)).x, materialOffset.energy + 4)
  const base = { albedo: [1, 2, 3], metallic: 4, roughness: 0.5, normalStrength: 6, emissive: 7 }
  const baked = { width: 1, height: 1, bytes: new Uint8Array(4) }
  const modes = [{ baked, calibration: true }, {}, { calibration: true, directOnly: true }, { directOnly: true }]
  expect(modes.map((options) => packPhysical({ ...base, ...options }).data[sceneOffset.lightingMode])).toEqual([
    0, 1, 2, 4,
  ])
  expect(lightingMode.probes).toBe(3)
})

test('film and pond layouts agree across the two packed water rows', () => {
  const film = filmSlots(addresses)
  columns((rows) => filmSlots(rows).projection, filmOffset.projection)
  channels(film.time, filmOffset.time)
  channels(film.sharpness, 18)
  channels(film.hasFixedExposure, filmOffset.hasFixedExposure)
  channels(film.fogColour, [filmLayout.fog.x, filmLayout.fog.y, filmLayout.fog.z])
  channels(film.fogDensity, filmOffset.fogDensity)
  channels(film.fogFalloff, 24)
  channels(film.hasPreviousFrame, filmOffset.hasPreviousFrame)
  channels(film.eye, [filmOffset.eye, 29, 30])
  channels(film.waterHeight, filmOffset.waterHeight)
  channels(film.waterBounds.x, filmLayout.waterBounds.x)
  channels(film.waterFlow, [filmLayout.water.x, filmLayout.water.y])
  channels(film.waterDepth, filmLayout.water.z)
  channels(film.hasWater, 55)
  channels(film.jitter, [filmOffset.jitterX, filmOffset.jitterY])
  channels(film.emissionGain, filmOffset.emissionGain)
  channels(film.bloomGain, 59)
  channels(film.bounceGain, 60)
  expect(filmOffset.size).toBe(26)
  expect(sceneOffset.pond).toBe(24)
  const pond = pondSlots(addresses)
  channels(pond.time, pondRows.flow.y)
  channels(pond.flow, [26, 27])
  channels(pond.depth, 28)
  channels(pond.size, [pondRows.size.y, pondRows.size.z])
  channels(pond.width, 29)
  channels(pond.length, 30)
  channels(pond.origin, [pondRows.origin.x, 33, 34])
  const draw = new Float32Array(128)
  updatePond3D(
    draw,
    Float32Array.from({ length: 64 }, (_, i) => i),
  )
  expect(Array.from(draw.slice(25, 35))).toEqual([17, 52, 53, 54, 2, 2, 0, 48, 31, 49])
})

test('Vintage air, rain, finish and screen offsets match their shader channels', () => {
  const air = atmosphereSlots(addresses)
  channels(air.ditherFade, atmosphereOffset.ditherFade)
  channels(air.lowSun, atmosphereOffset.lowSun)
  channels(air.eye, [atmosphereOffset.eye, 73, 74])
  channels(air.lightKnee, 75)
  channels(air.fog.x, 76)
  const scene = vintageSceneSlots(addresses)
  channels(rainEyeTime(addresses).x, vintageSceneOffset.rainEyeTime)
  channels(scene.colour, [vintageSceneOffset.colour, 17, 18])
  channels(scene.opacity, vintageSceneOffset.opacity)
  channels(scene.finish.x, vintageSceneOffset.finish)
  channels(scene.finish.y, vintageSceneOffset.emissiveReflection)
  channels(scene.hasPicture, 23)
  channels(scene.daylight, [vintageSceneOffset.daylight, 25, 26])
  channels(scene.rain, vintageSceneOffset.rain)
  channels(scene.regionCentre, [28, 29])
  channels(scene.regionScale, [30, 31])
  channels(scene.glowRegion.x, vintageSceneOffset.glowRegion)
  channels(scene.skyTop, [vintageSceneOffset.skyTop, 33, 34])
  const screen = screenSlots(addresses)
  expect(screen.gridSize).toBeUndefined()
  channels(screenSlots(addresses, true).gridSize, [screenOffset.gridWidth, screenOffset.gridHeight])
  channels(screen.edges, 1)
  channels(screen.bloomMode, screenOffset.bloomMode)
  channels(screen.skyWeather.x, screenOffset.skyWeather)
  channels(screen.horizon, [8, 9, 10])
  channels(screen.outputSize, [screenOffset.outputSize, 13])
  channels(screen.verticalOffset, 15)
  expect([screenOffset.film, screenOffset.toneMap]).toEqual([16, 32])
})

test('Vintage packs complete rows for the eye, fog and luminous panel', () => {
  const eye = { x: 1, y: 2, z: 3 }
  const { data } = rain3D(new Float32Array(16), eye, 4)
  const atmosphere = { ...vintageDefaults.atmosphere, knee: 5 }
  data.set(air3D(atmosphere, eye), atmosphereOffset.eye)
  data.set(glowRegion3D(new Float32Array([0, 2, 4, 10])), vintageSceneOffset.glowRegion)
  expect(Array.from(data.slice(16, 20))).toEqual([1, 2, 3, 4])
  expect(Array.from(data.slice(28, 32))).toEqual([2, 6, 0.5, 0.25])
  expect(Array.from(data.slice(72, 80))).toEqual(
    [1, 2, 3, 5, ...atmosphere.fog.colour, atmosphere.fog.density].map(Math.fround),
  )
})

test('light headers, cascades and indexed records use the same strides as the packers', () => {
  const modern = modernLightSlots(addresses)
  channels(modern.sunDirection, [0, 1, 2])
  channels(modern.sunHeight, 1)
  channels(modern.pointCount, lightOffset.pointCount)
  channels(modern.sunRadiance, [4, 5, 6])
  channels(modern.skyMaxLevel, lightOffset.skyMaxLevel)
  channels(modern.cascadeCount, lightOffset.cascadeCount)
  channels(modern.shadowSize, 13)
  channels(modern.filterWidth, 14)
  channels(modern.eye, [lightOffset.eye, 81, 82])
  channels(modern.ambientStrength, lightOffset.ambientStrength)
  expect(lightOffset.shadowCount).toBe(15)
  columns((rows) => modernLightSlots(rows).cascadeRadius(indexAt(0)), lightOffset.cascadeRadius, 1)
  columns((rows) => modernLightSlots(rows).cascadeView(indexAt(3)), cascadeOffset(3))
  const vintage = vintageLightSlots(addresses)
  columns((rows) => vintageLightSlots(rows).sunProjection, vintageLightRows.sunProjection.x)
  channels(vintage.sunDirectionStrength.x, vintageLightRows.sunDirectionStrength.x)
  channels(vintage.sunTintAmbient.x, vintageLightRows.sunTintAmbient.x)
  channels(vintage.sunTintAmbient.w, vintageLightRows.sunTintAmbient.w)
  channels(vintage.hasEnvironment, environmentFlag)
  for (const index of [0, 1, 15]) {
    const i = indexAt(index)
    const point = vintage.pointLight(i)
    const start = index * pointStride
    channels(point.positionRange.x, start)
    channels(point.colourScale.x, start + 4)
    channels(point.cone.x, start + 8)
    channels(modern.pointLight(i).positionRange.x, pointOffset(index))
    channels(modern.pointLight(i).colourScale.x, pointOffset(index) + 4)
    const contact = vintage.contact(i)
    const at = vintageLightRows.contacts.x + index * contactStride
    channels(contact.positionRadius.x, at)
    channels(contact.strengthAspect.x, at + 4)
    const pool = indexAt(modern.contactStart(32) + index * 2)
    const offset = pointOffset(32) + index * contactStride
    channels(modern.contactPool(pool).x, offset)
    channels(modern.contactStrength(pool).x, offset + 4)
  }
})
