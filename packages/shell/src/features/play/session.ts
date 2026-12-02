import {
  type Bindings,
  type Controls,
  type Edition,
  type Episodes,
  type Result,
  type Start,
  type Game,
  type Inputs,
  type Context,
  type State,
  createFeed,
  createSaves,
  isOpen,
  newState,
  nextAfter,
  provide,
  step,
} from '@automataframework/core'
import { readInputs, startLoop } from '@automataframework/core/browser'
import { atom } from 'nanostores'
import type { Events } from '../bus/bus.ts'

/** A seed for a new game: different each time, never 0. */
const newSeed = (): number => Date.now() & 0x7fffffff || 1

type Stage = {
  canvas: HTMLCanvasElement
  pointAt(x: number, y: number): [number, number]
  timeUpdate(ms: number): void
  draw<GameState>(game: Game<GameState>, state: State<GameState>): void
}

/**
 * One game being played behind the screens: its context, its state, the inputs it reads, its saves and its loop.
 * The screens decide when it plays; this keeps the state and says when it ends or fails.
 */
export function createSession<GameState>(options: {
  game: Game<GameState>
  /** The game's own context: its inputs, its world and its renderer. */
  own: Context
  stage: Stage
  controls: Controls | undefined
  /** The reader keeps this one list; a remap changes what is in it, so the next tick already reads the new keys. */
  bindings: Bindings[]
  saves: ReturnType<typeof createSaves>
  feed: ReturnType<typeof createFeed>
  events: Events
  setState(state: State<GameState>): void
  /** Told each time a save is loaded into the game. */
  loaded(state: State<GameState>): void
  /** For a game in episodes: its episodes file and the edition this build plays. */
  episodes?: { file: Episodes; edition: Edition } | undefined
}) {
  const { game, own, stage, bindings, saves, feed, events } = options
  const reader = options.controls ? readInputs(options.controls, bindings, { surface: stage.canvas }) : undefined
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

  const players = (): number => Math.max(1, bindings.length)
  const set = (next: State<GameState>): State<GameState> => {
    options.setState(next)
    return next
  }
  // A game in episodes knows which one is played and what the one before handed on. Both travel with the save, so a
  // playthrough in one slot never takes another's carry.
  const run = options.episodes
  const firstEpisode = run?.file.episodes.find((e) => isOpen(run.edition, e))?.id ?? run?.file.episodes[0]?.id
  let episode = firstEpisode
  let carried: unknown
  const begin = (seed: number): State<GameState> => {
    const start: Start = { players: players(), seed }
    if (episode !== undefined) start.episode = episode
    if (carried !== undefined) start.carried = structuredClone(carried)
    return set(provide(own, () => newState(game, start)))
  }
  const nextOpen = () => {
    const next = run && episode !== undefined ? nextAfter(run.file, episode) : undefined
    return next && run && isOpen(run.edition, next) ? next : undefined
  }

  let current = begin(1)
  let slot = '1'
  const hasSave = atom(saves.list().length > 0)
  const savesChanged = atom(0)
  const refreshSaves = (): void => {
    hasSave.set(saves.list().length > 0)
    savesChanged.set(savesChanged.get() + 1)
  }

  /** The autosave slot is written with the player's own slot, never after a win or lose. */
  function save(): void {
    if (current.outcome === null) {
      const about = run ? { ...(episode === undefined ? {} : { episode }), carried } : {}
      saves.write(slot, current as State<unknown>, about)
      if (slot !== 'auto') saves.write('auto', current as State<unknown>, about)
      events.emit('saved', { slot })
    }
    refreshSaves()
  }

  return {
    reader,
    hasSave,
    savesChanged,
    refreshSaves,
    state: (): State<GameState> => current,
    players,
    slot: () => slot,
    setSlot: (which: string): void => void (slot = which),
    /**
     * A fresh game from the first episode, with a new seed, in the first slot that holds nothing, else in slot 1, 2 or 3
     * if it holds a save this game can read, else only in the autosave (the game's own mirror, which may be rewritten).
     * A save this game cannot read, from a newer version, is never written over.
     */
    newGame(): void {
      const playerSlots = ['1', '2', '3'] as const
      const readable = new Set(saves.list().map((row) => row.slot))
      slot = playerSlots.find((s) => saves.exportSlot(s) === '') ?? playerSlots.find((s) => readable.has(s)) ?? 'auto'
      episode = firstEpisode
      carried = undefined
      current = begin(newSeed())
    },
    /** Plays the same episode again, in the same slot, with what it started with. */
    retry(): void {
      current = begin(newSeed())
    },
    /** The episode being played, for a game in episodes. */
    episode: (): string | undefined => episode,
    /** True when the episode after this one is open in this edition. */
    canPlayNext: (): boolean => nextOpen() !== undefined,
    /**
     * Starts the next episode in the same slot with what the won one hands on (`Game.carry`), and saves at once, so
     * Continue comes back to it. False when the next one is not open here.
     */
    nextEpisode(): boolean {
      const next = nextOpen()
      if (!next) return false
      carried = game.carry ? structuredClone(game.carry(current)) : undefined
      episode = next.id
      current = begin(newSeed())
      save()
      return true
    },
    /** The slot of the newest save, if there is one. */
    newestSave: (): string | undefined => saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]?.slot,
    /** The autosave slot is written with the player's own slot, never after a win or lose. */
    save,
    /** True when the slot holds something, even a save this game cannot read. */
    holds: (which: string): boolean => saves.exportSlot(which) !== '',
    /** Loads a slot into the game (its world, episode and carry too); the plain problem when it cannot be read. */
    load(which: string): Result<true> {
      const read = provide(own, () => saves.read(which))
      if (!read.ok) return read
      const about = saves.aboutOf(which)
      slot = which
      episode = run ? (about.episode ?? firstEpisode) : undefined
      carried = about.carried
      current = set(read.value as State<GameState>)
      options.loaded(current)
      return { ok: true, value: true }
    },
    /** Starts the loop: steps only while `playing()` says so; the screens above keep working when the game fails. */
    start(hooks: {
      playing(): boolean
      ended(outcome: 'win' | 'lose'): void
      drawn(): void
      failed(error: unknown): void
    }) {
      let wasPlaying = false
      return startLoop({
        step(): void {
          // A key tapped on a menu is the menu's: what came and went before play (re)starts is dropped, so the game's
          // first tick does not see it. What is still held stays held.
          if (!hooks.playing()) {
            wasPlaying = false
            return
          }
          if (!wasPlaying) reader?.forget()
          wasPlaying = true
          const begun = performance.now()
          current = set(provide(own, () => step(game, current, feed.next(real))))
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
