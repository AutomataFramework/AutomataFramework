import { lantern } from '../../src/light/lamps.ts'
import { calibrationBox } from '../fixtures/calibration/box.ts'
import { calibrationRows } from '../fixtures/calibration/sphere.ts'
import { contactStart } from '../../src/shaders/physical/frame/layout.ts'
import { qualityPresets } from '../../src/scene.ts'
import { films, suns } from './presets.ts'
import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { loadStockTextures } from '../../src/look/textures.ts'
import { contactPool, type PhysicalMaterial } from '../../src/look.ts'
import { lights3D } from '../../src/physical/lights/lights.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { filmOffset, mapRows } from '../../src/shaders/shared/layout.ts'
import { surfaceMaps } from '../../src/render-graph/geometry/maps.ts'
import { mip3D } from '../../src/draw/load/mips.ts'
import { tintedPicture } from '../../src/physical/materials/file.ts'
import { sceneCommands3D } from '../../src/physical/surface/scene.ts'
import { neutral3D as white3D } from '../../src/look-engine/baked-light/atlas.ts'
import { sky3D, sunlight3D } from '../../src/sky/gradient/sky.ts'
import { bloomLimit3D } from '../../src/film/post/chain.ts'
import { cameraFrame3D } from '../../src/look-engine/surface/frame.ts'
const origin = { x: 0, y: 0, z: 0 }
for (const name of ['brick', 'cobble', 'stone', 'plaster', 'wood', 'slate', 'iron', 'brass'] as const)
  test(name + ' has filtered colour, tangent normals and roughness across both repeat axes', async () => {
    const files = await loadStockTextures(
      async (path) => new Blob([readFileSync(new URL('../../presets/textures/' + path, import.meta.url))]),
      ['colour', 'normal', 'roughness'].map((key) => name + '-' + key),
    )
    const texture = files[name + '-colour']
    const normal = files[name + '-normal']
    for (const [map, channel] of [
      [texture, 0],
      [normal, 0],
      [normal, 1],
      [files[name + '-roughness'], 1],
    ] as const) {
      const { width, height, bytes } = map!
      const count = width * height
      let sum = 0,
        squares = 0,
        energy = 0
      for (let i = 0; i < count; i++) {
        const value = bytes[4 * i + channel]!
        sum += value
        squares += value * value
        const right = i % width === width - 1 ? i + 1 - width : i + 1
        for (const next of [right, (i + width) % count]) energy += (value - bytes[next * 4 + channel]!) ** 2
      }
      const variance = squares / count - (sum / count) ** 2
      expect(variance).toBeGreaterThan(0.1)
      // Mean squared first difference relative to signal power. White noise scores 2.
      expect(energy / (2 * count * variance)).toBeLessThan(1)
    }
  })
test('metered film uses the exposure texture instead of the fixed atmosphere value', () => {
  const settings = { film: films.night }
  const response = (metered: boolean) =>
    cameraFrame3D(settings, qualityPresets.medium, 640, 360, metered)(new Float32Array(16), origin)
  expect(response(true).data[filmOffset.hasFixedExposure]).toBe(0)
  expect(response(false).data[filmOffset.hasFixedExposure]).toBe(1)
})

test('the camera and the two lamp classes follow the same five moods across tiers', () => {
  const gains = []
  for (const name of Object.keys(films) as (keyof typeof films)[]) {
    const film = films[name]
    const points = [lantern(origin, 'exterior', 400 * Math.PI, 5), lantern(origin, 'interior', 400 * Math.PI, 5)]
    const lights = lights3D(qualityPresets['low'], { points, film, sun: suns[name] })
    lights.update(origin)
    gains.push([lights.data[91], lights.data[107]].map((x) => Number(x!.toFixed(2))))
    const frame = (hdr: boolean) =>
      cameraFrame3D({ film }, { ...qualityPresets.low, hdr }, 640, 360)(new Float32Array(16), origin).data
    expect(frame(true)[0]).toBe(frame(false)[0])
    expect(frame(true)[59]! * bloomLimit3D).toBeLessThanOrEqual(0.4)
  }
  expect(gains).toEqual([
    [0.08, 0.45],
    [0.95, 0.95],
    [1.38, 1.15],
    [0.65, 0.65],
    [0.5, 0.5],
  ])
  expect(films.night.lighting.bounce).toBeGreaterThan(0)
  const sky = sky3D(sunlight3D(suns.night), 0, 1, 0, 0.4)
  expect(sky[0]).toBeGreaterThan(0)
  expect(sky[2]).toBeGreaterThan(sky[0]!)
})
for (const tier of ['low', 'medium', 'high'] as const)
  test(tier + ' refreshes contacts in the light buffer without extra draws', () => {
    const settings = {
      contactPools: [contactPool(origin)],
      splatLod: { nearPixels: 120, farPixels: 28 },
    }
    const lights = lights3D(qualityPresets[tier], settings)
    expect(lights.caps.contactShadows).toBe(qualityPresets[tier].contactShadows)
    lights.update(origin)
    const radius = contactStart(lights.caps.lights) * 4 + 3
    expect(lights.data[radius]).toBeCloseTo(0.56)
    const mesh = calibrationBox(origin, 1, 'wood', 1)
    expect(sceneCommands3D([mesh], settings, white3D, tier === 'low')).toHaveLength(1)
    settings.contactPools.length = 0
    lights.update(origin)
    expect(lights.data[radius]).toBe(0)
  })

test('dielectric and metallic calibration rows cover the squared roughness ramp with sky reflections', () => {
  const materials: Record<string, Partial<PhysicalMaterial>> = {}
  const spheres = calibrationRows(origin, 1000, materials)
  expect(spheres).toHaveLength(20)
  for (const [index, sphere] of spheres.entries()) {
    const material = materials[sphere.material!]!
    expect(material.metallic).toBe(index < 10 ? 0 : 1)
    expect(material.calibration).toBe(index < 10)
    expect(material.roughness).toBeCloseTo(0.05 + 0.95 * ((index % 10) / 9) ** 2)
    expect(material.directOnly).toBeFalsy()
    expect(sphere.sky.every((value) => value === 255)).toBe(true)
  }
})

test('Modern filters the tinted body and the original mortar together without changing the shared picture', () => {
  const bytes = new Uint8Array([255, 255, 255, 255, 64, 32, 16, 0])
  const picture = { width: 2, height: 1, bytes }
  const red = tintedPicture(picture, [1, 0, 0])
  const gray = tintedPicture(picture, [0.5, 0.5, 0.5])
  expect([...red.bytes]).toEqual([255, 0, 0, 255, 64, 32, 16, 0])
  expect([...gray.bytes]).toEqual([188, 188, 188, 255, 64, 32, 16, 0])
  expect([...mip3D(red).bytes]).toEqual([160, 16, 8, 128])
  expect([...bytes]).toEqual([255, 255, 255, 255, 64, 32, 16, 0])
})

test('a normal map alone cannot turn the white fallback into a pre-tinted picture', () => {
  const mesh = calibrationBox(origin, 1, 'wood', 1)
  const file = { ...stockMaterial('wood'), maps: { normal: 'grain' }, tintMask: true }
  const maps = surfaceMaps(file, mesh, { grain: white3D })
  const data = new Float32Array(96)
  maps!.pack(data)
  expect(data[mapRows.surface.z]).toBe(0)
  expect(data[mapRows.detail.x]).toBe(1)
})
