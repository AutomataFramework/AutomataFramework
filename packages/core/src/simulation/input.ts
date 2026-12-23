import type { Start } from '../world/types.ts'
import type { SimulationHost, Inputs } from '../world/host.ts'
import type { InputFrame } from '../engine/types.ts'

export function inputFrame(own: SimulationHost): InputFrame {
  const isDown = (action: string, player = 0) => own.seen[player]?.down.includes(action) ?? false
  return Object.freeze({
    isDown,
    wasPressed: (action: string, player = 0) =>
      isDown(action, player) && !own.seenBefore[player]?.down.includes(action),
    heldTicks: (action: string, player = 0) => (isDown(action, player) ? (own.presses[player]?.[action]?.age ?? 0) : 0),
    stick: (name: string, player = 0): readonly [number, number] => own.seen[player]?.sticks[name] ?? [0, 0],
  })
}

export function setInputs(own: SimulationHost, inputs: Inputs, held?: readonly boolean[]): void {
  own.before = own.now
  own.now = inputs
  own.seenBefore = own.seen
  let seen = inputs
  if (held || own.masked.length) {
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
  }
  const loaded = own.loaded === true
  if (loaded) {
    own.seenBefore = seen
    delete own.loaded
  }
  own.seen = seen
  own.presses = seen.map((input, player) => {
    if (held?.[player] || !input || input.away || input.turned) return {}
    const kept: SimulationHost['presses'][number] = {}
    const previous = own.presses[player]
    if (previous)
      for (const action of Object.keys(previous)) {
        const press = previous[action]!
        kept[action] = { age: press.age + 1, taken: press.taken }
      }
    const before = own.seenBefore[player]?.down ?? []
    for (const action of input.down) if (loaded || !before.includes(action)) kept[action] = { age: 0, taken: loaded }
    return kept
  })
}

/** Give init and replay the same ordered ids, omitting here when every place is taken. */
export function startingPlayers(start: Start): Start {
  if (start.here === undefined) return start
  const { here, ...rest } = start
  const places = Array.from({ length: start.players }, (_, id) => id).filter((id) => here.includes(id))
  return places.length === start.players ? rest : { ...rest, here: places }
}
