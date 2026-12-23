import { planOf } from '../engine/plan.ts'
import type { Simulation } from '../engine/types.ts'
import { synchronous } from '../schedule/system-groups.ts'

const mostNestedEvents = 16

/** Calls the observers of an event in registration order. An observer that triggers another event waits for it. */
export function eventTrigger(simulation: Simulation): Simulation['trigger'] {
  const { observers } = planOf(simulation.plan)
  const chain: string[] = []
  return (event, payload, target) => {
    const waiting = observers.get(event)
    if (!waiting) return
    if (chain.length === mostNestedEvents)
      throw Error(
        `Events trigger each other more than ${mostNestedEvents} deep: ${[...chain, event.name].join(' > ')}.`,
      )
    chain.push(event.name)
    try {
      for (const observer of waiting) synchronous(observer.run(simulation, payload, target), event.name)
    } finally {
      chain.pop()
    }
  }
}
