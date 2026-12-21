import { test, expect } from 'bun:test'
import { readSplats3D, readGlb3D, readSkin3D, readRig3D, compose3D } from '../../../src/scene.ts'
import { bendy, bendyHeavy, bendyHeavyMoving, bendyFull, bendyFull87, checked } from '../../lib/figure-fixture.ts'
import { glb, splatFile } from '../../lib/glb.ts'

const file = 'hero.glb'
const model = () => checked(readGlb3D(file, glb(bendy())))
test('FIG-1 seven joints and six boxes keep their bind transforms and weights', () => {
  const mesh = model()
  const { joints, primitives } = checked(readSkin3D(mesh, file))
  expect(joints.map((joint) => joint.name)).toEqual([
    'pelvis',
    'spine_01',
    'head',
    'upperarm_l',
    'hand_l',
    'upperarm_r',
    'hand_r',
  ])
  expect(joints.map((joint) => joint.parent)).toEqual([-1, 0, 1, 1, 3, 1, 5])
  const offsets: [number, number][] = [
    [0, 0],
    [0, -1],
    [0, -2.5],
    [1, -1.5],
    [3, -1.5],
    [-1, -1.5],
    [-3, -1.5],
  ]
  for (const [index, joint] of joints.entries()) {
    const [x, y] = offsets[index]!
    expect([...joint.inverseBind].map((value) => value || 0)).toEqual([2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, x, y, 0, 1])
  }
  const part = primitives[0]!
  expect(mesh.meshes[0]!.indices.length).toBe(72 * 3)
  expect(part.weights.length).toBe(72 * 3 * 4)
  for (let vertex = 0; vertex < 216; vertex++) {
    const start = 4 * vertex
    const joint = [0, 2, 3, 4, 5, 6][Math.floor(vertex / 36)]!
    expect(part.joints.slice(start, start + 4)).toEqual([joint, joint || 1, 0, 0])
    const blend = !joint && mesh.meshes[0]!.positions[vertex * 3 + 1]! > 0
    expect(part.weights.slice(start, start + 4)).toEqual(blend ? [0.25, 0.75, 0, 0] : [1, 0, 0, 0])
  }
  delete mesh.source.skins[0]!.inverseBindMatrices
  mesh.accessor(mesh.meshes[0]!.attributes.WEIGHTS_0!)[0] = 3
  const normalized = checked(readSkin3D(mesh, file))
  expect(normalized.joints[0]!.inverseBind).toEqual(compose3D({ x: 0, y: 0, z: 0 }))
  expect(normalized.primitives[0]!.weights[0]).toBe(1)
})
function refuse(pattern: RegExp, change: (mesh: ReturnType<typeof model>) => void) {
  const mesh = model()
  change(mesh)
  const result = readRig3D(mesh, file)
  if (result.ok) throw new Error('accepted broken skin')
  expect(result.problems).toHaveLength(1)
  expect(result.problems[0]!.message).toContain(file)
  expect(result.problems[0]!.message).toMatch(pattern)
  expect(result.problems[0]!.fix.length).toBeGreaterThan(0)
}
test('FIG-2 invalid skin data names the file, cause and repair', () => {
  refuse(/no skin/, (mesh) => {
    delete mesh.source.nodes[0]!.skin
  })
  refuse(/two different skins/, ({ source }) => {
    source.skins.push(source.skins[0]!)
    source.scenes[0]!.nodes.push(source.nodes.push({ mesh: 0, skin: 1, children: [] }) - 1)
  })
  refuse(/four joints/, (mesh) => {
    mesh.meshes[0]!.attributes.JOINTS_1 = 0
  })
  refuse(/outside/, (mesh) => {
    mesh.accessor(mesh.meshes[0]!.attributes.JOINTS_0!)[0] = 7
  })
  refuse(/weights/, (mesh) => {
    mesh.accessor(mesh.meshes[0]!.attributes.WEIGHTS_0!).fill(0, 0, 4)
  })
  refuse(/^hero\.glb has 129 joints and a figure can have 128\.$/, ({ source }) => {
    delete source.skins[0]!.inverseBindMatrices
    for (let index = 7; index < 129; index++)
      source.skins[0]!.joints.push(source.nodes.push({ name: 'extra' + index, children: [] }) - 1)
  })
})
test('fixture variants retain the weighted skeleton and extra joints for preparation', () => {
  for (const [make, total, active, size] of [
    [bendyHeavy, 31, 7, 4096],
    [bendyHeavyMoving, 31, 7, 4096],
    [bendyFull, 63, 63, 1024],
    [bendyFull87, 87, 63, 1024],
  ] as const) {
    const mesh = checked(readGlb3D(file, glb(make())))
    const skin = checked(readSkin3D(mesh, file))
    expect(skin.joints.length).toBe(total)
    const { joints, weights } = skin.primitives[0]!
    expect(new Set(joints.filter((_, index) => weights[index]! > 0)).size).toBe(active)
    expect(Buffer.from(mesh.meshes[0]!.material.texture!.bytes).readUInt32BE(16)).toBe(size)
    expect(checked(readRig3D(mesh, file)).joints).toHaveLength(total)
  }
})

test('editing skin indices leaves the cached accessor intact', () => {
  const mesh = model()
  checked(readSkin3D(mesh, file)).primitives[0]!.joints[0] = 6
  expect(mesh.accessor(mesh.meshes[0]!.attributes.JOINTS_0!)[0]).toBe(0)
})

test('dual surfaces read their own skins independently', () => {
  const { source, binary, attributes } = splatFile(Array(24).fill(0), false, true, true)
  const triangles = source.meshes[0]!.primitives.slice(0, -1)
  for (const primitive of triangles) {
    primitive.attributes.JOINTS_0 = attributes.JOINTS_0!
    primitive.attributes.WEIGHTS_0 = attributes.WEIGHTS_0!
  }
  const meshes = [{ primitives: triangles }, { primitives: source.meshes[0]!.primitives.slice(-1) }]
  const nodes = [{ mesh: 0, skin: 0 }, { mesh: 1, skin: 1 }, ...['a', 'b', 'c', 'd'].map((name) => ({ name }))]
  const skins = [{ joints: [2, 3, 4, 5] }, { joints: [5, 4, 3, 2] }]
  const bytes = glb({ source: { ...source, meshes, nodes, skins }, binary })
  const mesh = checked(readGlb3D(file, bytes))
  const splats = checked(readSplats3D(file, bytes))
  expect(checked(readSkin3D(mesh, file)).joints[0]!.name).toBe('a')
  expect(checked(readSkin3D(splats, file)).joints[0]!.name).toBe('d')
})
