import { test, expect } from 'bun:test'
import { readSplats3D } from '../../../src/scene.ts'
import { glb, splatFile } from '../../lib/glb.ts'
for (const normalized of [true, false])
  test('3D-20 splat attributes, normalized ' + normalized, () => {
    const result = readSplats3D('test.glb', glb(splatFile([1, 2, 3, 4, 5, 6], normalized)))
    if (!result.ok) throw new Error(result.problems[0]!.message)
    const part = result.value.splats[0]!
    expect(part.count).toBe(2)
    expect(part.positions).toEqual([1, 2, 3, 4, 5, 6])
    expect(part.rotations.slice(4)).toEqual(normalized ? [0, 0, -1, 0] : [0, 0, 0, 1])
    expect(part.scales.slice(3)).toEqual(
      normalized ? [12 / 255, 15 / 255, 6 / 255] : [0.085, 0.1, 0.04].map(Math.fround),
    )
    expect(part.opacity[1]).toBeCloseTo(normalized ? 0.8 : 0.9)
    expect(part.colours[3]).toBeCloseTo(0.2179052)
    expect(part.colours[4]).toBeCloseTo(0.7820948)
  })
test('3D-21 skin and kernel', () => {
  const file = splatFile([1, 2, 3], false, false, true)
  const { attributes } = file
  const read = () => readSplats3D('test.glb', glb(file))
  const result = read()
  if (!result.ok) throw new Error(result.problems[0]!.message)
  expect(result.value.splats[0]!.joints).toEqual([0, 1, 2, 3])
  expect(result.value.splats[0]!.weights).toEqual([0, 0, 0, 1])
  attributes.JOINTS_1 = attributes.JOINTS_0!
  expect(JSON.stringify(read())).toContain('four joints')
  delete attributes.JOINTS_1
  file.settings.kernel = 'other'
  expect(JSON.stringify(read())).toContain('ellipse kernel')
})
