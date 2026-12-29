import {
  entitiesOf,
  hostOf,
  findSubject,
  normalize3D,
  scale3D,
  subtract3D,
  type Entity,
  type Simulation,
  type SimulationView,
  type Subject,
  type TraitDefinition,
  type Vector3D,
} from '@automataframework/core'
import { registeredFigure } from '../../figure-content/play.ts'
import { eyeMarkerHeight } from '../../figure-content/eyes.ts'
import { rig } from '../../rig/rig.ts'
import { pose } from '../../rig/pose.ts'
import { forward } from '../../cameras/angles.ts'
import { followTarget, seconds } from '../../follow-look/state.ts'
import type { CameraTarget } from '../../camera-content/settings.ts'

/** Supplies motion for a subject, or returns undefined to let the next source try. */
export type CameraTargetSource = (simulation: Simulation | SimulationView, subject: Entity) => CameraTarget | undefined

const sources = Symbol('camera target sources')
function providers(simulation: Simulation) {
  return hostOf(simulation.state).parts.get(sources) as Set<CameraTargetSource> | undefined
}

/**
 * Registers a target provider for this world and returns its removal function. Providers are never saved.
 * @param simulation - World receiving the provider.
 * @param source - Provider called in registration order.
 */
export function addCameraTargetSource(simulation: Simulation, source: CameraTargetSource): () => void {
  const registered = providers(simulation) ?? new Set<CameraTargetSource>()
  hostOf(simulation.state).parts.set(sources, registered)
  registered.add(source)
  return () => {
    registered.delete(source)
  }
}

/** Returns bind-pose camera measurements for a spawned figure.
 * @param simulation - World containing the figure.
 * @param subject - Figure entity.
 */
export function figureCameraView(simulation: Simulation, subject: Entity) {
  const figureId = subject.get(rig)?.figure
  if (!figureId) return
  const figure = registeredFigure(simulation.entities, figureId)
  if (!figure) return
  if (figure.view) return figure.view
  const eyeHeight = eyeMarkerHeight(figure.rig, figure.sockets) ?? figure.bindEyeHeight
  if (eyeHeight !== undefined) return { eyeHeight }
}

function provided(simulation: Simulation, entity: Entity) {
  for (const source of providers(simulation) ?? []) {
    const target = source(simulation, entity)
    if (target) return target
  }
}

export function resolveTarget(
  simulation: Simulation,
  subject: Subject | undefined,
  previous3D?: Vector3D,
  previousKey?: string,
) {
  const found = subject === undefined || subject === -1 ? undefined : findSubject(simulation, subject)
  const entity =
    found?.entity ?? (typeof subject === 'number' && simulation.entities.has(subject) ? subject : undefined)
  const supplied = entity !== undefined ? provided(simulation, entity) : undefined
  const root = entity?.get(pose)?.root
  const position3D =
    found && 'z' in found.place
      ? found.place
      : root
        ? { x: root[12]!, y: root[13]!, z: root[14]! }
        : { x: 0, y: 0, z: 0 }
  const index = entity !== undefined ? entitiesOf(simulation.entities).indexOf(entity) : -1
  const key = found?.key ?? (entity !== undefined ? 'entity:#' + index : String(subject ?? ''))
  const direction = simulation.plan.traits.get('facing3D') as TraitDefinition<Vector3D> | undefined
  const facing =
    (direction && entity?.get(direction)) ??
    (root ? normalize3D({ x: root[8]!, y: root[9]!, z: root[10]! }) : forward(0))
  const velocity =
    previous3D && (previousKey === undefined || previousKey === key)
      ? scale3D(subtract3D(position3D, previous3D), 1 / seconds)
      : undefined
  const target = supplied ?? { ...followTarget(position3D, facing, velocity), body: String(subject ?? '') }
  const view = entity !== undefined ? figureCameraView(simulation, entity) : undefined
  return {
    key,
    found: !!found || !!supplied || !!root,
    target: { ...view, ...target, subject: index },
  }
}
