import { panel } from '../fixtures/room.ts'
import { expect, test } from 'bun:test'
import type { DrawList } from '@automataframework/3d'
import { vintageDefaults } from '../../src/vintage.ts'
import { passes3D, prepareMaterial3D } from '../../src/vintage/figures/order.ts'
import type { Command3D } from '../../src/vintage/scene/scene.ts'
import { vintageDecal as decal3D } from '../../src/shaders/vintage/scene/scene.ts'

test('RST-89 decals use the wall owner between shadow casters and glass', () => {
  const origin = { x: 0, y: 0, z: 0 }
  const wall = panel('brick', 47, 0, 1)
  const meshes = [{ ...wall, material: 'glass', owner: 92 }, { ...wall, material: 'decal-pier' }, wall]
  const pier = { width: 1, height: 1, bytes: new Uint8Array([238, 124, 42, 255]) }
  const passes = passes3D(
    meshes.map((mesh) => prepareMaterial3D(mesh)),
    { ...vintageDefaults, textures: { pier } },
  )
  const frame: DrawList = {
    projection: new Float32Array(16),
    solid: { background: [], draws: [], program: { pass: 'mesh' } },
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
