import { expect, test } from 'bun:test'
import type { DrawList3D } from '@automataframework/3d'
import { vintageBox3D, vintageDefaults3D } from '../src/index.ts'
import { passes3D, prepareSurface3D } from '../src/features/transparency/order.ts'
import type { Command3D } from '../src/features/scene-shaders/scene.ts'
import { decal3D } from '../src/features/decals/decal.ts'

test('RST-89 decals use the wall owner between shadow casters and glass', () => {
  const origin = { x: 0, y: 0, z: 0 }
  const wall = vintageBox3D('brick', origin, { x: 1, y: 1, z: 1 }, 47)
  const meshes = [{ ...wall, material: 'glass', owner: 92 }, { ...wall, material: 'decal-pier' }, wall]
  const pier = { width: 1, height: 1, bytes: new Uint8Array([238, 124, 42, 255]) }
  const passes = passes3D(meshes.map(prepareSurface3D), { ...vintageDefaults3D, textures: { pier } })
  const frame: DrawList3D = {
    projection: new Float32Array(16),
    solid: { background: [], draws: [], program: { pass: 'mesh', vertex: '', fragment: '', wgsl: '' } },
    faded: [],
  }
  const solid: Command3D[] = [],
    after: Command3D[] = []
  const pass = passes(frame, { position3D: { x: 0, y: 0, z: 5 }, target3D: origin }, 640, 360, (item) =>
    solid.push(item),
  )
  pass.finish((item) => after.push(item))
  expect(solid.map((item) => item.vertices[16])).toEqual([47])
  expect(after.map((item) => item.vertices[16])).toEqual([47, 92])
  expect(after[0]!.shader).toBe(decal3D)
  expect(after[0]!.image).toBe(pier)
  expect(after[0]!.blend).toBe(true)
})
