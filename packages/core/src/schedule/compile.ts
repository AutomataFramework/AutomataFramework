import type { SimulationHost } from '../world/host.ts'
import { ordered, synchronous } from './system-groups.ts'

/** Names an engine schedule. */
export type ScheduleName = 'onStart' | 'onTick' | 'onPrepare' | 'onDraw'
const phases = Object.freeze(['input', 'update', 'game', 'physics', 'late'] as const)
/** Identifies a phase within a simulation tick. */
export type TickPhase = (typeof phases)[number]
type Action<First, Second> = (first: First, second: Second) => void
type Entry<System, View> = {
  readonly name: string
  readonly systems: readonly System[]
  phase?: TickPhase
  before?: readonly string[]
  after?: readonly string[]
  when?(view: View): boolean
}

export function scheduleEntries<First, Second, View>(
  name: ScheduleName,
  list: readonly (Action<First, Second> | Entry<Action<First, Second>, View>)[],
) {
  const entries = list.map((item, index) => {
    const group: Entry<Action<First, Second>, View> = typeof item === 'function'
      ? { name: item.name || name + ' ' + (index + 1), systems: [item] }
      : item
    if (group.phase !== undefined && (name !== 'onTick' || !phases.includes(group.phase)))
      throw Error(`Invalid phase "${group.phase}" in ${name} group "${group.name}". Use a tick phase on onTick only.`)
    return {
      ...group,
      systems: group.systems.map((system) => ({ system, label: system.name || group.name })),
      before: group.before ?? [],
      after: [...(group.after ?? [])],
      label: group.name,
      name: typeof item === 'function' ? '\0' + index : group.name,
      rank: phases.indexOf(group.phase ?? 'game'),
    }
  })
  for (const entry of entries)
    for (const earlier of entries) if (earlier.rank < entry.rank) entry.after.push(earlier.name)
  // Frame boundaries must include anonymous systems and modules that register later.
  if (name === 'onPrepare' || name === 'onDraw')
    for (const entry of entries) {
      const index = entries.indexOf(entry)
      for (const side of ['before', 'after'] as const) {
        const original = list[index]!
        if (typeof original === 'function' || original[side]?.length !== 1 || original[side][0] !== '*') continue
        // Peers at the same frame boundary run in module order.
        entry[side] = entries
          .filter((_, at) => {
            const peer = list[at]!
            return typeof peer === 'function' || !peer[side]?.includes('*')
          })
          .map((other) => other.name)
      }
    }
  return entries
}

export function compile<First, Second, View>(
  name: ScheduleName,
  entries: ReturnType<typeof scheduleEntries<First, Second, View>>,
) {
  const groups = ordered(name, entries)
  return {
    order: Object.freeze(groups.map((entry) => entry.label)),
    /**
     * Pass `timing` for a frame only. `runGroup` already times the tick's groups. Every tick runs this, so it allocates
     * nothing: no rest arguments and no iterators.
     */
    run(
      view: View,
      check: ((name: string) => void) | undefined,
      timing: SimulationHost['timing'] | undefined,
      first: First,
      second?: Second,
    ) {
      const clock = timing?.clock
      const times = timing?.times
      let total = 0
      for (let index = 0; index < groups.length; index++) {
        const entry = groups[index]!
        let spent = 0
        let enabled = true
        if (entry.when) {
          enabled = entry.when(view)
          synchronous(enabled, entry.label)
          check?.(entry.label)
        }
        const count = enabled ? entry.systems.length : 0
        for (let at = 0; at < count; at++) {
          const { system, label } = entry.systems[at]!
          const begun = clock ? clock() : 0
          const result: unknown =
            second === undefined ? (system as (only: First) => void)(first) : system(first, second)
          if (result !== undefined) synchronous(result, label)
          if (clock) spent += clock() - begun
          check?.(label)
        }
        if (clock) times?.sets.set(`${name}/${entry.label}`, spent)
        total += spent
      }
      if (clock && groups.length > 0) times?.groups.set(name, total)
    },
  }
}
