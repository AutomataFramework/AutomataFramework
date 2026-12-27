import { expect, test } from 'bun:test'
import { boneRows as makeBoneRows, jointLimit } from '../../../src/index.ts'
import { boneRows } from '../../../src/shaders/shared/skin.ts'
import { readGlb, readRig, remapJoints } from '../../../src/scene.ts'
import { bendyFull87, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

test('RST-102 both rig readers keep 128 joints and name both counts at 129', () => {
  const file = 'figure.glb'
  const model = checked(readGlb(file, glb(bendyFull87())))
  const { nodes, skins } = model.source
  const skin = skins[0]!
  delete skin.inverseBindMatrices
  function append() {
    skin.joints.push(nodes.push({ name: 'extra' + nodes.length, children: [] }) - 1)
  }
  while (skin.joints.length < 128) append()
  const rig = checked(readRig(model, file))
  expect(rig.joints).toHaveLength(128)
  expect(checked(remapJoints(rig, model, file))).toEqual([...Array(128).keys()])
  append()
  for (const result of [readRig(model, file), remapJoints(rig, model, file)]) {
    if (result.ok) throw Error('Accepted 129 joints')
    expect(result.problems.map(({ message }) => message)).toEqual([
      'figure.glb has 129 joints and a figure can have 128.',
    ])
  }
})

test('RST-102 both shader blocks read the same three vec4 columns per joint', () => {
  const matrices = [...Array(32).keys()]
  const rows = new Float32Array(24)
  expect(makeBoneRows([1, 0], matrices, rows)).toBe(rows)
  expect([...rows]).toEqual([16, 20, 24, 28, 17, 21, 25, 29, 18, 22, 26, 30, 0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14])
  expect(makeBoneRows([1], matrices).byteLength).toBe(48)
  expect(makeBoneRows(Array(jointLimit).fill(0), matrices).byteLength).toBe(6144)
  expect(boneRows).toMatchObject({ type: 'vec4', length: jointLimit * 3 })
  expect(() => makeBoneRows([2], matrices)).toThrow('missing joint 2')
  expect(() => makeBoneRows([1], matrices, new Float32Array(11))).toThrow('destination')
})
