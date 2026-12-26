import { frozen } from '../numbers/timers.ts'
import type { SimulationState, InputFrame } from '../engine/types.ts'
import type { Start } from '../world/types.ts'
import { type SimulationHost, type Inputs, type InsideHost, type Command } from '../world/host.ts'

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

export const replaying = Symbol('replaying recorded inputs')
export const commandSource = Symbol('command source')
type Source = { take(inputs: Inputs): Inputs; run(item: Command): void }

/**
 * Makes `inputs` the ones the game reads, and counts how long ago each press went down. Ages count up in place, because
 * a memento copies the presses it keeps. Every player has an object of their own: a copy of a shared one would still be
 * shared, and a press of one player would then reach the other.
 */
export function setInputs(state: SimulationState, own: SimulationHost, inputs: Inputs, held?: readonly boolean[]) {
  const source = own.parts.get(commandSource) as Source | undefined
  if (source && !own.parts.has(replaying)) inputs = source.take(inputs)
  const seen = held || own.masked.length ? maskInputs(own, inputs, held) : inputs
  const loaded = own.loaded === true
  const before = loaded ? seen : own.seen
  if (loaded) (own as InsideHost).loaded = undefined
  own.before = own.now
  own.now = inputs
  own.seenBefore = before
  own.seen = seen
  if (frozen(state)) {
    rememberInputs(own, state)
    state.pace!.frozenTicks++
    state.tick++
    return false
  }
  if (own.frozenPresses.length) restorePresses(own, held)
  const { seenBefore } = own

  if (own.presses.length !== own.seen.length) own.presses = pressesFor(own.seen.length, own.presses)
  const { presses } = own
  for (let player = 0; player < own.seen.length; player++) {
    const input = own.seen[player]
    if (held?.[player] || !input || input.away || input.turned) {
      presses[player] = {}
      continue
    }
    const current = presses[player]!
    for (const action in current) current[action]!.age++
    for (const action of input.down)
      if (loaded || !seenBefore[player]?.down.includes(action)) current[action] = { age: 0, taken: loaded }
  }
  return true
}

export function runInputCommands(
  state: SimulationState,
  own: SimulationHost,
  handle: ((command: Command, player: number) => void) | undefined,
  skip?: number[],
) {
  function run(item: Command, player: number) {
    if (!item.name.startsWith('develop.')) return handle?.(item, player)
    const source = own.parts.get(commandSource) as Source | undefined
    if (!source) throw Error('This play requires a development build with developModule().')
    source.run(item)
  }
  if (own.frozenCommands.length) {
    const waiting = own.frozenCommands
    own.frozenCommands = []
    for (const { command, player } of waiting) {
      if (state.outcome) return
      run(command, player)
    }
  }
  for (const { id } of state.players) {
    const commands = own.now[id]?.commands
    if (!commands) continue
    for (let index = skip?.[id] ?? 0; index < commands.length; index++) {
      if (state.outcome) return
      run(commands[index]!, id)
    }
  }
}

function rememberInputs(own: SimulationHost, state: SimulationState) {
  for (const { id } of state.players) {
    for (const command of own.now[id]?.commands ?? [])
      own.frozenCommands.push({ player: id, command: structuredClone(command) })
    const input = own.seen[id]
    if (!input || input.away || input.turned) continue
    for (const action of input.down) {
      if (own.seenBefore[id]?.down.includes(action)) continue
      while (own.frozenPresses.length <= id) own.frozenPresses.push([])
      const waiting = own.frozenPresses[id]!
      if (!waiting.includes(action)) waiting.push(action)
    }
  }
}

function restorePresses(own: SimulationHost, held?: readonly boolean[]) {
  own.seen = own.seen.slice()
  own.seenBefore = own.seenBefore.slice()
  for (const [player, waiting] of own.frozenPresses.entries()) {
    const input = own.seen[player] ?? { down: [], sticks: {} }
    if (!waiting.length || held?.[player] || input.away || input.turned) continue
    while (own.seen.length < player) own.seen.push({ down: [], sticks: {} })
    own.seen[player] = { ...input, down: [...new Set([...input.down, ...waiting])] }
    const before = own.seenBefore[player]
    if (before) own.seenBefore[player] = { ...before, down: before.down.filter((action) => !waiting.includes(action)) }
  }
  own.frozenPresses = []
}

/** Give init and replay the same ordered ids, omitting here when every place is taken. */
export function startingPlayers(start: Start): Start {
  if (start.owned) start = { ...start, owned: Object.freeze([...start.owned]) }
  if (start.here === undefined) return start
  const { here, ...rest } = start
  const places = Array.from({ length: start.players }, (_, id) => id).filter((id) => here.includes(id))
  return places.length === start.players ? rest : { ...rest, here: places }
}
