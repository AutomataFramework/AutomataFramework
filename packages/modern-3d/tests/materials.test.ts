import { test, expect } from 'bun:test'
import {
  modernMaterials3D,
  lightingMoods3D,
  moods3D,
  lantern3D,
  contactPool3D,
  calibrationBox3D,
  calibrationRows3D,
  type Material3D,
} from '../src/index.ts'
import { lights3D } from '../src/features/forward-lights/lights.ts'
import { sceneCommands3D } from '../src/features/pbr-surface/scene.ts'
import { white3D } from '../src/features/frame-targets/resources.ts'
import { moodSun3D, sky3D, sunlight3D } from '../src/features/sun-sky/sky.ts'
import { bloomLimit3D } from '../src/features/bloom/chain.ts'
import { cameraFrame3D } from '../src/features/temporal-aa/frame.ts'
const origin = { x: 0, y: 0, z: 0 }
for (const name of ['brick', 'cobble', 'stone', 'plaster', 'wood', 'slate', 'iron', 'brass'] as const)
  test(name + ' has filtered colour, tangent normals and roughness across both repeat axes', () => {
    const { texture, normal } = modernMaterials3D[name]
    for (const [map, channel] of [
      [texture, 0],
      [normal, 0],
      [normal, 1],
      [normal, 3],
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
test('the camera and the two lamp classes follow the same five moods across tiers', () => {
  const gains = []
  for (const name of Object.keys(moods3D) as (keyof typeof moods3D)[]) {
    const film = moods3D[name]
    const points = [lantern3D(origin, 'exterior', 400 * Math.PI, 5), lantern3D(origin, 'interior', 400 * Math.PI, 5)]
    const lights = lights3D('low', { points, film, sun: moodSun3D[name] })
    lights.update(origin)
    gains.push([lights.data[88], lights.data[96]].map((x) => Number(x!.toFixed(2))))
    const frame = (hdr: boolean) => cameraFrame3D({ film }, hdr, 640, 360)(new Float32Array(16), origin).data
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
  expect(lightingMoods3D.night.bounce).toBeGreaterThan(0)
  const sky = sky3D(sunlight3D(moodSun3D.night), 0, 1, 0, 0.4)
  expect(sky[0]).toBeGreaterThan(0)
  expect(sky[2]).toBeGreaterThan(sky[0]!)
})
for (const tier of ['low', 'medium', 'high'] as const)
  test(tier + ' refreshes contacts in the light buffer without extra draws', () => {
    const settings = {
      contactPools: [contactPool3D(origin)],
      splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1 },
    }
    const lights = lights3D(tier, settings)
    expect(lights.caps.contactShadows).toBe(true)
    lights.update(origin)
    expect(lights.data.at(-125)).toBeCloseTo(0.56)
    const mesh = calibrationBox3D(origin, 1, 'wood', 1)
    expect(sceneCommands3D([mesh], settings, white3D, tier === 'low')).toHaveLength(1)
    settings.contactPools.length = 0
    lights.update(origin)
    expect(lights.data.at(-125)).toBe(0)
  })

test('the Bay covers the squared roughness ramp with sky reflections on every sample', () => {
  const materials: Record<string, Partial<Material3D>> = {}
  const spheres = calibrationRows3D(origin, 1000, materials)
  expect(spheres).toHaveLength(20)
  for (const [index, sphere] of spheres.entries()) {
    const material = materials[sphere.material!]!
    expect(material.roughness).toBeCloseTo(0.05 + 0.95 * ((index % 10) / 9) ** 2)
    expect(material.directOnly).toBeFalsy()
    expect(sphere.sky.every((value) => value === 255)).toBe(true)
  }
})
