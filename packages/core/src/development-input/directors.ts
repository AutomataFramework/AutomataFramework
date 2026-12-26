import { planOf } from '../engine/plan.ts'
import type { Module, Simulation } from '../engine/types.ts'
type TimeTravel = {
  readonly tick: number
  readonly last: number
  pause(): void
  resume(): void
  step(): void
  seek(tick: number): void
}

type Sequence = { id: string; player?: number; lanes: readonly { path: readonly string[] }[] }
type Runner = {
  running(simulation: Simulation): readonly Sequence[]
  start(simulation: Simulation, id: string): boolean
}
type Director = Module & {
  sequences: Runner
  phase(simulation: Simulation): string
  tension(simulation: Simulation): number
  goals(simulation: Simulation): readonly unknown[]
}

export function directors(simulation: Simulation) {
  const { modules } = planOf(simulation.plan)
  const director = modules.find((item): item is Director => 'sequences' in item && 'phase' in item)
  const runner =
    director?.sequences ?? modules.find((item): item is Module & Runner => 'running' in item && 'start' in item)
  const running = () => runner?.running(simulation) ?? []
  const paths = () =>
    running().flatMap((run) =>
      run.lanes.map(({ path }) => ({
        key: JSON.stringify([run.id, run.player, path]),
        path: path.join('/'),
        id: run.id,
      })),
    )
  let marks = new Set<string>()
  let stoppedAt: number | undefined
  let passing = false
  function watch(travel: TimeTravel) {
    stoppedAt = undefined
    if (!marks.size || passing) return
    const before = new Set(paths().map((step) => step.key))
    const tick = travel.tick
    return () => {
      if (
        !paths().some((step) => !before.has(step.key) && (marks.has(step.path) || marks.has(step.id + '/' + step.path)))
      )
        return
      travel.seek(tick)
      stoppedAt = tick
    }
  }
  function advance(travel: TimeTravel, lane?: string) {
    stoppedAt = undefined
    travel.pause()
    const before = new Set(paths().map((step) => step.key))
    passing = true
    try {
      for (let count = 0; count < 36000; count++) {
        const tick = travel.tick
        travel.step()
        const now = paths()
        if (
          !now.length ||
          tick === travel.tick ||
          now.some((step) => !before.has(step.key) && (!lane || step.path.split('/').includes(lane)))
        )
          return
      }
      throw Error('No next step in 36,000 ticks. Check the waiting conditions.')
    } finally {
      passing = false
    }
  }
  return {
    runner,
    running,
    watch,
    advance,
    state: () =>
      director
        ? {
            phase: director.phase(simulation),
            tension: director.tension(simulation),
            goals: director.goals(simulation),
          }
        : null,
    get marks() {
      return [...marks]
    },
    mark(selected: readonly (string | string[])[]) {
      marks = new Set(selected.map((path) => (typeof path === 'string' ? path : path.join('/'))))
    },
    continue(travel: TimeTravel) {
      // Only the tick that triggered a rewind has a recorded transition to cross.
      if (stoppedAt === travel.tick && travel.tick < travel.last) travel.step()
      stoppedAt = undefined
      travel.resume()
    },
  }
}
