import { expect, test } from 'bun:test'
import { normalize3D } from '@automataframework/core'
import { decodePng } from '../../../../art/src/lib/png.ts'
import { atmospherePresets, qualityPresets } from '../../../src/look/appearance-settings.ts'
import { cascade3D } from '../../../src/modern/lights/matrices.ts'
import { vintageLightRows } from '../../../src/shaders/vintage/light/layout.ts'
import { lighting3D } from '../../../src/vintage/light/sun.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import { motionFrames, motions } from '../../fixtures/mixes/motion.ts'
import { manualFrames } from '../../fixtures/mixes/page.ts'
import { minAlpha, reviewPng } from '../../fixtures/mixes/png.ts'

test('M4A.0q2 advances one renderer frame per draw across moving and settled poses', () => {
  let frame = 0
  const three = { frameAutoUpdate: true, updateFrame: () => frame++ }
  const drawn: number[] = []
  const draw = manualFrames(three, () => drawn.push(frame))
  expect(three.frameAutoUpdate).toBe(false)
  draw(1)
  expect(drawn).toEqual([1])
  draw(12)
  expect(drawn).toEqual(Array.from({ length: 13 }, (_, index) => index + 1))
})

test('M4A.0q2 detects partial opacity and unpainted pixels anywhere in a capture', () => {
  const pixels = Buffer.from([0, 0, 0, 255, 1, 2, 3, 255, 4, 5, 6, 255])
  expect(minAlpha(pixels)).toBe(255)
  pixels[7] = 254
  expect(minAlpha(pixels)).toBe(254)
  pixels[11] = 0
  expect(minAlpha(pixels)).toBe(0)
})

test('M4A.0q2 walks six stations and turns once for all twelve strips', () => {
  expect(new Set(motions.map(({ name, quality }) => name + quality)).size).toBe(12)
  for (const motion of motions) {
    const steps = motionFrames(motion, false)
    const tiles = steps.filter(({ tile }) => tile !== undefined).toSorted((a, b) => a.tile! - b.tile!)
    expect(tiles.map(({ tile }) => tile)).toEqual(Array.from({ length: 30 }, (_, index) => index))
    expect(new Set(tiles.slice(0, 6).map(({ pose }) => pose.position3D.z)).size).toBe(6)
    const start = steps[6]!.pose
    for (const [index, { pose }] of tiles.slice(6, 18).entries()) {
      const angle = ((index + 1) * Math.PI) / 6
      expect(pose.position3D).toEqual(start.position3D)
      expect(pose.target3D.x - start.position3D.x).toBeCloseTo(Math.sin(angle))
      expect(pose.target3D.z - start.position3D.z).toBeCloseTo(-Math.cos(angle))
    }
    for (let index = 18; index < 24; index++) {
      const moving = tiles[index]!
      const settled = tiles[index + 6]!
      expect(moving.frames).toBe(1)
      expect(settled.pose).toEqual(moving.pose)
      expect(settled.frames).toBeGreaterThan(1)
    }
  }
})

test('M4A.0q2 moves the centre of the plaza out of each shadow map on both backends', () => {
  for (const motion of motions) {
    if (motion.name === 'plain') continue
    for (const webgl of [false, true]) {
      const passes = qualityPresets[webgl ? 'low' : motion.quality]
      const sun = normalize3D(atmospherePresets.day!.sun!.direction3D)
      const steps = motionFrames(motion, webgl)
      const centre = (tileIndex: number) => {
        const { position3D, target3D } = steps.find(({ tile }) => tile === tileIndex)!.pose
        // At the world origin, clip X is the translation column of the shadow matrix.
        if (motion.name === 'vintage')
          return Math.abs(lighting3D(vintageDefaults, target3D)[vintageLightRows.sunProjection.x + 12]!)
        return Math.abs(cascade3D(position3D, sun, passes.shadowReach, passes.shadowSize)[12]!)
      }
      expect(centre(20)).toBeLessThan(1)
      expect(centre(21)).toBeGreaterThan(1)
    }
  }
})

test('M4A.0q2 review PNGs preserve row order, colour and alpha', () => {
  const pixels = Buffer.from([1, 2, 3, 0, 4, 5, 6, 255, 7, 8, 9, 12, 10, 11, 12, 32])
  const png = reviewPng(2, 2, pixels)
  expect(decodePng(png)).toEqual({ width: 2, height: 2, rgba: Uint8Array.from(pixels) })
  expect(() => reviewPng(3, 2, pixels)).toThrow('Incomplete RGBA frame')
})
