import { expect, test } from 'bun:test'
import { readEffects3D } from '../../../src/scene.ts'
import { effects } from '../../fixtures/effects/effects.ts'
import json from '../../fixtures/effects/effects.json' with { type: 'json' }

const header = { format: 1, id: 'effects', kind: 'effects3D' }
test('JSON and code give the same numeric settings', () => {
  const settings = readEffects3D({ 'effects.json': json })
  expect(settings).toEqual(readEffects3D({ 'effects.ts': effects }))
  expect(settings.materials.ember!.color).toEqual({ red: 1, green: 176 / 255, blue: 96 / 255 })
  expect(settings.lamps.beam!.cone).toBe(28)
  expect(settings.lightings['arch-shade']!.sun).toBe(0)
})
test('all blocks are optional and their entries have defaults', () => {
  const white = { red: 1, green: 1, blue: 1 }
  const direction3D = { x: 0.42, y: 0.82, z: 0.38 }
  const settings = readEffects3D({
    game: {
      ...header,
      materials: { wood: {} },
      lightings: { day: { mode: 'retro' }, night: { mode: 'modern' } },
      lamps: { lamp: {} },
      grades: { normal: {} },
      screens: { plain: {} },
    },
  })
  expect(settings).toEqual({
    materials: { wood: { color: white, glow: 0, shine: 0 } },
    lightings: {
      day: { mode: 'retro', level: 0.38, sun: 1, direction3D, tint: white },
      night: { mode: 'modern', ambient: 0.1, sun: 0, direction3D, sunColor: white },
    },
    lamps: { lamp: { kind: 'point', color: white, strength: 1, radius: 6, cone: 30, flicker: 0 } },
    grades: { normal: { gain: white, lift: { red: 0, green: 0, blue: 0 }, saturation: 1, contrast: 1, litLift: 0 } },
    screens: { plain: { grain: 0, dither: 0, scanlines: 0, scanlineRows: 1 } },
    levels: {},
  })
})
test('merge by block and report both files for a repeated name', () => {
  const roof = { ...header, id: 'effects-roof', screens: { plain: {} } }
  expect(Object.keys(readEffects3D({ effects, roof }).screens)).toEqual(['crt', 'plain'])
  expect(() =>
    readEffects3D({ 'effects.json': effects, 'effects-roof.json': { ...roof, screens: { crt: {} } } }),
  ).toThrow('Two effects files define the screen "crt": effects.json and effects-roof.json. Rename one.')
})
