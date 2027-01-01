import type { QualityLevel } from '@automataframework/core'
import { bladeLimits } from '../appearance/later/passes.ts'
import { scatter, type Patch } from './scatter.ts'

export function placements(patches: readonly Patch[], level: QualityLevel, grassBlades: number) {
  let left = Math.min(bladeLimits[level], grassBlades)
  const groups = []
  for (const patch of patches) {
    if (!left) break
    const plants = patch.components?.foliage3D
    if (!plants) continue
    const instances = scatter(patch, left)
    if (instances.length) groups.push({ model: plants.model, instances })
    left -= instances.length / 16
  }
  return groups
}
