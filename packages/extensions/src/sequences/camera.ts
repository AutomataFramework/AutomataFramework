import type { Simulation } from '@automataframework/core'
import type { SequenceRun, StepData } from '../sequence-flow/paths.ts'
import type { Leaf } from '../sequence-content/sequence-actions-schema.ts'

export function releaseShots(simulation: Simulation, run: SequenceRun) {
  for (const key of ['camera2D', 'camera3D'] as const) {
    const id = run[key]
    if (id) simulation.plan[key]?.release(simulation, id, { blendTicks: 0 })
    delete run[key]
  }
}
export function cameraStep(
  simulation: Simulation,
  run: SequenceRun,
  step: Extract<Leaf, { type: 'camera2D' | 'camera3D' }>,
  own: StepData,
  tick: number,
  skipping: boolean,
) {
  if (own.until !== undefined) return skipping || tick >= Number(own.until)
  const { type, shot } = step
  const director = simulation.plan[type]
  if (!director) throw Error('Register a director for ' + type + '.')
  const previous = run[type]
  if ('release' in shot) {
    if (previous)
      director.release(simulation, previous, {
        ...(shot.ease && { ease: shot.ease }),
        ...(shot.blendTicks !== undefined && { blendTicks: shot.blendTicks }),
      })
    delete run[type]
  } else {
    const owner = run.file + '/' + (run.player ?? 'all')
    director.use(simulation, owner, shot)
    run[type] = owner
  }
  const ticks = step.ticks ?? shot.blendTicks ?? director.blendTicks?.(simulation) ?? 0
  own.until = tick + ticks
  return skipping || ticks === 0
}
