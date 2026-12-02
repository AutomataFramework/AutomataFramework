import { context } from '../context/context.ts'
import type { State } from './game.ts'

/**
 * Something a running game owns beside its state that `update` changes, such as a physics world (Service Locator,
 * one list per context). Core cannot import such a package, so the package adds itself here: `step` runs after the
 * game's `update` each tick, `save` writes it into the state before the state becomes JSON, and `load` reads it
 * back after a save is loaded.
 */
export type Part = {
  step(state: State<unknown>): void
  save(state: State<unknown>): void
  load(state: State<unknown>): void
  /** Lets go of what it holds when a new game starts in its place. */
  stop?(): void
}

const key = Symbol('game parts')
const own = (): Map<string, Part> => {
  const all = context().parts
  let parts = all.get(key) as Map<string, Part> | undefined
  if (!parts) {
    parts = new Map()
    all.set(key, parts)
  }
  return parts
}

/** Adds a part to the running game under `name`; adding the same name again replaces it. */
export const addPart = (name: string, part: Part): void => void own().set(name, part)
/** The running game's parts, in the order they were added. */
export const parts = (): Part[] => [...own().values()]
/** A new game starts with none: each part is stopped first. */
export function clearParts(): void {
  for (const part of own().values()) part.stop?.()
  own().clear()
}

/**
 * What runs a tick in place of `update` while something holds the game, such as a cutscene. It returns true when it
 * took the tick (and moved `state.tick` itself). Set once by the package that owns it.
 */
type Interlude = (state: State<unknown>) => boolean
let interlude: Interlude = () => false
export const setInterlude = (next: Interlude): void => void (interlude = next)
export const runInterlude = (state: State<unknown>): boolean => interlude(state)
