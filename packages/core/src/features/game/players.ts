import { type Inputs, context } from '../context/context.ts'
import type { Start, State } from './types.ts'

/** Give init and replay the same ordered ids, omitting here when every place is taken. */
export function startingPlayers(start: Start): Start {
  if (start.here === undefined) return start
  const { here, ...rest } = start
  const places = Array.from({ length: start.players }, (_, id) => id).filter((id) => here.includes(id))
  return places.length === start.players ? rest : { ...rest, here: places }
}

const absent = (input: Inputs[number] | undefined) => input?.away || input?.turned
const unchanged: readonly number[] = Object.freeze([])

/** The ids that joined or left at the start of this tick, in place order. */
export const playersJoined = (): readonly number[] => context().joined ?? unchanged
export const playersLeft = (): readonly number[] => context().left ?? unchanged

/** Compare with the saved players, so stepping from a restored state gives the same changes. */
export function updatePlayers(state: State<unknown>, inputs: Inputs): void {
  const own = context()
  if (state.places === undefined && !inputs.some(absent)) {
    own.joined = unchanged
    own.left = unchanged
    return
  }
  const places = state.places ?? state.players.length
  const joined: number[] = []
  const left: number[] = []
  for (let id = 0; id < places; id += 1) {
    const present = state.players.some((player) => player.id === id)
    if (absent(inputs[id])) {
      if (present) left.push(id)
    } else if (!present) joined.push(id)
  }
  own.joined = joined
  own.left = left
  if (!joined.length && !left.length) return
  state.players = state.players.filter(({ id }) => !absent(inputs[id]))
  for (const id of joined) state.players.push({ id })
  state.players.sort((first, second) => first.id - second.id)
  if (state.players.length < places) state.places = places
  else delete state.places
}
