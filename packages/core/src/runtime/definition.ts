import { builder, group } from '../engine/plan.ts'
import type { GameDefinition, ObjectsOf } from '../engine/definition.ts'
import type { Engine, TickSystem } from '../engine/types.ts'
import { runGroup, synchronous } from '../schedule/system-groups.ts'
import { runOf } from '../simulation/run.ts'
import { position2D } from '../world/traits.ts'
import type { State } from '../world/types.ts'

export function gameBuilder<GameState>(definition: GameDefinition<GameState>): ReturnType<typeof builder> {
  const built = builder(definition as GameDefinition)
  const { systems, shared = [], traits = [], update } = definition
  const ticks: TickSystem<GameState>[] = []
  if (update) ticks.push((simulation) => update(simulation.game as ObjectsOf<GameState>, simulation))
  function legacy(phase: 'input' | 'update' | 'late') {
    return group<TickSystem<GameState>>(
      'game.' + phase,
      [
        (simulation) => {
          runGroup(systems, phase, simulation.state as State<GameState>, runOf(simulation).own.seen, simulation)
        },
      ],
      { phase },
    )
  }
  built.engine
    .add(...(definition.modules ?? []))
    .shared(...shared)
    .traits(...(traits.includes(position2D) ? traits : [position2D, ...traits]))
    .observers(...(definition.observers ?? []))
    .kinds(...(definition.kinds ?? []))
    .versions(...(definition.versions ?? []))
    .systems<GameState>({
      ...systems,
      onStart: [
        (simulation, options) => {
          const started = definition.start?.(options, simulation)
          synchronous(started, 'start')
          if (started) Object.assign(simulation.game as object, started)
          runGroup(systems, 'start', simulation.state as State<GameState>, [], simulation)
        },
        ...(systems?.onStart ?? []),
      ],
      onTick: [
        ...(systems?.input ? [legacy('input')] : []),
        ...(systems?.update ? [legacy('update')] : []),
        ...(systems?.onTick ?? []),
        ...ticks,
        ...(systems?.late ? [legacy('late')] : []),
      ],
    })
  return built
}

export function engineFor<GameState>(definition: GameDefinition<GameState>): Engine {
  return gameBuilder(definition).engine
}
