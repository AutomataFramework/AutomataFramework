import { type SimulationHost } from '../world/host.ts'
import { checking } from '../lib/development.ts'

/**
 * One key of the game state that changed: the tick it last changed on, its value before and after, and how many
 * changes in a row it holds.
 */
export type Change = {
  tick: number
  key: string
  before: unknown
  after: unknown
  count: number
}

type Traced = { tick: number; game: unknown; shared?: Record<string, unknown> }
const recorder = Symbol('change log')
type Log = {
  add(key: string, before: unknown, after: unknown, tick: number): void
  clear(): void
}
const snapshot = (value: unknown) =>
  new Map(Object.entries(value ?? {}).map(([key, item]) => [key, JSON.stringify(item)]))
const parse = (text: string | undefined): unknown => (text === undefined ? undefined : JSON.parse(text))

function compare(log: Log, tick: number, before: ReturnType<typeof snapshot>, after: ReturnType<typeof snapshot>) {
  function walk(path: string, left: unknown, right: unknown) {
    if (left === right) return
    if (
      left &&
      right &&
      typeof left === 'object' &&
      typeof right === 'object' &&
      Array.isArray(left) === Array.isArray(right) &&
      (!Array.isArray(left) || left.length === (right as unknown[]).length)
    ) {
      for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
        const next = path + (Array.isArray(left) ? '[' + key + ']' : '.' + key)
        walk(next, (left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key])
      }
    } else log.add(path, left, right, tick)
  }
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const left = before.get(key),
      right = after.get(key)
    if (left !== right) walk(key, parse(left), parse(right))
  }
}

export const tickListener = Symbol('tick listener')
type TickListener = () => false | (() => void) | undefined

export function beforeTick(own: SimulationHost, state: Traced, savedGame: (state: Traced) => unknown) {
  const log = own.parts.get(recorder) as Log | undefined
  const finish = (own.parts.get(tickListener) as TickListener | undefined)?.()
  if (finish === false || !log) return finish
  const compareAfter = compareTick(log, state, savedGame)
  return (after: Traced) => {
    compareAfter(after)
    finish?.()
  }
}

export function compareTick(log: Log, state: Traced, savedGame: (state: Traced) => unknown) {
  const tick = state.tick
  const before = snapshot(savedGame(state))
  const shared = state.shared && snapshot(state.shared)
  return (after: Traced) => {
    compare(log, tick, before, snapshot(savedGame(after)))
    if (shared || after.shared) compare(log, tick, shared ?? new Map(), snapshot(after.shared))
  }
}

/** A new run counts its ticks from 0 again, so the changes of the last one would stand among them. */
export const forgetChanges = (own: SimulationHost): void => (own.parts.get(recorder) as Log | undefined)?.clear()

export function recordChanges(own: SimulationHost, keep = 20, fold = false): () => Change[] {
  const changes: Change[] = []
  if (!checking) return () => changes
  const log: Log = {
    add(key, before, after, at) {
      // Consecutive ticks can also change another value, such as the seconds shown beside a tick counter.
      const newest = fold
        ? changes.find((row) => row.key === key && (row.tick === at || row.tick === at - 1))
        : changes[0]
      if (newest?.key === key && (newest.tick === at || fold)) {
        newest.tick = at
        newest.after = after
        newest.count++
      } else {
        changes.unshift({ tick: at, key, before, after, count: 1 })
      }
      if (fold) changes.sort((left, right) => right.tick - left.tick || right.count - left.count)
      if (changes.length > keep) changes.pop()
    },
    clear: () => void changes.splice(0),
  }
  own.parts.set(recorder, log)
  return () => changes
}
