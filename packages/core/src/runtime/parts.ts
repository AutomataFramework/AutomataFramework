import { type Context, context, partOf, provide } from '../world/context.ts'
import type { State } from '../world/types.ts'

/** An external world for one run. Save its plain data into state and rebuild from it on load. */
export type GamePart<GameState> = {
  step?(state: State<GameState>): void
  save?(state: State<GameState>): void
  load?(state: State<GameState>): void
  stop?(): void
}

const key = Symbol('game parts')
const owner = Symbol('state context')

/** A save or hash can be requested outside the context that created the state. */
export function bindParts(state: object): void {
  Object.defineProperty(state, owner, { value: context(), configurable: true })
}

export function registerPart<GameState>(part: GamePart<GameState>): void {
  const own = context()
  const parts = partOf(key, () => new Set<GamePart<unknown>>(), own)
  parts.add(part)
  own.clearParts ??= () => {
    own.parts.delete(key)
    delete own.clearParts
    provide(own, () => {
      const errors: unknown[] = []
      for (const item of parts) {
        try {
          item.stop?.()
        } catch (error) {
          errors.push(error)
        }
      }
      if (errors.length) throw new AggregateError(errors, 'Could not stop game parts')
    })
  }
}

export function runParts(state: State<unknown> & { [owner]?: Context }, hook: 'step' | 'save' | 'load'): void {
  const own = state[owner]
  const parts = own?.parts.get(key) as Set<GamePart<unknown>> | undefined
  if (!own || !parts) return
  provide(own, () => {
    for (const part of parts) part[hook]?.(state)
  })
}
