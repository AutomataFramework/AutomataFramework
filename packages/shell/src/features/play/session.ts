import {
  type Bindings,
  type Controls,
  type Game,
  type Inputs,
  type Context,
  type Stage,
  type State,
  createFeed,
  createSaves,
  newState,
  provide,
  step,
} from '@automataframework/core'
import { readInputs, startLoop } from '@automataframework/core/browser'
import { atom } from 'nanostores'
import type { Events } from '../bus/bus.ts'

/**
 * One game being played behind the screens: its context, its state, the inputs it reads, its saves and its loop.
 * The screens decide when it plays; this keeps the state and says when it ends or fails.
 */
const named = (player: number, action: string): string => `${player}:${action}`
const downOf = (inputs: Inputs): Set<string> =>
  new Set(inputs.flatMap((one, player) => one.down.map((action) => named(player, action))))

export function createSession<G>(options: {
  game: Game<G>
  /** The game's own context: its inputs, its world and its renderer. */
  own: Context
  stage: Stage
  controls: Controls | undefined
  /** The reader keeps this one list; a remap changes what is in it, so the next tick already reads the new keys. */
  bindings: Bindings[]
  saves: ReturnType<typeof createSaves>
  feed: ReturnType<typeof createFeed>
  events: Events
  setState(state: State<G>): void
  /** Told each time a save is loaded into the game. */
  loaded(state: State<G>): void
}) {
  const { game, own, stage, bindings, saves, feed, events } = options
  const reader = options.controls ? readInputs(options.controls, bindings) : undefined
  let pointer: [number, number] | null = null
  stage.canvas.addEventListener('pointerdown', (e) => (pointer = stage.pointAt(e.clientX, e.clientY)))
  stage.canvas.addEventListener('pointermove', (e) => pointer && (pointer = stage.pointAt(e.clientX, e.clientY)))
  window.addEventListener('pointerup', () => (pointer = null))
  const real = (): Inputs => {
    const inputs = reader?.read() ?? [{ down: [], sticks: {} }]
    const first = inputs[0]
    if (first && pointer) {
      first.down = [...first.down, 'pointer']
      first.sticks = { ...first.sticks, pointer }
    }
    return inputs
  }

  // A key or button pressed on a menu (Enter on Resume) is not a press in the game: as play begins (`settle`), what is
  // down then is left out of the game until it is let go. A press that begins after the menu is the game's at once.
  // `skipScene` adds a new press of `skip` to the next tick instead.
  let stale = new Set<string>()
  let skipNext = false
  const fresh = (inputs: Inputs): Inputs => {
    const down = downOf(inputs)
    for (const key of stale) if (!down.has(key)) stale.delete(key)
    for (const [player, one] of inputs.entries())
      one.down = one.down.filter((action) => !stale.has(named(player, action)))
    const first = inputs[0]
    if (skipNext && first) first.down = [...first.down, 'skip']
    skipNext = false
    return inputs
  }

  const players = (): number => Math.max(1, bindings.length)
  const set = (next: State<G>): State<G> => {
    options.setState(next)
    return next
  }
  let current = set(provide(own, () => newState(game, { players: players(), seed: 1 })))
  let slot = '1'
  const hasSave = atom(saves.list().length > 0)
  const savesChanged = atom(0)
  const refreshSaves = (): void => {
    hasSave.set(saves.list().length > 0)
    savesChanged.set(savesChanged.get() + 1)
  }

  return {
    reader,
    hasSave,
    savesChanged,
    refreshSaves,
    state: (): State<G> => current,
    players,
    slot: () => slot,
    setSlot: (which: string): void => void (slot = which),
    /** A fresh game in the first empty slot (or slot 1), with a new seed. */
    newGame(): void {
      const empty = (['1', '2', '3'] as const).find((s) => !saves.list().some((row) => row.slot === s))
      slot = empty ?? '1'
      current = set(provide(own, () => newState(game, { players: players(), seed: Date.now() & 0x7fffffff || 1 })))
    },
    /** The slot of the newest save, if there is one. */
    newestSave: (): string | undefined => saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]?.slot,
    /** The autosave slot is written with the player's own slot, never after a win or lose. */
    save(): void {
      if (current.outcome === null) {
        provide(own, () => {
          saves.write(slot, current as State<unknown>)
          if (slot !== 'auto') saves.write('auto', current as State<unknown>)
        })
        events.emit('saved', { slot })
      }
      refreshSaves()
    },
    /** Play begins: what is held now came from a menu, and the game does not see it until it is let go. */
    settle: (): void => void (reader && (stale = downOf(real()))),
    /** The game's next tick reads a new press of `skip`, even right after a menu. */
    skipScene: (): void => void (skipNext = true),
    /** Loads a slot into the game (its world too); false when there is nothing there that can be read. */
    load(which: string): boolean {
      const read = provide(own, () => saves.read(which))
      if (!read.ok) return false
      slot = which
      current = set(read.value as State<G>)
      options.loaded(current)
      return true
    },
    /** Starts the loop: steps only while `playing()` says so; the screens above keep working when the game fails. */
    start(hooks: {
      playing(): boolean
      ended(outcome: 'win' | 'lose'): void
      drawn(): void
      failed(error: unknown): void
    }) {
      return startLoop({
        step(): void {
          if (!hooks.playing()) return
          const begun = performance.now()
          current = set(
            provide(own, () =>
              step(
                game,
                current,
                feed.next(() => fresh(real())),
              ),
            ),
          )
          stage.timeUpdate(performance.now() - begun)
          if (current.outcome !== null) hooks.ended(current.outcome)
        },
        draw(): void {
          stage.draw(game, current)
          hooks.drawn()
        },
        onError: (error) => hooks.failed(error),
      })
    },
  }
}

export type Session = ReturnType<typeof createSession>
