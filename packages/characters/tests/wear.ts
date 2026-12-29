import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bakeDigest, bakeModel, findLayerLeaks } from '@automataframework/3d/bake'
import { readSplats } from '@automataframework/3d/scene'
import type { Result } from '@automataframework/core'
import { authorFigure, appearance } from '../src/author.ts'
import { expected } from './figure-input.ts'
import { files } from './files.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
export async function wearFiles(wears: boolean) {
  const file = new URL('./fixtures/author/keeper.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(file, 'utf8')))
  const outfit = recipe.outfit.map((garment, index) => (index === 3 ? { ...garment, wears } : garment))
  const { bytes } = checked(await authorFigure(recipe.base, { ...recipe, outfit }, files))
  return bakeKeeper(bytes, wears)
}

function bakeKeeper(bytes: Uint8Array, wears: boolean) {
  const options = {
    count: 5000,
    seed: 1,
    density: { face: 4, hands: 3 },
    names: { names: 'humanoid' as const },
    interpolateBindings: true,
  }
  const cloud = checked(bakeModel('keeper.glb', bytes, options))
  return { bytes, cloud, wears }
}

export function wearReport({ bytes, cloud, wears }: ReturnType<typeof bakeKeeper>) {
  const model = checked(readSplats('keeper.splat.glb', cloud))
  const part = model.splats[0]!
  const attribute = model.source.meshes[0]!.primitives[0]!.attributes['_COVERED']
  const accessor = attribute === undefined ? undefined : model.source.accessors[attribute]
  const { covered } = part
  const result = {
    mesh: bakeDigest(bytes),
    bake: bakeDigest(cloud),
    count: part.count,
    kept: covered?.filter(Boolean).length ?? 0,
    layers: [...new Set(covered)],
    lining: part.regions!.some((region, i) => region === 19 && covered?.[i] === 4),
    format: accessor ? [accessor.componentType, accessor.type] : null,
  }
  if (!wears) return { ...result, intact: null, leaks: null }

  // Keep a positive control alongside rest, where the fitted coat is intact.
  const inspect = (data: Uint8Array) =>
    findLayerLeaks(bytes, data, { poses: ['rest', 'hips.x.least'], width: 64, height: 128 })
  const report = inspect(cloud)
  // Move the hidden points through the coat. They cannot contribute to the intact leak report.
  const shifted = cloud.slice()
  const view = new DataView(shifted.buffer, shifted.byteOffset)
  const positions = model.source.meshes[0]!.primitives[0]!.attributes.POSITION!
  const range = model.source.bufferViews[model.source.accessors[positions]!.bufferView!]!
  const offset = 28 + view.getUint32(12, true) + (range.byteOffset ?? 0)
  covered?.forEach((layer, i) => {
    if (layer) view.setFloat32(offset + 12 * i + 8, 0.4, true)
  })
  const intact = JSON.stringify(inspect(shifted)) === JSON.stringify(report)

  return { ...result, intact, leaks: report.length }
}

if (import.meta.main) {
  const bytes = readFileSync(0)
  assert.equal(bakeDigest(bytes), expected['keeper.glb'])
  const plain = wearReport(bakeKeeper(bytes, false))
  const worn = wearReport(await wearFiles(true))
  console.log(JSON.stringify({ worn, plain }))
}
