import { type SimulationHost, type SystemTimes, type Inputs, hostOf } from '../world/host.ts'
import type { State } from '../world/types.ts'

/**
 * One rule a game runs over its entities each tick (Update Method, Command): it reads and changes the state. A draw
 * system reads the state only, once per drawn frame.
 */
export type System<GameState, Owner = unknown> = (state: State<GameState>, inputs: Inputs, simulation: Owner) => void
/** Whether a set runs this tick, read before it runs (Strategy): `playing`, `over`, or a game's own. */
export type Condition<GameState> = (state: State<GameState>) => boolean

/** Named systems that run together, in the order listed, placed among the other sets of their group by name. */
export type SystemSet<GameState, Owner = unknown> = {
  readonly name: string
  readonly systems: readonly System<GameState, Owner>[]
  /** The sets of the same group this one runs before. */
  readonly before: readonly string[]
  /** The sets of the same group this one runs after. */
  readonly after: readonly string[]
  readonly when: Condition<GameState> | undefined
}

/**
 * A game's systems, grouped the way Bevy groups them: `start` once, as a new game begins; then each fixed tick
 * `input`, `update` and `late`; and `draw` once per drawn frame, which is not in the hash.
 */
export type LegacySystems<GameState, Owner = unknown> = {
  start?: SystemSet<GameState, Owner>[]
  input?: SystemSet<GameState, Owner>[]
  update?: SystemSet<GameState, Owner>[]
  late?: SystemSet<GameState, Owner>[]
  draw?: SystemSet<GameState, Owner>[]
  /** Once, between two steps, when a changed content file is taken live: a game keeps what is in play and decides what changes. */
  reload?: SystemSet<GameState, Owner>[]
}
/** Names a group in the legacy system schedule. */
export type Group = keyof LegacySystems<unknown>

const listOf = (names: string | readonly string[] | undefined): string[] =>
  names === undefined ? [] : typeof names === 'string' ? [names] : [...names]

/**
 * Makes a set: `set('move', [moveAll], { after: 'read keys', when: playing })`. `before` and `after` name other sets
 * in the same group.
 * @param name - Set name used for ordering.
 * @param systems - Systems to run together.
 * @param options - Scheduling constraints and conditions.
 */
export function set<GameState, Owner = unknown>(
  name: string,
  systems: readonly System<GameState, Owner>[],
  options: {
    before?: string | readonly string[]
    after?: string | readonly string[]
    when?: Condition<GameState>
  } = {},
): SystemSet<GameState, Owner> {
  return {
    name,
    systems: [...systems],
    before: listOf(options.before),
    after: listOf(options.after),
    when: options.when,
  }
}

/**
 * Runs while the game has no outcome yet.
 * @param state - Run whose outcome to check.
 */
export const playing = <GameState>(state: State<GameState>): boolean => state.outcome === null
/**
 * Runs once the game is won or lost. For `draw` sets only: no fixed group runs after an outcome.
 * @param state - Run whose outcome to check.
 */
export const over = <GameState>(state: State<GameState>): boolean => state.outcome !== null

/**
 * One thing wrong with a group's order. `set` is the set to look at first; `nth` says which set of that name it is,
 * from 1 in the order listed; `other` is the set that is not there. `whatIsWrong` and `fix` are the two halves of
 * `message`, so a tool that gives its own fix says only one.
 */
export type OrderProblem = {
  kind: 'same-name' | 'missing' | 'loop'
  set: string
  nth: number
  other?: string
  whatIsWrong: string
  fix?: string
  message: string
}

/** The sentence and its fix, kept apart and together. */
const said = (whatIsWrong: string, fix?: string): Pick<OrderProblem, 'whatIsWrong' | 'fix' | 'message'> =>
  fix === undefined ? { whatIsWrong, message: whatIsWrong } : { whatIsWrong, fix, message: `${whatIsWrong} ${fix}` }

/** What is wrong with one group's order, each with its kind, so a tool can give the fix that fits it. */
export function orderProblemDetails(group: string, sets: readonly Ordered[]): OrderProblem[] {
  const names = new Set(sets.map((one) => one.name))
  const problems: OrderProblem[] = []
  const seen = new Map<string, number>()
  for (const one of sets) {
    const nth = (seen.get(one.name) ?? 0) + 1
    seen.set(one.name, nth)
    if (nth > 1)
      problems.push({
        kind: 'same-name',
        set: one.name,
        nth,
        ...said(`Two sets in the "${group}" group are called "${one.name}".`, 'Give one of them another name.'),
      })
    for (const other of [...one.before, ...one.after])
      if (!names.has(other))
        problems.push({
          kind: 'missing',
          set: one.name,
          nth,
          other,
          ...said(
            `The set "${one.name}" in the "${group}" group runs before or after "${other}", but there is no set called "${other}" in that group.`,
          ),
        })
  }
  if (problems.length > 0) return problems
  const loop = findLoop(sets)
  if (loop) problems.push({ kind: 'loop', set: loop[0] ?? '', nth: 1, ...loopSentence(group, loop) })
  return problems
}

/**
 * What is wrong with one group's order, in one plain sentence each; empty when it can be run.
 * @param group - Schedule name.
 * @param sets - System sets to check.
 */
export function orderProblems(group: string, sets: readonly Ordered[]): string[] {
  return orderProblemDetails(group, sets).map((problem) => problem.message)
}

/** One sentence for a loop: a set alone waits for itself; two wait for each other; more each wait for another. */
function loopSentence(group: string, loop: readonly string[]): ReturnType<typeof said> {
  const [first = '', second = ''] = loop
  if (loop.length === 1)
    return said(
      `The set "${first}" in the "${group}" group waits for itself, so it can never run.`,
      `Take out its "before" or "after" that names "${first}".`,
    )
  if (loop.length === 2)
    return said(
      `The sets "${first}" and "${second}" in the "${group}" group each wait for the other, so neither can run first.`,
      'Take out one "before" or "after".',
    )
  const quoted = loop.map((name) => `"${name}"`)
  const names = `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1) ?? ''}`
  return said(
    `The sets ${names} in the "${group}" group each wait for another, so none of them can run first.`,
    'Take out one "before" or "after".',
  )
}

/** Edges as "runs before": `a` before `b` when `a.before` names `b` or `b.after` names `a`. */
function edges(sets: readonly Ordered[]): Map<string, Set<string>> {
  const next = new Map(sets.map((one) => [one.name, new Set<string>()]))
  for (const one of sets) {
    for (const later of one.before) next.get(one.name)?.add(later)
    for (const earlier of one.after) next.get(earlier)?.add(one.name)
  }
  return next
}

/** Every set on the first loop found, in the order they are listed, or undefined when there is none. */
function findLoop(sets: readonly Ordered[]): string[] | undefined {
  const next = edges(sets)
  const state = new Map<string, 'open' | 'done'>()
  const path: string[] = []
  const visit = (name: string): string[] | undefined => {
    state.set(name, 'open')
    path.push(name)
    for (const to of next.get(name) ?? []) {
      if (state.get(to) === 'open') return path.slice(path.indexOf(to))
      if (state.get(to) === undefined) {
        const found = visit(to)
        if (found) return found
      }
    }
    path.pop()
    state.set(name, 'done')
    return undefined
  }
  for (const one of sets) {
    if (state.get(one.name) !== undefined) continue
    const found = visit(one.name)
    if (found) {
      const order = sets.map((entry) => entry.name)
      return found.toSorted((left, right) => order.indexOf(left) - order.indexOf(right))
    }
  }
  return undefined
}

/**
 * The sets of one group in the order they run: each set as early as its `before` and `after` let it, and sets with no
 * order between them in the order they are listed, so a replay always runs them the same way.
 * @param group - Schedule name.
 * @param sets - System sets to sort.
 */
export function ordered<Item extends Ordered>(group: string, sets: readonly Item[]): Item[] {
  const problems = orderProblems(group, sets)
  if (problems.length > 0) throw new Error(problems.join(' '))
  const next = edges(sets)
  const waiting = new Map(sets.map((one) => [one.name, 0]))
  for (const targets of next.values()) for (const to of targets) waiting.set(to, (waiting.get(to) ?? 0) + 1)
  const left = [...sets]
  const out: Item[] = []
  while (left.length > 0) {
    const at = left.findIndex((one) => waiting.get(one.name) === 0)
    const [ready] = left.splice(at, 1)
    if (!ready) break
    out.push(ready)
    for (const to of next.get(ready.name) ?? []) waiting.set(to, (waiting.get(to) ?? 0) - 1)
  }
  return out
}

type Ordered = Pick<SystemSet<never>, 'name' | 'before' | 'after'>
const orderKey = Symbol('set order')

/** Times per group and per set (`?debug`), in milliseconds, kept only when a clock is given. */
export type { SystemTimes } from '../world/host.ts'
/**
 * Runs `work` and gives back what it gives. With `?debug` on, it also keeps how long it took under `name`, so a slow
 * part of a system (finding a path, building a level) shows in the debug window next to the systems' times.
 * @param simulation - Simulation collecting timings.
 * @param name - Work label.
 * @param work - Operation to measure.
 */
export function timed<Result>(simulation: { readonly state: object }, name: string, work: () => Result): Result {
  const { clock, times } = hostOf(simulation.state).timing
  if (!clock) return work()
  const begun = clock()
  const result = work()
  times.named.set(name, clock() - begun)
  return result
}

/**
 * Starts timing the game's groups and sets with `clock` (such as `performance.now`), for `?debug`. Core keeps no
 * clock of its own, so a game in Node never reads one. Gives back the last times, read fresh each call.
 * @param clock - Clock supplying timestamps.
 * @param own - Host recording timings.
 */
export function timeSystems(clock: () => number, own: SimulationHost): () => SystemTimes {
  const timing = own.timing
  timing.clock = clock
  return () => timing.times
}

/** Runs one group's sets on `state`: each set whose condition holds, its systems in the order listed. */
export function runGroup<GameState, Owner>(
  systems: LegacySystems<GameState, Owner> | undefined,
  group: Group,
  state: State<GameState>,
  inputs: Inputs,
  simulation: Owner,
): void {
  const sets = systems?.[group]
  if (sets === undefined || sets.length === 0) return
  const own = hostOf(state)
  const sortedLists =
    (own.parts.get(orderKey) as WeakMap<Ordered[], SystemSet<GameState, Owner>[]> | undefined) ??
    new WeakMap<Ordered[], SystemSet<GameState, Owner>[]>()
  own.parts.set(orderKey, sortedLists)
  let sorted = sortedLists.get(sets)
  if (sorted === undefined) {
    sorted = ordered(group, sets)
    sortedLists.set(sets, sorted)
  }
  const { clock, times } = own.timing
  const groupBegun = clock?.() ?? 0
  for (const one of sorted) {
    if (one.when !== undefined && !one.when(state)) {
      if (clock) times.sets.set(`${group}/${one.name}`, 0)
      continue
    }
    const begun = clock?.() ?? 0
    for (const system of one.systems) {
      const result = system(state, inputs, simulation)
      if (result !== undefined) synchronous(result, system.name || one.name)
    }
    if (clock) times.sets.set(`${group}/${one.name}`, clock() - begun)
  }
  if (clock) times.groups.set(group, clock() - groupBegun)
}

export function synchronous(result: unknown, name: string) {
  if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
    void Promise.resolve(result).catch(() => {})
    throw new Error(`"${name}" returned a promise. Systems must finish synchronously.`)
  }
}
