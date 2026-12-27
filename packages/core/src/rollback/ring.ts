import type { Inputs, PlayerInput } from '../runtime/game.ts'
import type { Memento } from '../replay/memento.ts'
import { inputDelayTicks, mementoCount } from './numbers.ts'
import { cloneSnapshot } from '../replay/clone.ts'

/** Carries player input for a rollback step. */
export type RollbackInput = { place: number; from: number; list: PlayerInput[]; at: number }
/** Carries information exchanged by rollback peers. */
export type RollbackMessage =
  | ({ type: 'inputs' } & RollbackInput)
  | { type: 'idle'; place: number; from: number; to: number }
  | { type: 'gone' | 'back'; place: number; tick: number }

type Command = { input?: PlayerInput; idle?: boolean; here?: boolean }
type Frame = { commands: Command[]; seen: Set<string>; peaks: Map<string, number> }
const idle: PlayerInput = { down: [], sticks: {} }
const away: PlayerInput = { ...idle, away: true }

/** The relay owns presence. A controller can only supply actions. */
export function actions({ down, sticks, early, commands, turned }: PlayerInput): PlayerInput {
  if (commands?.some((item) => item.name.startsWith('develop.'))) throw Error('Development commands cannot run online.')
  if (turned) return { down: [], sticks: {}, turned }
  const names = Object.keys(sticks)
  // Two sticks may refer to the same tuple. Keep that relationship when copying them.
  if (names.length > 1 || commands) {
    const input: PlayerInput = { down, sticks }
    if (early) input.early = early
    if (commands) input.commands = commands
    return structuredClone(input)
  }
  const name = names[0]
  const copy: PlayerInput = { down: down.slice(), sticks: name === undefined ? {} : { [name]: [...sticks[name]!] } }
  if (early !== undefined) copy.early = { ...early }
  return copy
}

export function createRing<GameState>(initial: Memento<GameState>, places: number[]) {
  const states: Memento<GameState>[] = []
  // Only unconfirmed ticks and incoming batches live here. Confirmation retires a row and its effects together.
  const pending = new Map<number, Frame>()
  const latest = places.map(() => initial.tick)
  const changed = new Set<number>()
  const save = (snapshot: Memento<GameState>) => {
    states[snapshot.tick % mementoCount] = snapshot
  }
  save(initial)
  function at(tick: number): Memento<GameState> {
    const saved = states[tick % mementoCount]
    if (saved?.tick !== tick) throw new Error(`No rollback state at tick ${tick}.`)
    return saved
  }
  function frame(tick: number): Frame {
    let entry = pending.get(tick)
    if (!entry) {
      entry = { commands: places.map(() => ({})), seen: new Set(), peaks: new Map() }
      pending.set(tick, entry)
    }
    return entry
  }

  function receive(message: RollbackMessage, confirmed: number, present: number) {
    const { place } = message
    function add(tick: number, command: Command) {
      if (tick < confirmed) return
      const target = frame(tick).commands[place]
      if (target) Object.assign(target, command)
      if (tick < present) changed.add(tick)
    }
    if (message.type === 'inputs') {
      latest[place] = Math.max(latest[place] ?? 0, message.at)
      message.list.forEach((input, index) => add(message.from + index, { input: actions(input) }))
    } else if (message.type === 'idle') {
      for (let tick = Math.max(confirmed, message.from); tick <= message.to; tick++) add(tick, { idle: true })
    } else add(message.tick, { here: message.type === 'back' })
  }

  function resolve(tick: number) {
    const before = at(tick)
    let complete = true
    const inputs: Inputs = frame(tick).commands.map((command, place) => {
      const held = before.now[place]
      const here = command.here ?? (held ? !held.away : before.state.players.some(({ id }) => id === place))
      if (!here) return away
      if (command.idle || tick < inputDelayTicks) return idle
      if (command.input) return command.input
      complete = false
      if (!held || held.away) return idle
      if (!held.commands) return held
      const predicted = Object.assign({}, held)
      delete predicted.commands
      return predicted
    })
    return { inputs, complete }
  }

  function inputsForStep(tick: number): Inputs {
    const { inputs, complete } = resolve(tick)
    // Predictions come from game state, and idle or away players can share the same input.
    if (!complete || inputs.includes(idle) || inputs.includes(away)) return cloneSnapshot(inputs)
    return inputs.map(actions)
  }

  function correction(present: number) {
    let first = present
    for (const tick of changed) {
      if (tick < first && JSON.stringify(resolve(tick).inputs) !== JSON.stringify(at(tick + 1).now)) first = tick
    }
    changed.clear()
    return first
  }

  return {
    at,
    save,
    receive,
    resolve,
    inputsForStep,
    correction,
    frame,
    latest,
    forget: (tick: number) => pending.delete(tick),
    size: () => states.filter(Boolean).length,
  }
}
