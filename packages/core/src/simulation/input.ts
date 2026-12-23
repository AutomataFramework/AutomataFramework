import type { Start } from '../world/types.ts'
import { type SimulationHost, type Inputs, type InsideHost } from '../world/host.ts'
import type { InputFrame } from '../engine/types.ts'

export function inputFrame(own: SimulationHost): InputFrame {
  const isDown = (action: string, player = 0) => own.seen[player]?.down.includes(action) ?? false
  return Object.freeze({
    isDown,
    wasPressed: (action: string, player = 0) =>
      !!own.seen[player]?.down.includes(action) && !own.seenBefore[player]?.down.includes(action),
    heldTicks: (action: string, player = 0) => (isDown(action, player) ? (own.presses[player]?.[action]?.age ?? 0) : 0),
    stick: (name: string, player = 0): readonly [number, number] => own.seen[player]?.sticks[name] ?? [0, 0],
  })
}

/** What the game may see while `held` hides a player's controls. An action held through that stays hidden until it is let go. */
function maskInputs(own: SimulationHost, inputs: Inputs, held?: readonly boolean[]): Inputs {
  let seen = inputs
  const masked: string[][] = []
  for (const [player, input] of inputs.entries()) {
    if (!input) continue
    const hidden = held?.[player]
      ? input.down
      : (own.masked[player]?.filter((action) => input.down.includes(action)) ?? [])
    if (hidden.length) {
      while (masked.length < player) masked.push([])
      masked.push(hidden)
    }
    if (!held?.[player] && !hidden.length) continue
    if (seen === inputs) seen = inputs.slice()
    seen[player] = held?.[player]
      ? { ...input, down: [], sticks: {} }
      : { ...input, down: input.down.filter((action) => !hidden.includes(action)) }
  }
  own.masked = masked
  return seen
}

const pressesFor = (players: number, before: SimulationHost['presses']) =>
  Array.from({ length: players }, (_, player) => before[player] ?? {})

/**
 * Makes `inputs` the ones the game reads, and counts how long ago each press went down. Ages count up in place, because
 * a memento copies the presses it keeps. Every player has an object of their own: a copy of a shared one would still be
 * shared, and a press of one player would then reach the other.
 */
export function setInputs(own: SimulationHost, inputs: Inputs, held?: readonly boolean[]): void {
  const seen = held || own.masked.length ? maskInputs(own, inputs, held) : inputs
  const loaded = own.loaded === true
  const seenBefore = loaded ? seen : own.seen
  if (loaded) (own as InsideHost).loaded = undefined
  own.before = own.now
  own.now = inputs
  own.seenBefore = seenBefore
  own.seen = seen

  if (own.presses.length !== seen.length) own.presses = pressesFor(seen.length, own.presses)
  const { presses } = own
  for (let player = 0; player < seen.length; player++) {
    const input = seen[player]
    if (held?.[player] || !input || input.away || input.turned) {
      presses[player] = {}
      continue
    }
    const current = presses[player]!
    for (const action in current) current[action]!.age++
    for (const action of input.down)
      if (loaded || !seenBefore[player]?.down.includes(action)) current[action] = { age: 0, taken: loaded }
  }
}

/** Give init and replay the same ordered ids, omitting here when every place is taken. */
export function startingPlayers(start: Start): Start {
  if (start.here === undefined) return start
  const { here, ...rest } = start
  const places = Array.from({ length: start.players }, (_, id) => id).filter((id) => here.includes(id))
  return places.length === start.players ? rest : { ...rest, here: places }
}
