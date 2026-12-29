import { monitor, type Simulation } from '@automataframework/core'
export function measurements() {
  let now: (() => number) | undefined
  let chains = 0,
    milliseconds = 0,
    pending = false
  return {
    begin(clock?: () => number) {
      now = clock
      chains = 0
      milliseconds = 0
      pending = true
    },
    count(value: number) {
      chains += value
    },
    measure(step: () => void) {
      if (!now) return step()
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
