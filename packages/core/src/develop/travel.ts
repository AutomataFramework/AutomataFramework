import { replaying } from '../input-frame/input.ts'
import type { ContentSet } from '../content-set/snapshot.ts'
import { upgrade } from '../content/upgrade.ts'
import type { EnginePlan, Json, Simulation } from '../engine/types.ts'
import { isObject } from '../lib/json.ts'
import { gameTick } from '../numbers/timers.ts'
import { clamp } from '../numbers/numbers.ts'
import { hashSerialized } from '../replay/hash.ts'
import { mementoOf, type Memento } from '../replay/memento.ts'
import type { Play } from '../replay/plays.ts'
import { step } from '../runtime/tick.ts'
import { tickListener } from '../schedule/changes.ts'
import { createSimulation, runOf } from '../simulation/run.ts'
import type { Inputs } from '../world/host.ts'
import type { Start } from '../world/types.ts'
import { revisions } from './revisions.ts'
import { history, position } from './history.ts'
import { inspectRun, type Inspection } from './inspect.ts'

/** Pairs a saved world with its simulation tick and state hash. */
export type WorldSnapshot = { readonly tick: number; readonly hash: string; readonly saved: Json }
/** Controls recording and playback for time travel. */
export type TravelOptions = {
  every?: number
  offer?(play: Play): void
}
/** Navigates retained simulation ticks and recordings. */
export type TimeTravel = {
  readonly first: number
  readonly last: number
  readonly tick: number
  readonly paused: boolean
  readonly mementoBytes: number
  pause(): void
  resume(): void
  step(ticks?: number): void
  seek(tick: number): void
  snapshot(): WorldSnapshot
  restore(snapshot: WorldSnapshot): void
  play(): Json
  readonly inspect: Inspection
}

function plainObject(value: unknown): value is Record<string, unknown> {
  if (!isObject(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

export function timeline(
  simulation: Simulation,
  start: Start,
  about: { game: string; build: string; id?: string },
  options: TravelOptions & { beforeTick?(travel: TimeTravel): () => void },
  files?: ReturnType<typeof revisions>,
) {
  const run = runOf(simulation)
  const tick = () => position(simulation)
  const kept = history(simulation, start, about, options.every ?? 30, files)
  let paused = false
  let driving = false
  const inspection = inspectRun(simulation, tick, () => tick() >= kept.last())

  function before() {
    const at = tick()
    if (at < kept.last()) return
    const finish = options.beforeTick?.(travel)
    const compare = inspection.before()
    return () => {
      if (tick() === at) return
      compare(simulation.state)
      kept.record()
      inspection.trim(kept.first(), kept.last())
      finish?.()
    }
  }
  function advance(inputs: Inputs) {
    const finish = before()
    driving = true
    if (tick() < kept.last()) run.own.parts.set(replaying, true)
    try {
      step(simulation, inputs)
      files?.after(tick(), run.swap)
      finish?.()
    } finally {
      run.own.parts.delete(replaying)
      driving = false
    }
  }
  function seek(target: number) {
    if (!Number.isFinite(target)) throw RangeError('Choose a finite tick.')
    const wanted = clamp(Math.round(target), kept.first(), kept.last())
    paused = true
    kept.finish()
    kept.rewind(wanted)
    try {
      while (tick() < wanted) {
        const at = tick()
        advance(kept.input(at))
        if (tick() === at) throw Error('The replay stopped before tick ' + wanted + '.')
      }
    } finally {
      run.clearEffects()
    }
  }
  const travel: TimeTravel = {
    get first() {
      return kept.first()
    },
    get last() {
      return kept.last()
    },
    get tick() {
      return tick()
    },
    get paused() {
      return paused
    },
    get mementoBytes() {
      return kept.bytes()
    },
    pause() {
      paused = true
    },
    resume() {
      if (tick() < kept.last()) {
        options.offer?.(kept.play())
        kept.cut(tick(), advance)
        inspection.trim(kept.first(), tick())
      }
      paused = false
    },
    step(ticks = 1) {
      if (!Number.isSafeInteger(ticks) || ticks < 0) throw RangeError('Choose a whole number of ticks.')
      for (let count = 0; count < ticks && !simulation.state.outcome; count++) {
        const at = tick()
        advance(kept.input(at))
        if (tick() === at) break
      }
    },
    seek,
    snapshot() {
      const saved = mementoOf(simulation.state, run.own)
      return { tick: tick(), hash: hashSerialized(saved.state), saved: saved as Json }
    },
    restore(snapshot) {
      if (!plainObject(snapshot.saved) || !plainObject(snapshot.saved.state))
        throw Error('The snapshot must contain plain objects for saved and saved.state.')
      if (snapshot.tick < kept.first() || snapshot.tick > kept.last())
        throw RangeError('The snapshot tick is outside the recording.')
      const saved = snapshot.saved as Memento
      if (
        saved.tick !== snapshot.tick ||
        gameTick(saved.state) + (saved.state.pace?.frozenTicks ?? 0) !== snapshot.tick ||
        hashSerialized(saved.state) !== snapshot.hash
      )
        throw Error('The snapshot does not match its tick and hash.')
      kept.finish()
      kept.put(saved)
      paused = true
      run.clearEffects()
    },
    play: () => kept.play() as Json,
    inspect: inspection.inspect,
  }
  return {
    travel,
    advance,
    stop: inspection.stop,
    beforeStep: () => (driving ? undefined : paused ? (false as const) : before()),
  }
}

/**
 * Index a recording once, then start paused on the first retained tick.
 * @param plan - Engine configuration for replay.
 * @param content - Resources used during replay.
 * @param play - Recorded play data.
 * @param options - History and playback settings.
 */
export function createTimeTravel(
  plan: EnginePlan,
  content: ContentSet,
  play: Json,
  options: TravelOptions = {},
): TimeTravel & Disposable {
  const upgraded = upgrade('play', play, plan.kinds.get('play')?.upgrades)
  if (!upgraded.ok) throw Error(upgraded.problems[0]!.message)
  const file = upgraded.value as Play
  const { format: _format, id, game, build, runs, end, edits: _edits, ...given } = file
  const start = given as Start
  const files = revisions(content, file)
  const simulation = createSimulation(plan, files?.at(0) ?? content, start)
  try {
    runOf(simulation).own.parts.delete(tickListener)
    const { travel, advance } = timeline(simulation, start, { game, build, id }, options, files)
    for (const [ticks, inputs] of runs) {
      if (!Number.isSafeInteger(ticks) || ticks <= 0) throw RangeError('Invalid input run.')
      for (let index = 0; index < ticks; index++) advance(structuredClone(inputs))
    }
    if (travel.tick !== end.tick) throw Error('The play did not reach its last tick.')
    travel.seek(travel.first)
    return Object.assign(travel, { [Symbol.dispose]: simulation.destroy })
  } catch (error) {
    simulation.destroy()
    throw error
  }
}
