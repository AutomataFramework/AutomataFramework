import { test, expect } from 'bun:test'
import { areaAt, modeAt, regionDepth, readEffects, resolveScene, sceneLighting3D } from '../../../src/scene.ts'
import { litRooms } from '../../fixtures/lit-rooms/scene.ts'
import { effects } from '../../fixtures/effects/effects.ts'
const settings = readEffects({ effects })
const lighting = sceneLighting3D(resolveScene(litRooms), settings)
const point = (x: number, z = 0) => ({ x, y: 0, z })
test('BFY-10 priority wins, then the lowest path, with retro outside', () => {
  expect(areaAt(lighting, point(4))?.path).toBe('quay')
  expect(areaAt(lighting, point(5))?.path).toBe('hall')
  expect(modeAt(lighting, point(5))).toBe('modern')
  expect(areaAt({ ...lighting, areas: lighting.areas.toReversed() }, point(1))?.path).toBe('arch')
  expect(regionDepth(lighting.areas[0]!, point(1))).toBe(1)
  expect(areaAt(lighting, point(14))).toBeUndefined()
  expect(modeAt(lighting, point(14))).toBe('retro')
})
test('BFY-10 a turned box uses its world transform and depth in metres', () => {
  const file = structuredClone(litRooms)
  expect(areaAt(lighting, point(9, 3))).toBeUndefined()
  file.objects[1]!.rotation3D = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }
  const turned = sceneLighting3D(resolveScene(file), settings)
  expect(areaAt(turned, point(9, 3))?.path).toBe('hall')
  expect(regionDepth(turned.areas[1]!, point(9, 3))).toBeCloseTo(1)
})
test('a stretched sphere measures to the nearest surface, even off centre', () => {
  const file = structuredClone(litRooms)
  file.objects[2]!.scale3D = { x: 2, y: 1, z: 1 }
  const arch = sceneLighting3D(resolveScene(file), settings).areas[0]!
  expect(regionDepth(arch, point(0))).toBeCloseTo(2)
  expect(regionDepth(arch, point(1))).toBeCloseTo(Math.sqrt(11 / 3))
  expect(regionDepth(arch, point(5))).toBeCloseTo(-1)
})
