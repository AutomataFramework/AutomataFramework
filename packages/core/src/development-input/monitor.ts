import { replaying } from '../input-frame/input.ts'
import { hostOf } from '../world/host.ts'
import type { Simulation, EnginePlan } from '../engine/types.ts'
import type { FieldUnit } from '../fields/field.ts'
import { closestNames } from '../kinds/close-names.ts'

export type MonitorChannel = { id: string; label: string; type: 'graph' | 'table'; unit?: FieldUnit }
export type MonitorValue = number | Readonly<Record<string, number | string>>
export type PlanOrder = { readonly order: EnginePlan['order']; readonly monitors: readonly MonitorChannel[] }
type Sample = { tick: number; values: Record<string, MonitorValue> }
const sample = Symbol('monitor sample')
type Monitored = Simulation & { [sample]?: (channel: string, value: MonitorValue) => void }

export function monitor(simulation: Simulation, channel: string, value: MonitorValue) {
  if (!(import.meta as { env?: { PROD?: boolean } }).env?.PROD) (simulation as Monitored)[sample]?.(channel, value)
}
export function samples(simulation: Simulation, declared: readonly MonitorChannel[]) {
  const own = hostOf(simulation.state)
  const names = declared.map(({ id }) => id)
  const known = new Set(names)
  const listeners = new Set<(sample: Sample) => void>()
  let values: Sample['values'] | undefined
  const target: Monitored = simulation
  target[sample] = (channel, value) => {
    if (own.parts.has(replaying)) return
    if (!known.has(channel)) throw Error('Undeclared monitor "' + channel + '".' + closestNames(channel, names))
    if (listeners.size) (values ??= Object.create(null))[channel] = value
  }
  return {
    listeners,
    beforeTick() {
      values = undefined
    },
    flush(tick: number) {
      if (!values) return
      const message = { tick, values }
      values = undefined
      for (const listener of listeners) listener(message)
    },
  }
}
