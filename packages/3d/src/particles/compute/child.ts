import {
  gameTick,
  rendererShared,
  type Renderer,
  type SimulationView,
  secondsFromTicks,
  type Emitter,
  type EmitterTime,
  type Vector3D,
} from '@automataframework/core'

export type Request = { file: Emitter; time: EmitterTime; impact: { position3D?: Vector3D | undefined } }
export type Parent = { file: Emitter; count: number; ordinal: number }
type Pending = Request & { parent: Parent }

export const offspring = rendererShared<Map<string, Pending>>('particle children', {
  create: () => new Map(),
  shutdown: (pending) => pending.clear(),
})

export function particleFamily(renderer: Renderer, simulation: SimulationView) {
  return {
    pending: renderer.shared(offspring),
    tick: gameTick(simulation),
    tickProgress: renderer.tickProgress,
    lookup: (id: string) =>
      renderer.manifest?.content.some((entry) => entry.kind === 'emitter' && entry.id === id)
        ? simulation.content<Emitter>('emitter', id)
        : undefined,
  }
}

export function remember(
  pending: Map<string, Pending>,
  request: Request,
  parent: Parent,
  lookup: (id: string) => Emitter | undefined,
) {
  const { file, ordinal } = parent
  const id = file.gpu?.child
  if (!id || id === file.id) return
  const key = [file.id, file.seed, request.time.startTick, ordinal].join('/')
  const child = pending.get(key)?.file ?? lookup(id)
  if (child) pending.set(key, { ...request, file: child, parent })
}

export function children(pending: Map<string, Pending>, tick: number, tickProgress: number) {
  const active = []
  for (const [key, request] of pending) {
    const {
      time: { startTick },
      file,
      parent,
    } = request
    const age = secondsFromTicks(tick - startTick + tickProgress) - parent.file.life
    if (age >= file.life || tick < startTick) pending.delete(key)
    else if (age >= 0) active.push({ ...request, age, time: { tick, tickProgress, startTick } })
  }
  return active
}
