import type { RenderType } from '@automataframework/core'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookPresets } from '../../src/scene.ts'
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

test('frame preparation sees the live film clock and preserves it through a partial update', async () => {
  const film = { time: 0 }
  const frame = adaptLook3D(lookPresets.modern, 'medium', false)
  const samples: number[] = []
  const state = lookState({
    stages,
    physical: { film },
    build(_owner, _features, context) {
      samples.push(context.physical.film!.time!)
      return []
    },
  })
  state.configure(frame)
  const draw = () => {
    state.begin!()
    state.secondaryNodes!({} as RenderType<'owner'>, () => frame, false, true)
  }
  draw()
  film.time = 0.2
  draw()
  await state.update({ physical: { film: { manualEV100: 3 } } })
  draw()
  expect(samples).toEqual([0, 0.2, 0.2])
})
