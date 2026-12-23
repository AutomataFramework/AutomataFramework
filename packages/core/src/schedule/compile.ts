import type { SimulationHost } from '../world/host.ts'
import { ordered, synchronous } from './system-groups.ts'

export type ScheduleName = 'onStart' | 'onTick' | 'onPrepare' | 'onDraw'
const phases = Object.freeze(['input', 'update', 'game', 'physics', 'late'] as const)
export type TickPhase = (typeof phases)[number]
type Action<Arguments extends unknown[]> = (...args: Arguments) => void
type Entry<System, View> = {
  readonly name: string
  readonly systems: readonly System[]
  phase?: TickPhase
  before?: readonly string[]
  after?: readonly string[]
  when?(view: View): boolean
}

export function scheduleEntries<Arguments extends unknown[], View>(
  name: ScheduleName,
  list: readonly (Action<Arguments> | Entry<Action<Arguments>, View>)[],
) {
  const entries = list.map((item, index) => {
    const group: Entry<Action<Arguments>, View> = typeof item === 'function'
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
      const others = () => entries.filter((other) => other !== entry).map((other) => other.name)
      if (entry.before.length === 1 && entry.before[0] === '*') entry.before = others()
      if (entry.after.length === 1 && entry.after[0] === '*') entry.after = others()
    }
  return entries
}

export function compile<Arguments extends unknown[], View>(
  name: ScheduleName,
  entries: ReturnType<typeof scheduleEntries<Arguments, View>>,
) {
  const groups = ordered(name, entries)
  return {
    order: Object.freeze(groups.map((entry) => entry.label)),
    /** Pass `timing` for a frame only. `runGroup` already times the tick's groups. */
    run(
      view: View,
      check: ((name: string) => void) | undefined,
      timing: SimulationHost['timing'] | undefined,
      ...args: Arguments
    ) {
      const { clock, times } = timing ?? {}
      let total = 0
      for (const entry of groups) {
        let enabled = true
        if (entry.when) {
          enabled = entry.when(view)
          synchronous(enabled, entry.label)
          check?.(entry.label)
        }
        let spent = 0
        for (const { system, label } of enabled ? entry.systems : []) {
          const begun = clock?.() ?? 0
          synchronous(system(...args), label)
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
