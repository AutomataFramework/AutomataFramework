import { Events, sharedAtom, type EffectKey, type Simulation } from '@automataframework/core'
import { detach, rig } from '@automataframework/3d/scene'

type Gone = { figure: string; region: string; index: number }
export const gone = sharedAtom('worlds:detached', [] as Gone[])

type Chunk = Omit<ReturnType<typeof detach>, 'sockets' | 'id' | 'scale3D'> & { figure: string }

export function detachPart3D(simulation: Simulation, figure: string, region: string, chunks: EffectKey<Chunk>) {
  const store = simulation.shared(gone)
  const facts = store.get()
  if (facts.some((part) => part.figure === figure && part.region === region)) return
  const actor = simulation.query(rig).find((entity) => entity.get(rig)!.figure === figure)
  if (actor === undefined) return
  const { index, sockets, position3D, rotation3D, matrices, radius, emitter } = detach(simulation, actor, region)
  store.set([...facts, { figure, region, index }])
  simulation.emit(chunks, { figure, index, position3D, rotation3D, matrices, radius, emitter })
  for (const { socket, items } of sockets) {
    const event = { figure, region, socket }
    simulation.trigger(Events.unavailable, event, actor)
    for (const item of items) simulation.trigger(Events.lostContact, { ...event, item }, item)
  }
}
