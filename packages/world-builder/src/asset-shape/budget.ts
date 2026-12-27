import { modelBudgets } from '@automataframework/core'
import { sizes } from './read.ts'
import type { Model } from '@automataframework/3d/scene'
export const triangles = (meshes: Model['meshes']) => meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0)
/** Limits the triangle count of a figure model. */
export const { figureTriangles } = modelBudgets()
export function checkFigure(model: Model) {
  check('figure triangles', triangles(model.meshes), figureTriangles)
  for (const image of model.source.images) {
    const bytes = Buffer.from(model.views[image.bufferView!]!)
    check('figure texture side', Math.max(bytes.readUInt32BE(16), bytes.readUInt32BE(20)), sizes.figure)
  }
}
export type Kind = keyof ReturnType<typeof modelBudgets>['targets']
export const { limits } = modelBudgets()
const atlasBytes = 2 * 512 * 512 * 4
function check(label: string, actual: number, limit: number) {
  if (actual > limit) throw Error(label + ' uses ' + actual + ' but the limit is ' + limit + '.')
}
export function measure(kind: Kind, model: Model, near: Model['meshes'], middle: Model['meshes']) {
  const max = limits(kind)
  let textureBytes = atlasBytes
  for (const image of model.source.images) {
    const bytes = Buffer.from(model.views[image.bufferView!]!)
    const width = bytes.readUInt32BE(16),
      height = bytes.readUInt32BE(20)
    check(kind + ' texture side', Math.max(width, height), max.side)
    textureBytes += 4 * width * height
  }
  const lod0 = triangles(near),
    lod1 = triangles(middle)
  check(kind + ' lod0 triangles', lod0, max.lod0)
  check(kind + ' lod1 triangles', lod1, max.lod1)
  check(kind + ' texture bytes', textureBytes, max.textureBytes)
  return { lod0, lod1, textureBytes, limits: max }
}
const tiers = [
  ['low', 150000, 96],
  ['medium', 400000, 192],
  ['high', 1000000, 384],
  ['ultra', 3000000, 1024],
] as const
export function totals(sector: string, assets: string[], read: (id: string) => ReturnType<typeof measure>) {
  const unique = new Map([...new Set(assets)].map((id) => [id, read(id)]))
  const textureBytes = [...unique.values()].reduce((sum, budget) => sum + budget.textureBytes, 0)
  return tiers.map(([tier, max, megabytes]) => {
    const count = assets.reduce((sum, id) => sum + unique.get(id)![tier === 'low' ? 'lod1' : 'lod0'], 0)
    check(sector + ' ' + tier + ' triangles', count, max)
    check(sector + ' ' + tier + ' texture bytes', textureBytes, megabytes * 1024 * 1024)
    return { sector, tier, triangles: count, textureBytes }
  })
}
