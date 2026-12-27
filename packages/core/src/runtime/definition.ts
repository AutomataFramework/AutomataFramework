import { soundAction } from '../game-actions/actions.ts'
import { builder } from '../engine/plan.ts'
import type { Module as GameModule } from '../engine/types.ts'
import type { GameDefinition, ObjectsOf } from '../engine/definition.ts'
import type { Engine, EnginePlan, GroupOptions, SystemGroup, TickSystem } from '../engine/types.ts'
import {
  orderProblemDetails as groupProblems,
  type OrderProblem,
  runGroup,
  synchronous,
} from '../schedule/system-groups.ts'
import type { ScheduleName } from '../schedule/compile.ts'
import { updateScenes } from '../scenes/scenes.ts'
import { runOf } from '../simulation/run.ts'
import type { State } from '../world/types.ts'
/** Schedule systems together under a name that other groups can reference.
 * @param name - Group name.
 * @param systems - Systems to run together.
 * @param options - Ordering and execution rules.
 * @example `group('combat', [applyHits], { after: ['movement'] })` */
export function group<System>(
  name: string,
  systems: readonly System[],
  options: GroupOptions = {},
): SystemGroup<System> {
  return { ...options, name, systems }
}

/** Creates an engine for registering game modules. */
export function createEngine(): Engine {
  return builder().engine.actions(soundAction)
}

export function gameBuilder<GameState>(definition: GameDefinition<GameState>): ReturnType<typeof builder> {
  const built = builder(definition as GameDefinition)
  const { systems, shared = [], traits = [], update } = definition
  const ticks: TickSystem<GameState>[] = []
  if (update) ticks.push((simulation) => update(simulation.game as ObjectsOf<GameState>, simulation))
  if (definition.player !== undefined) built.engine.player(definition.player)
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
    .actions(soundAction)
    .add(...(definition.modules ?? []))
    .shared(...shared)
    .traits(...traits)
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
        ...(definition.scenes?.length ? [group('game.scenes', [updateScenes], { phase: 'update' })] : []),
        ...(systems?.onTick ?? []),
        ...ticks,
        ...(systems?.late ? [legacy('late')] : []),
      ],
    })
  return built
}

/**
 * Builds an engine for a game definition.
 * @param definition - Game and module configuration.
 */
export function engineFor<GameState>(definition: GameDefinition<GameState>): Engine {
  const engine = gameBuilder(definition).engine
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    const page = globalThis as { __automataModules?: (modules: readonly GameModule[]) => GameModule[] }
    const extra = page['__automataModules']
    if (extra) engine.add(...extra(definition.modules ?? []))
  }
  return engine
}

/**
 * The plan with nothing loaded, for a tool that looks at what a game registers.
 * @param definition - Game definition to compile.
 */
export function planFor<GameState>(definition: GameDefinition<GameState>): EnginePlan {
  return gameBuilder(definition).prepare().plan
}

/**
 * Check all four schedules after module registration, before loading assets or opening a renderer.
 * @param game - Game definition to inspect.
 * @param args - Group name and ordered sets for a single schedule.
 */
export function orderProblemDetails<GameState>(game: GameDefinition<GameState>): Record<ScheduleName, OrderProblem[]>
export function orderProblemDetails(...args: Parameters<typeof groupProblems>): OrderProblem[]
export function orderProblemDetails(...args: [GameDefinition] | Parameters<typeof groupProblems>) {
  if (args.length === 2) return groupProblems(...args)
  const groups = gameBuilder(args[0]).groups()
  return {
    onStart: groupProblems('onStart', groups.onStart),
    onTick: groupProblems('onTick', groups.onTick),
    onPrepare: groupProblems('onPrepare', groups.onPrepare),
    onDraw: groupProblems('onDraw', groups.onDraw),
  }
}
