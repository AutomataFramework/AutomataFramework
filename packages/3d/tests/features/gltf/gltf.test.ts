import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { readGlb } from '../../../src/features/gltf/gltf.ts'
import { broken, crate } from '../../lib/glb.ts'

const file = (path: string): Uint8Array => new Uint8Array(readFileSync(new URL(path, import.meta.url)))
const buffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer

test('the committed fixture models are the ones the writer makes', () => {
  expect(file('../../fixtures/blockout/public/models/crate.glb')).toEqual(crate())
  for (const [name, bytes] of Object.entries(broken)) expect(file(`../../fixtures/models/${name}`)).toEqual(bytes)
})

test('a good .glb reads into one shape: its corners, normals, colours and triangles, moved by its node', () => {
  const read = readGlb('models/crate.glb', buffer(crate()))
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.indices.length).toBe(36)
  expect(read.value.positions.length).toBe(24 * 3)
  const ys = read.value.positions.filter((_, i) => i % 3 === 1)
  expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, 1])
  expect(Array.from(read.value.colors.slice(0, 3)).map((n) => Math.round(n * 100))).toEqual([72, 50, 28])
})

test('a broken .glb names the file and what is wrong, in plain words', () => {
  const said = Object.entries(broken).map(([name, bytes]) => {
    const read = readGlb(`models/${name}`, buffer(bytes))
    return read.ok ? 'read' : read.problems.map((p) => `${p.message} ${p.fix}`).join()
  })
  expect(said).toEqual([
    'models/not-a-model.glb is not a glTF model: it does not start the way a .glb file does. Export models/not-a-model.glb again as a .glb file.',
    'models/cut-short.glb is cut short. Export models/cut-short.glb again as a .glb file.',
    'models/no-mesh.glb has no mesh in it. Export models/no-mesh.glb again as a .glb file.',
  ])
})
