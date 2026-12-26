import type { Simulation } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { hashState } from '../replay/hash.ts'
import { mementoOf, restoreInputs, type Memento } from '../replay/memento.ts'
import { addingRuns, playOf, type Play } from '../replay/plays.ts'
import { mostPlayTicks } from '../rollback/numbers.ts'
import { runOf } from '../simulation/run.ts'
import type { Inputs } from '../world/host.ts'
import type { revisions } from './revisions.ts'
import type { Start } from '../world/types.ts'

const recent = 600
const sparse = 300

// A frozen gameplay clock still consumes one recorded input each step.
export const position = (simulation: Simulation) => gameTick(simulation) + (simulation.state.pace?.frozenTicks ?? 0)

export function history(
  simulation: Simulation,
  start: Start,
  about: { game: string; build: string },
  every: number,
  files?: ReturnType<typeof revisions>,
) {
  if (!Number.isSafeInteger(every) || every < 1) throw RangeError('Choose a positive memento interval.')
  const run = runOf(simulation)
  const copies = new Map<number, Memento>()
  const inputs = new Map<number, Inputs>()
  let recording = addingRuns()
  let last = position(simulation)
  let end: Play['end'] | undefined
  function remember() {
    copies.set(position(simulation), mementoOf(simulation.state, run.own))
  }
  remember()
  function first() {
    return Math.min(...copies.keys())
  }
  function record() {
    inputs.set(last, recording.add(run.own.now))
    last++
    end = undefined
    if (last % every === 0 || last % sparse === 0) remember()
    // Keep the anchor just before the left edge until its successor enters the window.
    const expired = last - recent - every
    if (expired > 0 && expired % sparse) copies.delete(expired)
    if (last - first() > mostPlayTicks) {
      const old = first()
      copies.delete(old)
      for (let tick = old; tick < first(); tick++) inputs.delete(tick)
    }
  }
  function put(saved: Memento) {
    const loaded = run.load(saved.state, files?.at(saved.tick))
    if (!loaded.ok) throw Error('Missing trait or scene "' + loaded.missing + '".')
    restoreInputs(structuredClone(saved), run.own)
  }
  function rewind(wanted: number) {
    let anchor: Memento | undefined
    for (const copy of copies.values()) if (copy.tick <= wanted && (!anchor || copy.tick > anchor.tick)) anchor = copy
    if (!anchor) throw RangeError('This tick is outside the recording.')
    put(anchor)
  }
  function finish() {
    end ??= { tick: last, hash: hashState(simulation) }
  }
  function play() {
    finish()
    return playOf(start, about, recording.runs, { ...end! }, files?.edits)
  }
  function cut(tick: number, advance: (inputs: Inputs) => void) {
    // Branching in sparse history makes old ticks recent again. Rebuild those anchors once.
    const edge = Math.max(first(), Math.floor((tick - recent) / every) * every)
    if (
      edge < last - recent &&
      Array.from({ length: Math.ceil((tick - edge) / every) }, (_, index) => edge + index * every).some(
        (at) => !copies.has(at),
      )
    ) {
      const resume = mementoOf(simulation.state, run.own)
      rewind(edge)
      try {
        for (let at = position(simulation); at < tick; at++) {
          if (at >= edge && at % every === 0) remember()
          advance(structuredClone(inputs.get(at)!))
        }
      } finally {
        put(resume)
        run.clearEffects()
      }
    }
    files?.cut(tick)
    for (const at of copies.keys()) if (at > tick) copies.delete(at)
    for (let at = tick; at < last; at++) inputs.delete(at)
    let left = tick
    const runs: Play['runs'] = []
    for (const [count, frame] of recording.runs) {
      if (!left) break
      runs.push([Math.min(left, count), frame])
      left -= Math.min(left, count)
    }
    recording = addingRuns(runs)
    last = tick
    end = undefined
    remember()
  }
  return {
    first,
    last: () => last,
    record,
    put,
    rewind,
    play,
    finish,
    cut,
    input: (tick: number) => structuredClone(inputs.get(tick) ?? []),
    bytes: () => new TextEncoder().encode(JSON.stringify([...copies.values()])).byteLength,
  }
}
