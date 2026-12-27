import { gameTick } from '../numbers/timers.ts'
import type { Game, State } from '../runtime/game.ts'
import type { RuleManager } from '../rules/manager.ts'
import type { RuleMemory } from '../rules/memory.ts'

/**
 * Builds a command handler backed by game rules.
 * @param manager - Rule manager executing actions.
 * @param read - Retrieves rule context from game state.
 */
export function commandRunner<GameState, Subject = undefined>(
  manager: RuleManager<Subject>,
  read: (state: State<GameState>, player: number) => { memory: RuleMemory; subject?: Subject },
): NonNullable<Game<GameState>['command']> {
  return (state, command, player, simulation) => {
    const { memory, ...options } = read(state, player)
    manager.command(simulation, memory, command, { ...options, tick: gameTick(state), player })
  }
}
