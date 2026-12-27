import { expect, test } from 'bun:test'
import { panel } from '../packages/3d/tests/fixtures/room.ts'
import { calibrationBox } from '../packages/3d/tests/fixtures/calibration/box.ts'
import { calibrationSphere } from '../packages/3d/tests/fixtures/calibration/sphere.ts'
import { basin } from '../packages/examples-3d/modern/src/basin.ts'
import { block, bulb } from '../packages/examples-3d/shared/src/props.ts'
import { vintageBox } from '../packages/examples-3d/shared/src/room.ts'

test('the gallery keeps the probe and lamp geometry without the material samples', () => {
  const centre = { x: 8.6, y: 0.4, z: -2.5 }
  const lamp = { x: 7.76, y: 1.45, z: 3.45 }
  expect(block(centre)).toEqual(calibrationBox(centre, 0.8, 'slate', 2002))
  expect(bulb(lamp)).toEqual(calibrationSphere(lamp, 0.09, 'glow', 2000))
})

test('the glass and decal fixtures match the room meshes', () => {
  for (const [material, owner, z, depth] of [
    ['glass', 7, 0.5, 0.01],
    ['brick', 47, 0, 1],
  ] as const) {
    const mesh = vintageBox(material, { x: 0, y: 0, z }, { x: 1, y: 1, z: depth }, owner)
    expect(panel(material, owner, z, depth)).toEqual(mesh)
  }
})

test('the stone rim rises above the water on every side and slopes down to the floor', () => {
  const mesh = basin({ bounds: [1, 2, 3, 4], height: 0.2 }, 42)
  for (const [axis, low, high] of [
    [0, 1, 3],
    [2, 2, 4],
  ] as const) {
    const edge = mesh.positions.filter((_, index) => index % 3 === axis && mesh.positions[index - axis + 1]! > 0.2)
    expect(Math.min(...edge)).toBeLessThan(low)
    expect(Math.max(...edge)).toBeGreaterThan(high)
  }
  expect(mesh.positions.some((value, index) => index % 3 === 1 && value === 0)).toBe(true)
})

test('lantern fixtures expose six outward faces at the light position', () => {
  const mesh = vintageBox('glow', { x: 3, y: 2, z: 1 }, { x: 0.25, y: 0.5, z: 0.25 }, 1024)
  expect(mesh.material).toBe('glow')
  expect(mesh.owner).toBe(1024)
  expect(mesh.positions.length).toBe(108)
  const centre = [3, 2, 1]
  for (const [i, normal] of mesh.normals.entries()) {
    const axis = i % 3
    const offset = mesh.positions[i]! - centre[axis]!
    expect(Math.abs(offset)).toBe(axis === 1 ? 0.25 : 0.125)
    if (normal) expect(Math.sign(offset)).toBe(normal)
  }
})

test('yard and harbour posts preserve metres along every upright face', () => {
  for (const y of [2.5, 2.7, 5]) {
    const mesh = vintageBox('wood', { x: 0, y: y / 2, z: 0 }, { x: 0.24, y, z: 0.24 }, 1000)
    for (let index = 0; index < mesh.positions.length / 3; index++) {
      if (mesh.normals[3 * index + 1]) continue
      expect(mesh.uv[2 * index + 1]).toBeCloseTo(mesh.positions[3 * index + 1]!)
    }
  }
})

test('wood grain follows the longest side of each plank face without stretching', () => {
  for (const size of [
    { x: 1.2, y: 0.1, z: 1.05 },
    { x: 0.08, y: 0.1, z: 0.8 },
  ]) {
    const mesh = vintageBox('wood', { x: 0, y: 0, z: 0 }, size, 1)
    for (let start = 0; start < 36; start += 6) {
      const normal = mesh.normals.subarray(start * 3, start * 3 + 3)
      const sides = [size.x, size.y, size.z].filter((_, axis) => !normal[axis])
      const face = mesh.uv.subarray(start * 2, start * 2 + 12)
      expect(Math.max(...face.filter((_, i) => i % 2 === 0))).toBeCloseTo(Math.min(...sides))
      expect(Math.max(...face.filter((_, i) => i % 2 === 1))).toBeCloseTo(Math.max(...sides))
      const tangent = mesh.tangents.subarray(start * 3, start * 3 + 3)
      expect([size.x, size.y, size.z][tangent.findIndex((v) => v !== 0)]).toBe(Math.min(...sides))
    }
  }
})
