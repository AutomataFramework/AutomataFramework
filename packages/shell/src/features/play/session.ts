import {
  type Bindings,
  type Controls,
  type Edition,
  type Episodes,
  type Result,
  type Start,
  type Game,
  type Context,
  type State,
  type Seat,
  createFeed,
  createSaves,
  isOpen,
  newState,
  nextAfter,
  provide,
  runReload,
  step,
  takeCheckpoint,
  takeReloaded,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { rendererName2D } from '@automataframework/2d'
import { atom } from 'nanostores'
import type { Events } from '../bus/bus.ts'
import { savedSeats } from '../flow/saved-seats.ts'
import { takePicture } from '../save-picture/picture.ts'
import { keepRounds } from '../round/round.ts'
import { playInput } from '../play-input/input.ts'
import { retryPoint } from '../retry-point/retry.ts'
import { firstOpen } from '../preload/guess.ts'

export { debugShowing } from '../pointer/pointer.ts'

/** A seed for a new game: different each time, never 0. */
const newSeed = (): number => Date.now() & 0x7fffffff || 1

type Stage = {
  canvas: HTMLCanvasElement
  pointAt(x: number, y: number): [number, number]
  timeUpdate(ms: number): void
  draw<GameState>(game: Game<GameState>, state: State<GameState>): void
  /** The part always seen, in the canvas's own pixels: all a save's picture shows (step 10c). */
  seen(): { left: number; top: number; width: number; height: number }
}

/**
 * One game being played behind the screens: its context, its state, the inputs it reads, its saves and its loop.
 * The screens decide when it plays; this keeps the state and says when it ends or fails.
 */
export function createSession<GameState>(options: {
  online?: import('../room-session/session.ts').RoomSession<GameState> | undefined
  game: Game<GameState>
  /** The game's own context: its inputs, its world and its renderer. */
  own: Context
  stage: Stage
  controls: Controls | undefined
  /** The reader keeps this one list; a remap changes what is in it, so the next tick already reads the new keys. */
  bindings: Bindings[]
  saves: ReturnType<typeof createSaves>
  seats?(): readonly Seat[]
  feed: ReturnType<typeof createFeed>
  events: Events
  setState(state: State<GameState>): void
  /** Told each time a save is loaded into the game. */
  loaded(state: State<GameState>): void
  /** For a game in episodes: its episodes file and the edition this build plays. */
  episodes?: { file: Episodes; edition: Edition } | undefined
  /** Draws the frame with `draw` and gives back its picture for a save; the stage's own canvas, read at once, by default. */
  picture?(draw: () => void): string | undefined
  /** One of the game's screens has a `watch-replay` button: only then is each round kept. */
  keepsRounds?: boolean
  /** Reads an episode's files if they are not read yet (`loadEpisode`), behind the loading screen; none: all are read. */
  readEpisode?(episode: string, quietly?: boolean): Promise<Result<void>>
}) {
  const { game, own, stage, bindings, saves, feed, events, online } = options
  const retry = retryPoint(game, own, saves)
  const seats = options.seats?.()
  const { reader, pointer, real } = playInput(stage, options.controls, bindings, seats)
  const players = (): number => seats?.length ?? Math.max(1, bindings.length)
  const set = (next: State<GameState>): State<GameState> => {
    options.setState(next)
    return next
  }
  // A game in episodes knows which one is played and what the one before handed on. Both travel with the save, so a
  // playthrough in one slot never takes another's carry.
  const run = options.episodes
  const firstEpisode = firstOpen(run)
  let episode = firstEpisode
  let carried: unknown
  // A file changed live waits here for the next step of play; a new state, read from the new file, needs none.
  let reloadDue = false
  const begin = (seed: number): State<GameState> => {
    reloadDue = false
    const start: Start = { players: players(), seed }
    if (seats) start.here = seats.flatMap((seat, index) => (seat ? [index] : []))
    if (episode !== undefined) start.episode = episode
    if (carried !== undefined) start.carried = structuredClone(carried)
    return set(provide(own, () => newState(game, start)))
  }
  // True while the episode about to be played is read: the loop steps nothing until its state is made.
  let reading = false
  const readOf = async (which: string | undefined, quietly = false): Promise<Result<void>> => {
    if (which === undefined || !options.readEpisode) return { ok: true, value: undefined }
    reading = !quietly
    return options.readEpisode(which, quietly).finally(() => void (reading = false))
  }
  // The menu's likely pick made ready before its press (9-p b), only before any play: its state is `current` already.
  // `slot` is the save it was read from. Play takes it away; dropped, the menu's own game comes back (critic B, R1).
  let ready: { slot?: string | undefined } | undefined
  let started = false
  const take = (slot?: string): boolean => {
    takeChanges()
    const kept = ready !== undefined && ready.slot === slot
    ;[ready, started, reloadDue] = [undefined, true, false]
    return kept
  }
  const unready = (): void => void (ready && ([ready, current] = [undefined, begin(1)]))
  // A damaged save with an earlier one counts, by that save's time: Continue then offers it (step 10).
  const newest = (): string | undefined => saves.playable().toSorted((a, b) => b.savedAt - a.savedAt)[0]?.slot
  const nextOpen = () => {
    const next = run && episode !== undefined ? nextAfter(run.file, episode) : undefined
    return next && run && isOpen(run.edition, next) ? next : undefined
  }

  let current = begin(1)
  const rounds = keepRounds({
    game,
    own,
    on: options.keepsRounds === true,
    state: { get: () => current, set: (next) => void (current = set(next)) },
  })
  // Ticks played in this playthrough: one per step that ran, so time on a menu or on pause is not play. It travels
  // with the save, never in the state, so the hash and every replay stay as they are.
  let played = 0
  const hasSave = atom(saves.playable().length > 0)
  const savesChanged = atom(0)
  /** True when no step has run since the last save, by hand or by itself: leaving play then loses nothing. */
  const playSaved = atom(true)
  /** True when the last save could not be kept: the pause screen says so. */
  const cannotKeep = atom(false)
  const refreshSaves = (): void => {
    hasSave.set(saves.playable().length > 0)
    savesChanged.set(savesChanged.get() + 1)
  }
  let warned = false
  const picture =
    options.picture ??
    ((draw: () => void): string | undefined => {
      const taken = takePicture(stage.canvas, draw, undefined, stage.seen())
      if (taken === undefined && !warned) {
        warned = true
        const renderer = provide(own, () => {
          try {
            return rendererName2D()
          } catch {
            return 'none'
          }
        })
        console.warn(`The game's picture could not be read for a save (renderer: ${renderer}); it is kept without one.`)
      }
      return taken
    })

  function write(slot: string): boolean {
    const shot = picture(() => provide(own, () => stage.draw(game, current)))
    const about = {
      ...(run ? { ...(episode === undefined ? {} : { episode }), carried } : {}),
      played,
      ...(options.seats ? { seats: savedSeats(current, options.seats()) } : {}),
      ...(shot === undefined ? {} : { picture: shot }),
    }
    const kept = saves.write(slot, current as State<unknown>, about).ok
    cannotKeep.set(!kept)
    if (kept) {
      playSaved.set(true)
      events.emit('saved', { slot })
    }
    refreshSaves()
    return kept
  }

  const save = (): boolean => retry.save(current, write)

  /** One step of the game, the play time with it, and the Autosave when the step called `checkpoint()`. */
  function advance(): void {
    if (reloadDue) {
      reloadDue = false
      provide(own, () => runReload(game, current))
      takeCheckpoint(own)
      rounds.begin()
    }
    const inputs = feed.next(real)
    rounds.note(inputs)
    current = set(provide(own, () => step(game, current, inputs)))
    played += 1
    playSaved.set(false)
    const marked = takeCheckpoint(own)
    rounds.stepped(marked)
    if (marked) save()
  }

  /** Each drawn frame: a file changed live drops the kept round, and the next step of play runs `reload` first. */
  function takeChanges(): void {
    if (takeReloaded(own).length === 0) return
    unready()
    reloadDue = true
    rounds.begin()
  }

  return {
    reader,
    online,
    /** The debug window's speed, 1 until it sets another: one factor of the speed the game runs at. */
    debugSpeed: atom(1),
    hasSave,
    hasReplay: rounds.hasReplay,
    changedBars: rounds.changedBars,
    replay: rounds.port,
    slow: rounds.slow,
    same: rounds.same,
    savesChanged,
    playSaved,
    cannotKeep,
    refreshSaves,
    state: (): State<GameState> => current,
    players,
    /** Ticks played in this playthrough. */
    played: (): number => played,
    advance,
    takeChanges,
    newGame(): void {
      retry.start()
      ;[episode, carried, played] = [firstEpisode, undefined, 0]
      current = take() && !seats ? current : begin(newSeed())
      rounds.begin()
      playSaved.set(true)
    },
    /** Play that was left on purpose (Main menu): nothing is lost any more by loading another save. */
    forget: (): void => playSaved.set(true),
    retry(): void {
      const restored = online?.play.state ? undefined : retry.read(current)
      current = restored ? set(restored) : begin(newSeed())
      rounds.begin()
      if (restored) save()
    },
    /** The episode being played, for a game in episodes. */
    episode: (): string | undefined => episode,
    /** True when the episode after this one is open in this edition. */
    canPlayNext: (): boolean => nextOpen() !== undefined,
    /**
     * Starts the next episode with what the won one hands on (`Game.carry`), and autosaves at once, so
     * Continue comes back to it, once its files are read. False when the next one is not open here or cannot be read.
     */
    async nextEpisode(): Promise<boolean> {
      const next = nextOpen()
      if (!next || !(await readOf(next.id)).ok) return false
      carried = game.carry ? structuredClone(game.carry(current)) : undefined
      retry.start()
      episode = next.id
      current = begin(newSeed())
      rounds.begin()
      save()
      return true
    },
    /** The slot of the newest save, if there is one. */
    newestSave: newest,
    /** The menu's likely pick made ready, its files read quietly first; only before any play (9-p b, `ready`). */
    async prepare(pick: 'continue' | 'new-game'): Promise<void> {
      const slot = pick === 'continue' ? newest() : undefined
      if (started || (pick === 'continue' && slot === undefined)) return
      unready()
      const its = slot === undefined || !run ? firstEpisode : (saves.aboutOf(slot).episode ?? firstEpisode)
      if (!(await readOf(run ? its : undefined, true)).ok || started) return
      const made = slot === undefined ? { ok: true, value: begin(newSeed()) } : provide(own, () => saves.read(slot))
      if (made.ok) [current, ready] = [set(made.value as State<GameState>), { slot }]
    },
    /** A ready pick goes (the saves, a setting, the language or the size changed): its press starts as any other. */
    drop: unready,
    save,
    /** Save by hand into slots 1 to 3. A damaged slot can be overwritten, a newer version cannot. */
    saveInto(which: string): boolean {
      if (!['1', '2', '3'].includes(which) || saves.stateOf(which) === 'newer') return false
      return write(which)
    },
    /** Empties a slot, and only it; true when it is gone. */
    remove(which: string): boolean {
      const gone = saves.remove(which).ok
      refreshSaves()
      return gone
    },
    /** True when the slot holds something, even a save this game cannot read. */
    holds: (which: string): boolean => saves.exportSlot(which) !== '',
    /** Loads a slot into the game (its world, episode and carry too), its episode's files read first; else the problem. */
    async load(which: string): Promise<Result<true>> {
      const about = saves.aboutOf(which)
      const files = await readOf(run ? (about.episode ?? firstEpisode) : undefined)
      if (!files.ok) return files
      const read = take(which) ? { ok: true as const, value: current } : provide(own, () => saves.read(which))
      if (!read.ok) return read
      retry.start(which)
      played = about.played ?? 0
      episode = run ? (about.episode ?? firstEpisode) : undefined
      carried = about.carried
      current = set(read.value as State<GameState>)
      rounds.begin()
      playSaved.set(true)
      options.loaded(current)
      return { ok: true, value: true }
    },
    /** Starts the loop: steps only while `playing()` says so; the screens above keep working when the game fails. */
    start(hooks: {
      playing(): boolean
      /** One tick of a replay, asked for each step of game time while the game itself does not play. */
      replay(): void
      /** How fast game time runs now (`speedOf`). */
      speed(): number
      ended(outcome: 'win' | 'lose'): void
      drawn(): void
      failed(error: unknown): void
    }) {
      return startLoop({
        speed: hooks.speed,
        step(): void {
          if (online?.play.state) {
            online.step(() => feed.next(real), !hooks.playing())
            if (online.play.state) current = set(online.play.state)
            return
          }
          if (online?.play.dialog || reading || !hooks.playing()) return hooks.replay()
          const begun = performance.now()
          advance()
          stage.timeUpdate(performance.now() - begun)
          if (current.outcome !== null) hooks.ended(current.outcome)
        },
        draw(): void {
          takeChanges()
          if (ready === undefined) stage.draw(game, current) // a ready pick is not shown until its press (9-p)
          pointer.show(hooks.playing)
          hooks.drawn()
        },
        onError: (error) => hooks.failed(error),
      })
    },
  }
}

export type Session = ReturnType<typeof createSession>
