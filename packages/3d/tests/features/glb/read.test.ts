import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { readGlb3D, readModel3D } from '../../../src/scene.ts'
import { crate, glb, image } from '../../lib/glb.ts'
function read(data = crate()) {
  const result = readGlb3D('crate.glb', glb(data))
  if (!result.ok) throw new Error(result.problems[0]!.message)
  return result.value
}
test('3D-14 two primitives retain geometry, sampler and image bytes', () => {
  const model = read()
  expect(model.meshes).toHaveLength(2)
  const face = model.meshes[0]!
  expect(face.positions).toEqual([-1, 1, 0, 1, 1, 0, 1, -1, 0, -1, -1, 0, -1, 1, -2, 1, 1, -2, 1, -1, -2, -1, -1, -2])
  expect(face.normals).toEqual(Array.from({ length: 8 }, () => [0, 0, 1]).flat())
  expect(face.coordinates).toEqual([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1])
  expect(face.indices).toEqual([0, 2, 1, 0, 3, 2])
  expect(face.material.texture).toMatchObject({ mimeType: 'image/png', wrapS: 33071, wrapT: 33071 })
  expect(face.material.texture!.bytes).toEqual(image)
  expect(model.meshes[1]!.material.factor).toEqual([0, 1, 0, 1])
})
test('unskinned nodes bake parent transforms and inverse transpose normals', () => {
  const data = crate()
  data.source.nodes[0]!.translation = [1, 0, 0]
  data.source.nodes.push({ children: [0], scale: [2, 1, 1] })
  data.binary.writeFloatLE(1, data.source.bufferViews[1]!.byteOffset)
  const face = read(data).meshes[0]!
  expect(face.positions.slice(0, 3)).toEqual([0, 1, 0])
  expect(face.normals[0]).toBeCloseTo(1 / Math.sqrt(5))
  expect(face.normals[2]).toBeCloseTo(2 / Math.sqrt(5))
})
for (const [name, reason] of Object.entries({
  short: 'length',
  wrong: 'binary glTF',
  empty: 'no triangle',
  old: 'version',
  extension: 'extension',
  outside: 'outside',
})) {
  test('3D-15 ' + name, () => {
    const file = name + '.glb'
    const result = readGlb3D(file, readFileSync(new URL('../../fixtures/models/' + file, import.meta.url)))
    if (result.ok) throw new Error('Accepted ' + file)
    expect(result.problems).toHaveLength(1)
    const problem = result.problems[0]!
    expect(problem.message).toContain(file)
    expect(problem.message).toContain(reason)
    expect(problem.fix).toContain('Export')
  })
}
test('3D-16 bind pose ignores mesh translation and retains joints, weights and clip', () => {
  const model = read(crate(true))
  const mesh = model.meshes[0]!
  expect(mesh.positions.slice(0, 3)).toEqual([-1, 1, 0])
  expect(model.source.skins[0]!.joints).toEqual([1])
  expect(model.accessor(mesh.attributes.JOINTS_0!)).toEqual(Array(32).fill(0))
  expect(model.accessor(mesh.attributes.WEIGHTS_0!)).toEqual(Array.from({ length: 8 }, () => [1, 0, 0, 0]).flat())
  const clip = model.source.animations[0]!
  expect(clip.name).toBe('rise')
  expect(model.accessor(clip.samplers[0]!.output)).toEqual([0, 0, 0, 0, 2, 0])
})
test('figure defaults to mesh and an explicit splat wins', () => {
  const asset = { id: 'crate', path: 'crate.glb', kind: 'model3D', role: 'figure' } as const
  expect(readModel3D(asset, glb()).ok).toBe(true)
  expect(readModel3D({ ...asset, surface: 'splat' }, glb()).ok).toBe(false)
})
test('refuses unsupported encodings and bad references before upload', () => {
  const cases = [
    (data: ReturnType<typeof crate>) =>
      Object.assign(data.source.meshes[0]!.primitives[0]!, { extensions: { KHR_draco_mesh_compression: {} } }),
    (data: ReturnType<typeof crate>) =>
      Object.assign(data.source.bufferViews[0]!, { extensions: { EXT_meshopt_compression: {} } }),
    (data: ReturnType<typeof crate>) =>
      Object.assign(data.source.materials[0]!.pbrMetallicRoughness.baseColorTexture!, {
        extensions: { KHR_texture_transform: {} },
      }),
    (data: ReturnType<typeof crate>) =>
      Object.assign(data.source.meshes[0]!.primitives[0]!.attributes, { TEXCOORD_1: 2 }),
    (data: ReturnType<typeof crate>) => Object.assign(data.source.accessors[0]!, { count: 1000000 }),
    (data: ReturnType<typeof crate>) => Object.assign(data.source.nodes[0]!, { children: [0] }),
    (data: ReturnType<typeof crate>) => data.binary.writeUInt8(8, data.source.bufferViews[3]!.byteOffset),
  ]
  for (const change of cases) {
    const data = crate()
    change(data)
    expect(readGlb3D('bad.glb', glb(data)).ok).toBe(false)
  }
})
