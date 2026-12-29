import type { Simulation } from '@automataframework/core'
import type { SequenceRun, StepData } from '../sequence-flow/paths.ts'
import type { Leaf } from '../sequence-content/sequence-actions-schema.ts'

type Camera = Extract<Leaf, { type: 'camera2D' | 'camera3D' }>
type Key = Camera['type']
type CameraContext = {
  simulation: Simulation
  run: SequenceRun
  place: { own: StepData }
  event: { tick: number }
  skipping: boolean
}

function camera(key: Key) {
  return Object.freeze({ key, director: (simulation: Simulation) => simulation.plan[key], run: cameraStep })
}

export const cameraSteps = Object.freeze({ camera2D: camera('camera2D'), camera3D: camera('camera3D') })

export function releaseShots(simulation: Simulation, run: SequenceRun) {
  for (const { key, director } of Object.values(cameraSteps)) {
    const id = run[key]
    if (id) director(simulation)?.release(simulation, id, { blendTicks: 0 })
    delete run[key]
  }
}

function cameraStep(step: Camera, { simulation, run, place: { own }, event: { tick }, skipping }: CameraContext) {
  if (own.until !== undefined) return skipping || tick >= Number(own.until)
  const { type, shot } = step
  const director = cameraSteps[type].director(simulation)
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
