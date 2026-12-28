import { expect, test } from 'bun:test'
import type { CardFrame2D } from '@automataframework/core'
import { cardLighting } from '../../../src/stage/cards/lighting.ts'
import { adapter3D } from '../../../src/vintage/settings/adapter.ts'
import { lighting3D } from '../../../src/vintage/light/sun.ts'
import { vintageSprite } from '../../../src/shaders/vintage/figures/sprite.ts'
import { offlineShader } from '../../lib/offline-shader.ts'

const position3D = { x: 0, y: 0, z: 1 }
const lamp = {
  id: 'first',
  plane: -0.5,
  position3D: { ...position3D, x: 6 },
  range: 3,
  intensity: 0.8,
  radius: 40,
  row: 0,
  softness: 4,
  scene: false,
  colour: '#ff8040',
}
const strip = {} as NonNullable<CardFrame2D['radial']>['strip']
const stage = {
  lamps: [lamp, { ...lamp, id: 'next', position3D, plane: 1, row: -1, scene: true }],
  strip,
  pixelArt: true,
  pixelsPerUnit: 16,
  softSamples: 8,
  maximumPenumbra: 16,
}
const point = { id: 'native', type: 'point' as const, position3D, range: 2, lumens: 800, colour: '#ffffff' }

test('Vintage places stage lamps after native lights without re-ranking by camera distance or assigning another shadow', () => {
  const { lamps, radial } = cardLighting(stage)
  expect(radial?.strip).toBe(strip)
  expect(radial?.filter).toEqual([16, 1, 4, 16])
  expect(Array.from(radial!.settings.slice(0, 8))).toEqual([40, 0, 4, 0, 40, -1, 4, 1])
  expect(lamps.every((item) => !item.shadow)).toBe(true)
  const look = adapter3D({})
  look.stageLights([point], lamps)
  const data = lighting3D(look.settings, position3D)
  expect(Array.from(data.slice(14, 16))).toEqual([0, 0])
  expect(Array.from(data.slice(16, 20))).toEqual([6, 0, 1, 3])
  expect(data[23]).toBeCloseTo(0.8)
  expect(data[21]).toBeCloseTo(128 / 255)
  expect(Array.from(data.slice(28, 32))).toEqual([0, 0, -1, -0.5])
  expect(Array.from(data.slice(46, 48))).toEqual([-2, 1])
  look.stageLights([], [])
  expect(lighting3D(look.settings, position3D)[3]).toBe(0)
  expect(cardLighting().radial).toBeUndefined()
})

test('low keeps crisp rows and preserves the Vintage spot axis and both cosines', () => {
  const beam = { ...lamp, direction3D: { x: 0, y: -1, z: 0 }, cone: { inner: 0.75, outer: 0.5 } }
  const { lamps, radial } = cardLighting({ ...stage, softSamples: 0, lamps: [beam] })
  const look = adapter3D({})
  look.stageLights([], lamps)
  expect(Array.from(lighting3D(look.settings, position3D).slice(8, 12))).toEqual([0, -2.75, 0, 0.5])
  expect(radial?.settings[2]).toBe(0)
})

for (const webgl of [false, true]) {
  test('Vintage reads the depth strip only in its radial variant on ' + (webgl ? 'GLSL' : 'WGSL'), () => {
    const plain = offlineShader(vintageSprite, webgl, ['ORTHOGRAPHIC'])
    const lit = offlineShader(vintageSprite, webgl, ['ORTHOGRAPHIC', 'RADIAL'])
    expect(plain.inputs.has('radialMap')).toBe(false)
    expect(lit.inputs.has('radialMap')).toBe(true)
    expect(lit.inputs.has('cardPlane')).toBe(true)
    expect(lit.fragment.split(webgl ? 'texelFetch' : 'textureLoad').length).toBeGreaterThan(
      plain.fragment.split(webgl ? 'texelFetch' : 'textureLoad').length,
    )
    expect(lit.fragment).not.toMatch(/undefined|NaN/)
    const restored = offlineShader(vintageSprite, webgl, ['ORTHOGRAPHIC'])
    expect(restored.vertex).toBe(plain.vertex)
    expect(restored.fragment).toBe(plain.fragment)
  })
}
