import { context } from '../context/context.ts'
import { content } from '../content/load.ts'
import { type State, wasPressed } from '../game/game.ts'
import { setInterlude } from '../game/parts.ts'
import { playSound } from '../audio/queue.ts'
import type { Cutscene, Shot } from './kinds.ts'

type Step = Cutscene['steps'][number]
type Running = NonNullable<State<unknown>['cutscene']>

/** One `set` line as a command (Command): a pure change to the state, done in watching and in skipping alike. */
function apply(state: State<unknown>, set: NonNullable<Step['set']>): void {
  const [first, ...rest] = set.path.split('.')
  if (first === 'objective') {
    state.objective = String(set.value)
    return
  }
  let at = state.game as Record<string, unknown>
  for (const key of rest.slice(0, -1)) {
    if (typeof at[key] !== 'object' || at[key] === null) at[key] = {}
    at = at[key] as Record<string, unknown>
  }
  at[rest.at(-1) as string] = structuredClone(set.value)
}

// The cutscene files a game has played, by id, kept per game: the state holds only the id and the tick.
const key = Symbol('cutscenes')
const played = (): Map<string, Cutscene> => {
  const parts = context().parts
  let all = parts.get(key) as Map<string, Cutscene> | undefined
  if (!all) parts.set(key, (all = new Map()))
  return all
}
const fileOf = (id: string): Cutscene => played().get(id) ?? content<Cutscene>(id)

/**
 * Starts a cutscene from the game's `update` (State). From the next tick it holds the game: `update`, physics and the
 * game's own timers stand still, only `skip` is read, and its `set` lines change the state on their ticks.
 */
export function playCutscene(state: State<unknown>, file: Cutscene): void {
  played().set(file.id, file)
  // `step` adds the tick for this `update` after it, so the cutscene's ticks start at the next one.
  state.cutscene = { id: file.id, tick: 0, endsAt: state.tick + 1 + file.length }
  for (const line of file.steps) if (line.at === 0) start(state, line)
}

// What a line does when its tick comes while watching; `set` is the only one that changes the state.
function start(state: State<unknown>, line: Step): void {
  if (line.set) apply(state, line.set)
  else if (line.sound) playSound(line.sound)
}

// Skip on a new press only (Double Buffer: this tick's inputs against the last), so a held key never skips twice.
const skipping = (): boolean => wasPressed('skip')

/**
 * One tick of a cutscene in place of `update`. Skip jumps to its end at once: the tick becomes `endsAt` (the ticks it
 * would have taken pass with no `update` and no part, as in watching) and every `set` not yet done is done, in order,
 * so skipping and watching always reach the same state.
 */
function advance(state: State<unknown>): boolean {
  const running = state.cutscene
  if (!running) return false
  const file = fileOf(running.id)
  if (skipping()) {
    for (const line of file.steps) if (line.set && line.at > running.tick) apply(state, line.set)
    finish(state, running)
    return true
  }
  running.tick += 1
  state.tick += 1
  if (state.tick >= running.endsAt) finish(state, running)
  else for (const line of file.steps) if (line.at === running.tick) start(state, line)
  return true
}

function finish(state: State<unknown>, running: Running): void {
  state.tick = running.endsAt
  state.cutscene = null
}

setInterlude(advance)

/** What the screen shows of the cutscene playing: the last caption, the last described-audio line and the shot. */
export function cutsceneView(state: State<unknown>): { caption: string; described: string; shot: Shot | null } | null {
  const running = state.cutscene
  if (!running) return null
  const lines = fileOf(running.id).steps.filter((line) => line.at <= running.tick)
  const last = <K extends 'say' | 'describe' | 'shot'>(k: K): Step[K] | undefined => lines.findLast((l) => l[k])?.[k]
  return { caption: last('say') ?? '', described: last('describe') ?? '', shot: last('shot') ?? null }
}
