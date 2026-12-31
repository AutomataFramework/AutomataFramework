import { physicalState3D as modernLook } from '../../src/look-engine/physical/look.ts'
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
  const look = modernLook({ lightField, bakedMeshes: new Map() })
  expect(look.nodes).toBeFunction()
  await look.prepare!(scene, async () => {
    throw Error('Unexpected material read')
  })
  await expect(look.update({ bakedMeshes: undefined })).rejects.toThrow('Invalid RGBM PNG')
  await look.update({ bakedMeshes: new Map() })
})
