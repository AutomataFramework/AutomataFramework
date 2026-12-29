import { outsideCloud } from '../../../../../tests/lib/outside-cloud.ts'
import { createEngine, createSimulationHost } from '@automataframework/core'
import { readSkinnedCloud, registerFigure, updateFigure } from '../../../src/scene.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { boneRows } from '../../../src/geometry/rows.ts'
import { preparedLevels } from '../../../src/figure-draw/splats/levels.ts'
import {
  addFigureDeformer,
  beginDeformation,
  deformFigure,
  frameFor,
} from '../../../src/figure-draw/deform/deformers.ts'
import {
  setFigureOverlay,
  paintFigureOverlay,
  wearGarment,
  surfaceState,
} from '../../../src/figure-draw/overlays/overlays.ts'
import { writeMorphs } from '../../../src/figure-draw/deform/morphs.ts'
import { applyFlexion } from '../../../src/figure-draw/deform/flexion.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { mesh, cloud } from '../figure-live/parts.ts'
import { skeleton, stride } from './walk.ts'

export function replayBytes() {
  const host = createSimulationHost(),
    renderer = fixtureRenderer(host),
    engine = createEngine()
  const live = liveFigures3D(host, batchStore3D(), draws(host))
  const file = outsideCloud()
  const read = readSkinnedCloud('dust.glb', file, skeleton)
  if (!read.ok) throw Error(read.problems[0]!.message)
  const outside = read.value[0]!
  registerFigure(host, 'test', [cloud, { ...mesh, morphs: { reach: mesh.positions } }], skeleton)
  updateFigure(host, 'test', { replace: outside, mask: { points: Uint8Array.from(outside.opacity, (_, i) => i % 4) } })
  live.flush()
  const parts = draws(host).get('test')!.parts
  addFigureDeformer(engine, {
    id: 'step',
    stage: 'beforeSkin',
    order: -1,
    update({ tick, bones, morphs }) {
      bones[0] = 1 - tick / 90
      morphs.reach = tick / 30
    },
  })
  const result: Buffer[] = []
  function append(values: Float32Array | Uint8Array) {
    result.push(Buffer.from(new Uint8Array(values.buffer, values.byteOffset, values.byteLength)))
  }
  const picture = { width: 4, height: 4, bytes: new Uint8Array(64) }
  setFigureOverlay(host, 'test', 3, { id: 'ink', picture })
  paintFigureOverlay(
    host,
    'test',
    3,
    { x: 1, y: 2, width: 2, height: 1 },
    Uint8Array.of(127, 31, 41, 255, 55, 84, 20, 192),
  )
  wearGarment(host, 'test', 2, { picture: { width: 2, height: 1, bytes: Uint8Array.of(0, 255) }, threshold: 0.5 })
  const state = surfaceState.get(parts[0]!)!
  append(state.layers[3]!.picture.bytes)
  append(state.wear.get(2)!.picture.bytes)
  for (const region of preparedLevels.get(parts[0]!)!) {
    for (const level of region.levels)
      if (level.solid) {
        append(level.solid.vertices)
        append(level.solid.skin!)
        append(level.solid.regions!)
      }
    append(region.clear.vertices)
  }
  for (const tick of [19, 42, 19]) {
    beginDeformation(engine, renderer, tick)
    const bones = boneRows([0, 1], stride(tick).matrices)
    deformFigure(renderer, 'test', parts, bones)
    const { frame } = frameFor.get(bones)!
    const rows = new Float32Array(12)
    writeMorphs(parts[1]!, frame.morphs, rows)
    applyFlexion({ kind: 'flexion', joint: 1, direction: [1, 0, 0], gain: 0.5 }, 0, bones, frame.offsets, 0)
    append(bones)
    append(rows)
    append(frame.offsets.subarray(0, 4))
  }
  live.close()
  return Buffer.concat(result)
}
