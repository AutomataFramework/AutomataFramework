import { beforeAll, expect, test } from 'bun:test'
import { createSimulationHost } from '@automataframework/core'
import { wearFiles } from './wear.ts'
import { checked, heroFiles } from '../../3d/tests/lib/figure-fixture.ts'
import { glb } from '../../3d/tests/lib/glb.ts'
import { settings } from '../../3d/tests/features/figures/game.ts'
import { batchStore3D, type Geometry } from '../../3d/src/geometry/batches.ts'
import { readGlb, vertices3D } from '../../3d/src/models/model.ts'
import { loadFigureDraws3D } from '../../3d/src/figure-draw/figures.ts'
import { draws } from '../../3d/src/figure-draw/submit.ts'
import { cloudSurface, coveredSkin, garmentSamples, surfaceRecords } from '../../3d/src/figure-draw/parts/surface.ts'

let keeper: Awaited<ReturnType<typeof wearFiles>>
beforeAll(async () => {
  keeper = await wearFiles(true)
}, 60000)

function projections(part: Geometry, garment: ReturnType<typeof garmentSamples>) {
  let opposite = 0,
    corners = 0
  const { rows } = surfaceRecords(part, undefined, {
    ...garment,
    nearest(point, covered) {
      const hit = garment.nearest(point, covered)!
      const { vertices, offset } = hit.point
      for (let corner = 0; corner < (covered ? 1 : 3); corner++) {
        const start = point.offset + corner * 11
        for (let other = 0; other < (hit.triangle ? 3 : 1); other++) {
          let dot = 0
          for (let i = 3; i < 6; i++) dot += point.vertices[start + i]! * vertices[offset + 11 * other + i]!
          if (!(dot > 0)) opposite++
        }
        corners++
      }
      return hit
    },
  })
  expect(opposite).toBe(0)
  expect(rows.every(Number.isFinite)).toBe(true)
  return { rows, corners }
}

test('keeper.glb selects one same-facing garment triangle per covered skin triangle', () => {
  const model = checked(readGlb('keeper.glb', keeper.bytes))
  const parts = model.meshes.map((mesh) => {
    const { automataLayer: layer, automataSlot } = mesh.extras as { automataLayer: number; automataSlot: string }
    const part = { vertices: vertices3D(mesh), layer, bodyRegions: true }
    if (automataSlot === 'covered') coveredSkin.set(part, true)
    return part
  })
  const skin = parts.find((part) => coveredSkin.get(part))!
  const mask = (model.source.extras as { automataLayerMask: number }).automataLayerMask
  const { rows, corners } = projections(skin, garmentSamples(parts, mask))
  expect(corners).toBe(16668)
  let mixed = 0
  for (let i = 6; i < rows.length; i += 24) if (!rows[i] || rows[i] !== rows[i + 8] || rows[i] !== rows[i + 16]) mixed++
  expect(mixed).toBe(0)

  // The first query builds the tree. Use fresh projectors and the median to tolerate scheduler pauses.
  const times = Array.from({ length: 5 }, () => {
    const garment = garmentSamples(parts, mask)
    const start = performance.now()
    const first = garment.nearest({ vertices: skin.vertices, offset: 0, layer: skin.layer, u: 0, v: 0 }, 0)
    const elapsed = performance.now() - start
    expect(first?.point.layer).toBe(rows[6])
    return elapsed
  })
  expect(times.toSorted((a, b) => a - b)[2]).toBeLessThan(100)
})

test('keeper.splat.glb with wears and no cloth projects onto the facing side of the normalized coat island', async () => {
  const data = Buffer.from(keeper.cloud)
  const end = 20 + data.readUInt32LE(12)
  const source = JSON.parse(data.subarray(20, end).toString())
  delete source.extras
  const attributes = source.meshes[0].primitives[0].attributes
  for (const name of Object.keys(attributes)) if (name.startsWith('_CLOTH_')) delete attributes[name]
  const files = heroFiles('splat')
    .set('bendy.glb', Buffer.from(keeper.bytes))
    .set('bendy.splat.glb', glb({ source, binary: data.subarray(end + 8) }))
  const host = createSimulationHost()
  const read = async (path: string) => new Blob([new Uint8Array(files.get(path)!)])
  await loadFigureDraws3D(batchStore3D(), { manifest: settings, read }, host)
  const parts = draws(host).get('hero')!.parts
  const part = parts[0]!
  const { rows, corners } = projections(part, garmentSamples(parts))
  expect(corners).toBe(904)
  const coat = Array.from(part.regions!.keys()).filter(
    (i) => part.regions![i] === 20 && !cloudSurface.get(part)!.covered![i],
  )
  for (const axis of [4, 5]) {
    const values = coat.map((i) => rows[i * 8 + axis]!)
    expect(Math.min(...values)).toBeCloseTo(0)
    expect(Math.max(...values)).toBeCloseTo(1)
  }
})
