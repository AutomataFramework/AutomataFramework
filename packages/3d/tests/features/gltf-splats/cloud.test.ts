import { test, expect } from 'bun:test'
import { outsideCloud } from '../../../../../tests/lib/outside-cloud.ts'
import { createSimulationHost } from '@automataframework/core'
import { readSkinnedCloud, registerFigure } from '../../../src/scene.ts'
import { preparedLevels } from '../../../src/figure-draw/splats/levels.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { glb, splatFile } from '../../lib/glb.ts'
import { rig } from '../figure-live/parts.ts'

const skeleton = { joints: ['left', 'right', 'top', 'base'].map((name) => Object.assign({}, rig.joints[0]!, { name })) }
test('outside clouds use the live figure levels', () => {
  const bytes = outsideCloud()
  const result = readSkinnedCloud('dust.glb', bytes, skeleton)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const cloud = result.value[0]!
  expect([cloud.joints[0], cloud.joints[64]]).toEqual([0, 1])
  const host = createSimulationHost()
  const live = liveFigures3D(host, referenceBackend3D(), draws(host))
  registerFigure(host, 'dust', result.value, skeleton)
  const regions = preparedLevels.get(draws(host).get('dust')!.parts[0]!)!
  expect(regions).toHaveLength(2)
  for (const region of regions) {
    expect(region.levels).toHaveLength(3)
    expect(region.levels[0]!.solid?.vertices.length).toBe(12 * 16)
    expect(region.levels[0]!.count).toBe(4)
  }
  live.close()
  expect(JSON.stringify(readSkinnedCloud('dust.glb', bytes, rig))).toContain('unknown joint')
})
test('skin4 normalizes weights and rotations and reports the bad point', () => {
  const file = splatFile([1, 2, 3, 4, 5, 6], false, false, true)
  const read = () => readSkinnedCloud('cloud.glb', glb(file), skeleton)
  function write(name: string, index: number, value: number) {
    const entry = file.source.accessors[file.attributes[name]!]!
    file.binary.writeFloatLE(value, file.source.bufferViews[entry.bufferView]!.byteOffset + 4 * index)
  }
  const prefix = 'KHR_gaussian_splatting:'
  write('WEIGHTS_0', 7, 0.998)
  write(prefix + 'ROTATION', 7, 2)
  const result = read()
  if (!result.ok) throw Error(result.problems[0]!.message)
  expect(result.value[0]!.regions).toEqual(new Uint8Array(2))
  expect(result.value[0]!.weights[7]).toBe(1)
  expect(result.value[0]!.rotations[7]).toBe(1)
  for (const [key, index, value, pattern] of [
    ['WEIGHTS_0', 7, 0.96, /point 1.*sum/],
    ['WEIGHTS_0', 7, -1, /point 1.*negative/],
    [prefix + 'ROTATION', 7, 0, /point 1.*rotation/],
    [prefix + 'SCALE', 4, 0, /point 1.*scales/],
    [prefix + 'OPACITY', 1, 2, /opacity.*point 1/],
  ] as const) {
    write(key, index, value)
    expect(JSON.stringify(read())).toMatch(pattern)
    write(key, index, 1)
  }
  file.source.accessors[file.attributes.WEIGHTS_0!]!.type = 'VEC3'
  expect(read().ok).toBe(false)
  expect(JSON.stringify(readSkinnedCloud('wrong.ply', new Uint8Array(), skeleton))).toMatch(
    /glTF.*KHR_gaussian_splatting/,
  )
})
