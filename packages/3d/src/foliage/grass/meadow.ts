import type { Manifest, QualityLevel } from '@automataframework/core'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import type { DrawList } from '../../draw/list.ts'
import { buildGeometry } from '../../figure-draw/render/geometry.ts'
import { plantedGeometry } from '../../render-graph/surfaces/cache.ts'
import { batchFloats, figureOffset } from '../../shaders/shared/layout.ts'
import { sectorsSchema } from '../../scene/sectors/sectors.ts'
import type { Patch } from '../scatter.ts'
import { placements } from '../instances.ts'
import { grassBlade } from './blades.ts'

export type Parts = (shape: { asset: string; surface: 'mesh' }) => readonly Geometry[]
type Meadow = { patches: readonly Patch[]; parts: Parts }
export const meadows = attachment<object, Meadow>()

export async function loadMeadow(
  states: Iterable<object>,
  manifest: Pick<Manifest, 'content' | 'assets'>,
  read: (path: string) => Promise<Blob>,
  parts: Parts,
  sceneId?: string,
) {
  const plans = manifest.content.filter(({ kind }) => kind === 'sectors3D')
  const plan = plans.find(({ id }) => id === sceneId) ?? (plans.length === 1 ? plans[0] : undefined)
  if (!plan) return
  const { sectors } = sectorsSchema.parse(JSON.parse(await (await read(plan.path)).text()))
  const patches = sectors.filter((sector) => sector.components?.foliage3D)
  if (!patches.length) return
  const blade = grassBlade()
  const hasGrassModel = manifest.assets.some(({ id, kind }) => id === 'grass' && kind === 'model3D')
  const models: Parts = (shape) => (shape.asset === 'grass' && !hasGrassModel ? [blade] : parts(shape))
  for (const state of states) meadows.set(state, { patches, parts: models })
}

export function meadowView(state: object | undefined, level: QualityLevel, cap: number) {
  const meadow = state && cap && meadows.get(state)
  if (!meadow) return
  const batches: Batch[] = []
  for (const { model, instances } of placements(meadow.patches, level, cap)) {
    for (const geometry of meadow.parts({ asset: model, surface: 'mesh' })) {
      const uniforms = new Float32Array(batchFloats)
      uniforms[figureOffset.sunWeight] = 1
      uniforms[figureOffset.owner] = instances[15]!
      const batch = { geometry, uniforms, instances }
      plantedGeometry.set(batch, buildGeometry(geometry, false, false, instances))
      batches.push(batch)
    }
  }
  return {
    append(draws: DrawList) {
      for (const batch of batches) batch.uniforms.set(draws.projection)
      return { ...draws, solid: { ...draws.solid, draws: draws.solid.draws.concat(batches) } }
    },
    destroy() {
      for (const batch of batches) {
        plantedGeometry.get(batch)?.dispose()
        plantedGeometry.delete(batch)
      }
      batches.length = 0
    },
  }
}
