import { monitor, type Simulation } from '@automataframework/core'
export function measurements(now: () => number) {
  let chains = 0,
    milliseconds = 0,
    pending = false
  return {
    begin() {
      chains = 0
      milliseconds = 0
      pending = true
    },
    count(value: number) {
      chains += value
    },
    measure(step: () => void) {
      const start = now()
      step()
      milliseconds += now() - start
    },
    // Development samples open and flush inside a tick. Report the latest complete frame.
    publish(simulation: Simulation) {
      if (!pending) return
      monitor(simulation, 'cloth:step', milliseconds)
      monitor(simulation, 'cloth:chains', chains)
      pending = false
    },
  }
}
