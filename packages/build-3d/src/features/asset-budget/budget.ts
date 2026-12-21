import { sizes } from '../asset-read/read.ts'
import { triangles } from '../asset-simplify/levels.ts'
import type { Model3D } from '@automataframework/3d/scene'
export const figureTriangles = 20000
export function checkFigure(model: Model3D) {
  check('figure triangles', triangles(model.meshes), figureTriangles)
  for (const image of model.source.images) {
    const bytes = Buffer.from(model.views[image.bufferView!]!)
    check('figure texture side', Math.max(bytes.readUInt32BE(16), bytes.readUInt32BE(20)), sizes.figure)
  }
}
const targets = {
  'prop-small': [1500, 400, 10],
  prop: [4000, 1000, 14],
  'prop-large': [12000, 3000, 24],
  structure: [20000, 5000, 40],
  tree: [6000, 1500, 24],
  foliage: [3000, 800, 14],
  soft: [3000, 800, 14],
} as const
export type Kind = keyof typeof targets
export function limits(kind: Kind) {
  const [lod0, lod1, far] = targets[kind]
  const side = sizes[kind]
  return { lod0, lod1, far, side, textureBytes: 3 * 4 * side * side + atlasBytes }
}
const atlasBytes = 2 * 512 * 512 * 4
function check(label: string, actual: number, limit: number) {
  if (actual > limit) throw Error(label + ' uses ' + actual + ' but the limit is ' + limit + '.')
}
export function measure(kind: Kind, model: Model3D, near: Model3D['meshes'], middle: Model3D['meshes']) {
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
