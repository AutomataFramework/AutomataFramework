import type { Simulation } from '../engine/types.ts'
import { request } from '../events/effects.ts'
import { takeEffects } from '../simulation/run.ts'

const loads = request<string>('load', {
  tick: true,
  add(items, id) {
    items[0] = id
  },
})

/**
 * Only a destination crosses the simulation boundary. The host owns both the files and the clock.
 * @param simulation - Simulation requesting the load.
 * @param id - Resource to load.
 */
export function requestLoad(simulation: Simulation, id: string) {
  simulation.emit(loads, id)
}

type Prepared = { activate(): void; release(): void }
/** Prepares a load before the simulation resumes. */
export type PrepareLoad = (id: string) => Promise<Prepared>
type Room = { hold(tick: number): void; ready(tick: number): void }
type Pending = { id: string; file: Promise<Prepared> }

/**
 * Coordinates pending loads with optional room participation.
 * @param prepare - Prepares a requested load.
 * @param room - Multiplayer room to coordinate.
 */
export function createLoadBoundary(prepare?: PrepareLoad, room?: Room) {
  const pending = new Map<number, Pending>()
  let remote: number | undefined
  let stopped: number | undefined
  let current: Prepared | undefined
  let failure: { error: unknown } | undefined
  let ready = false
  let resumed = -1
  function discard(tick: number) {
    const old = pending.get(tick)
    pending.delete(tick)
    if (old)
      void old.file.then(
        (file) => file.release(),
        () => {},
      )
  }
  function predict(simulation: Simulation | undefined, tick: number) {
    const id = simulation && takeEffects(simulation, loads)[0]
    if (id === pending.get(tick)?.id) return
    discard(tick)
    if (id === undefined) return
    if (!prepare) throw Error('Provide prepareLoad to load "' + id + '".')
    const file = prepare(id)
    // A prediction can fail before the inputs that decide whether it is needed arrive.
    void file.catch(() => {})
    pending.set(tick, { id, file })
  }
  function confirm(tick: number) {
    const next = pending.get(tick)
    if (stopped !== undefined || (!next && tick !== remote)) return
    stopped = tick
    ready = false
    if (next && remote !== tick) room?.hold(tick)
    void Promise.resolve(next?.file)
      .then((file) => {
        if (stopped !== tick || pending.get(tick) !== next) return
        if (file) {
          file.activate()
          pending.delete(tick)
          current?.release()
          current = file
        }
        ready = true
        if (room && resumed < tick) room.ready(tick)
        else stopped = remote = undefined
      })
      .catch((error: unknown) => {
        if (stopped === tick && pending.get(tick) === next) failure = { error }
      })
  }
  return {
    predict,
    confirm,
    prune(afterTick: number) {
      for (const tick of pending.keys()) if (tick > afterTick) discard(tick)
    },
    hold(tick: number, confirmed: number) {
      if (tick < confirmed) return
      remote = tick
      if (tick === stopped && ready) room?.ready(tick)
      else if (tick === confirmed) confirm(tick)
    },
    resume(tick: number) {
      // A returning peer may have missed resume and still be finishing its local read.
      if (stopped === undefined || tick < stopped) return
      resumed = tick
      if (ready) stopped = remote = undefined
    },
    waiting() {
      if (failure) throw failure.error
      return stopped !== undefined
    },
    reset() {
      resumed = -1
      stopped = remote = failure = undefined
      for (const tick of pending.keys()) discard(tick)
      current?.release()
      current = undefined
    },
  }
}
