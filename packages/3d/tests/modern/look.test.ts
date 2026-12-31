import * as stages from '../../src/look-engine/physical/nodes.ts'
import { lookState } from '../../src/look-engine/state/state.ts'
import { lookNodes } from '../../src/look-engine/graph/graph.ts'
import { test, expect } from 'bun:test'

test('Modern loads region maps on stage preparation unless the game supplies its own', async () => {
  const lightField = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [],
    coefficients: new Float32Array(),
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
    lightmaps: { hall: new Uint8Array(12) },
  }
  const scene = { meshes: [] }
  const look = lookState({ stages, physical: { lightField, bakedMeshes: new Map() }, build: lookNodes })
  expect(look.nodes).toBeFunction()
  await look.prepare!(scene, async () => {
    throw Error('Unexpected material read')
  })
  await expect(look.update({ physical: { bakedMeshes: undefined } })).rejects.toThrow('Invalid RGBM PNG')
  await look.update({ physical: { bakedMeshes: new Map() } })
})
