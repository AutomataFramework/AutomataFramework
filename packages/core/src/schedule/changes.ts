import { type Context, context } from '../world/context.ts'
import { storeOf } from '../world/store.ts'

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

export const mode = (globalThis as { process?: { env: { NODE_ENV?: string } } }).process?.env.NODE_ENV
const environment = (import.meta as { env?: { DEV?: boolean; MODE?: string } }).env
export const checking =
  mode === 'test' || mode === 'development' || environment?.DEV === true || environment?.MODE === 'test'

type Traced = { tick: number; game: unknown; shared?: Record<string, unknown> }
const recorder = Symbol('change log')
type RecordChange = (key: string, before: unknown, after: unknown, tick: number) => void
type Log = { add: RecordChange; ticking: boolean; legacy: boolean }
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

export function beforeTick(own: Context, state: Traced, savedGame: () => unknown) {
  const log = own.parts.get(recorder) as Log | undefined
  if (!log) return
  const tick = state.tick
  const before = snapshot(savedGame())
  const shared = state.shared && snapshot(state.shared)
  log.ticking = true
  log.legacy = false
  return (after: Traced) => {
    log.ticking = false
    compare(log, tick, before, snapshot(savedGame()))
    if (shared || after.shared) compare(log, tick, shared ?? new Map(), snapshot(after.shared))
  }
}

export function recordChanges(tick: () => number, keep = 20, own: Context = context(), fold = false): () => Change[] {
  const changes: Change[] = []
  if (!checking) return () => changes
  const log: Log = {
    ticking: false,
    legacy: false,
    add(key, before, after, at) {
      // Consecutive ticks can also change another value, such as the seconds shown beside a tick counter.
      const newest = fold
        ? changes.find((row) => row.key === key && (row.tick === at || row.tick === at - 1))
        : changes[0]
      if (newest?.key === key && (newest.tick === at || log.legacy || fold)) {
        newest.tick = at
        newest.after = after
        newest.count++
      } else {
        changes.unshift({ tick: at, key, before, after, count: 1 })
      }
      if (fold) changes.sort((left, right) => right.tick - left.tick || right.count - left.count)
      if (changes.length > keep) changes.pop()
    },
  }
  own.parts.set(recorder, log)
  // Old games can still write their map between steps.
  storeOf(own).listen((after, before) => {
    if (log.ticking) log.legacy = true
    else compare(log, tick(), snapshot(before), snapshot(after))
  })
  return () => changes
}
