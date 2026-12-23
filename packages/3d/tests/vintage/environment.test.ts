import { expect, test } from 'bun:test'
import { environment3D } from '../../src/vintage/settings/grid.ts'
import { vintageDefaults3D } from '../../src/vintage/settings/settings.ts'
import { slab3D } from './hall.ts'

test('Shell spans occupy every crossed cell and preserve the opening above a sill', () => {
  const wall = { ...slab3D(0, 0, 0, 6, 1, 0.1, 'brick', 2), lightmapRegion: 'room' }
  expect(environment3D([{ ...wall, material: 'glass' }], vintageDefaults3D)()).toBeUndefined()
  const { offsets } = environment3D([wall], vintageDefaults3D)()!
  expect(offsets[3]).toBe(4)
  // Cross each metre of the sill along -Z, interpolating the two triangle heights.
  function blocked(x: number, y: number) {
    const cell = 8 + 4 * Math.floor(x / 2)
    for (let i = 0; i < offsets[cell + 1]!; i++) {
      const start = 4 * offsets[4 * offsets[cell]! + i]!
      const a = offsets[start]!,
        b = offsets[start + 2]!
      if (a === b) continue
      const u = (x - a) / (b - a)
      const height = (index: number) => offsets[start + index]! * (1 - u) + offsets[start + index + 1]! * u
      if (u >= 0 && u <= 1 && y >= height(4) && y <= height(6)) return true
    }
    return false
  }
  for (let x = 0.5; x < 6; x++) {
    expect(blocked(x, 0.25)).toBe(true)
    expect(blocked(x, 0.75)).toBe(true)
    expect(blocked(x, 1.1)).toBe(false)
  }
})
test('Interior and roofed sectors shelter rain while a moving door changes the bounded ray interval', () => {
  const door = { min3D: { x: 1, y: 0, z: 1 }, max3D: { x: 2, y: 3, z: 2 } }
  const loop2D = [
    [0, 0],
    [4, 0],
    [4, 4],
    [0, 4],
  ] as const
  const sectors = (['interior', 'roofed', 'outside'] as const).map((use) => ({ use, loop2D, ceiling: 3 }))
  const prepare = environment3D([], { ...vintageDefaults3D, sectors, doors: () => [door] })
  const { offsets } = prepare()!
  const roof = offsets[5]! * 4
  expect(offsets[6]).toBe(2)
  expect(Array.from(offsets.subarray(roof, roof + 5))).toEqual([0, 0, 4, 4, 3])
  const start = roof + 16
  function hitsDoor(x: number, y: number, z: number) {
    return (
      x >= offsets[start]! &&
      x <= offsets[start + 4]! &&
      y >= offsets[start + 1]! &&
      y <= offsets[start + 5]! &&
      z >= offsets[start + 2]! &&
      offsets[start + 6]! >= 0
    )
  }
  expect(hitsDoor(1.5, 1, 3)).toBe(true)
  expect(hitsDoor(1.5, 1, 0.5)).toBe(false)
  door.min3D.x += 3
  door.max3D.x += 3
  prepare()
  expect(hitsDoor(1.5, 1, 3)).toBe(false)
})
