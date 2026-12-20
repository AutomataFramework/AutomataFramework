import { test, expect } from 'bun:test'
import { readGlb3D, readSplats3D, readRig3D, remapJoints3D, multiply3D, compose3D } from '../../../src/scene.ts'
import { bendy, bendyMixamo, checked } from '../../lib/figure-fixture.ts'
import { glb, splatFile } from '../../lib/glb.ts'
const file = 'hero.glb'
const model = () => checked(readGlb3D(file, glb(bendy())))
test('FIG-5 both skeletons have the same local rest and bind pose', () => {
  const rig = checked(readRig3D(model(), file))
  expect(checked(readRig3D(checked(readGlb3D(file, glb(bendyMixamo()))), file))).toEqual(rig)
  expect(rig.joints.map((joint) => joint.name)).toEqual([
    'hips',
    'spineLower',
    'head',
    'upperArmLeft',
    'handLeft',
    'upperArmRight',
    'handRight',
  ])
  expect(rig.joints[0]!.scale3D).toEqual({ x: 0.5, y: 0.5, z: 0.5 })
  const identity = compose3D({ x: 0, y: 0, z: 0 })
  for (const [index, joint] of rig.joints.entries()) {
    expect(joint.parent).toBeLessThan(index)
    const local = compose3D(joint.position3D, joint.rotation3D, joint.scale3D)
    expect(multiply3D(rig.joints[joint.parent]?.bind ?? identity, local)).toEqual(joint.bind)
    expect(multiply3D(joint.bind, joint.inverseBind)).toEqual(identity)
  }
})
test('FIG-5 plain intermediate nodes fold in parent order and cannot be animated', () => {
  const mesh = model()
  const { nodes, animations, skins } = mesh.source
  nodes[3]!.children[0] =
    nodes.push({ name: 'Pivot', children: [4], rotation: [1, 0, 0, 0], translation: [0, 1, 0] }) - 1
  skins[0]!.joints.reverse()
  const { joints } = checked(readRig3D(mesh, file))
  expect(joints.map((joint) => joint.name)).toEqual([
    'hips',
    'spineLower',
    'upperArmRight',
    'handRight',
    'upperArmLeft',
    'handLeft',
    'head',
  ])
  expect(joints.at(-1)!.position3D.y).toBe(-0.5)
  expect(joints.at(-1)!.rotation3D.x).toBe(1)
  animations[0]!.channels[0]!.target.node = nodes.length - 1
  const result = readRig3D(mesh, file)
  if (result.ok) throw new Error('accepted animated pivot')
  expect(result.problems[0]!.message).toContain('Pivot')
})
test('FIG-6 reversed splat skin maps to the mesh rig by name', () => {
  const rig = checked(readRig3D(model(), file))
  const { source, binary } = splatFile(undefined, false, false, true)
  const nodes = [{ mesh: 0, skin: 0 }, ...rig.joints.map(({ name }) => ({ name }))]
  const skins = [{ joints: [7, 6, 5, 4, 3, 2, 1] }]
  const splats = checked(readSplats3D(file, glb({ source: { ...source, nodes, skins }, binary })))
  expect(checked(remapJoints3D(rig, splats, file))).toEqual([6, 5, 4, 3, 2, 1, 0])
  splats.source.nodes[7]!.name = 'tail'
  const result = remapJoints3D(rig, splats, file)
  if (result.ok) throw new Error('accepted unknown joint')
  expect(result.problems[0]!.message).toContain('tail')
})

test('dependent nonzero columns cannot define a rest rotation', () => {
  const mesh = model()
  mesh.source.nodes[2]!.matrix = [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const result = readRig3D(mesh, file)
  if (result.ok) throw new Error('accepted singular rest transform')
  expect(result.problems[0]!.message).toContain('singular transform on hips')
})
test('animated ancestors with empty names identify the node by index', () => {
  const mesh = model()
  mesh.source.nodes[1]!.name = ''
  mesh.source.animations[0]!.channels[0]!.target.node = 1
  const result = readRig3D(mesh, file)
  if (result.ok) throw new Error('accepted animated ancestor')
  expect(result.problems[0]!.message).toContain('animates 1 above hips')
})
