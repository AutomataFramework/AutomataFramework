import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { lightVolume, setClosedBoxes3D } from '../../src/index.ts'
import { visibleVolume } from '../../src/light-volumes/node.ts'
import { scene3D } from '../../src/scene.ts'

const lamp = { shape: 'cone', length: 4, radius: 1, colour: [1, 0.5, 0.1], strength: 1 }

test('light volumes have metre limits, strict fields and a half-metre depth fade', () => {
  expect(lightVolume.parse(lamp).soft).toBe(0.5)
  for (const shape of ['beam', 'cone', 'halo']) {
    const input = { ...lamp, shape, door: 'arch', soft: 0 }
    const scene = scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'room',
      objects: [{ id: 'lamp', components: { lightVolume3D: input } }],
    })
    expect(scene.objects[0]?.components?.lightVolume3D).toEqual(input)
  }
  expect(lightVolume.safeParse({ ...lamp, length: 64, radius: 16, strength: 16, soft: 4 }).success).toBe(true)
  for (const invalid of [
    { length: 0 },
    { length: 65 },
    { radius: 0 },
    { radius: 17 },
    { strength: -1 },
    { strength: 17 },
    { soft: -1 },
    { soft: 5 },
    { door: '' },
    { shape: 'box' },
    { unlisted: 1 },
  ])
    expect(lightVolume.safeParse({ ...lamp, ...invalid }).success).toBe(false)
})

test('closed doors are copied per owner and zero-area or dark volumes never draw', () => {
  const first = {} as RenderOwner
  const other = {} as RenderOwner
  const cone = lightVolume.parse({ ...lamp, door: 'arch', soft: 0 })
  const doors = new Set(['arch'])
  setClosedBoxes3D(first, doors)
  doors.clear()
  expect(visibleVolume(first, cone)).toBeUndefined()
  expect(visibleVolume(other, cone)).toBe(cone)
  setClosedBoxes3D(first, doors)
  expect(visibleVolume(first, cone)).toBe(cone)
  for (const field of ['length', 'radius', 'strength'])
    expect(visibleVolume(first, { ...cone, [field]: 0 })).toBeUndefined()
})
