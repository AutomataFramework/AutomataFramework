import type { Simulation } from '../engine/types.ts'
import { type SimulationHost, hostOf } from '../world/host.ts'
import type { State } from '../world/types.ts'

/** An external world for one run. Save its plain data into state and rebuild from it on load. */
export type GamePart<GameState> = {
  step?(state: State<GameState>, simulation: Simulation<GameState>): void
  save?(state: State<GameState>): void
  load?(state: State<GameState>): void
  stop?(): void
}

const key = Symbol('game parts')
export function registerPart<GameState>(own: SimulationHost, part: GamePart<GameState>): void {
  const parts = (own.parts.get(key) as Set<GamePart<unknown>> | undefined) ?? new Set<GamePart<unknown>>()
  own.parts.set(key, parts)
  parts.add(part)
  own.clearParts ??= () => {
    own.parts.delete(key)
    delete own.clearParts

    const errors: unknown[] = []
    for (const item of parts) {
      try {
        item.stop?.()
      } catch (error) {
        errors.push(error)
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Could not stop game parts')
  }
}

export function runParts(state: State<unknown>, ...args: ['step', Simulation] | ['save' | 'load']): void {
  const own = hostOf(state)
  const parts = own.parts.get(key) as Set<GamePart<unknown>> | undefined
  if (!parts) return

  for (const part of parts) {
    if (args[0] === 'step') part.step?.(state, args[1])
    else part[args[0]]?.(state)
  }
}
