import {
  simulationOf,
  createLoadBoundary,
  type PrepareLoad,
  type Bindings,
  type Controls,
  type Result,
  type Game,
  type SimulationHost,
  type OpenStage,
  type State,
  type Seat,
  createFeed,
  createSaves,
  newState,
  runReload,
  step,
  takeCheckpoint,
  takeReloaded,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { atom } from 'nanostores'
import type { Events } from '../events/bus.ts'
import { savedSeats } from '../round/saved-seats.ts'
import { takePicture } from '../saves/picture.ts'
import { keepRounds } from '../round/round.ts'
import { playInput } from '../play-input/input.ts'
import { retryPoint } from './retry.ts'
import { createEpisodeRun, type EpisodeOptions } from './run.ts'

export { debugShowing } from '../play-input/pointer.ts'

const seedMask = 0x7fffffff

/** A seed for a new game: different each time, never 0. */
const newSeed = (): number => Date.now() & seedMask || 1

/** The screens decide when to play. The session owns the game state, inputs, saves and loop. */
export function createSession<GameState>(
  options: EpisodeOptions & {
    prepareLoad?: PrepareLoad | undefined
    online?: import('../room/session.ts').RoomSession<GameState> | undefined
    playing?(): boolean
    owned?(): readonly string[] | undefined
    flush?(): Promise<void>
    saved?(ok: boolean): void
    game: Game<GameState>
    /** Told when one run ends and another takes the screen: the renderer then drops what it kept of the old one. */
    runEnded?(): void
    /** The game's own context: its inputs, its world and its renderer. */
    own: SimulationHost
    stage: Pick<
      Awaited<ReturnType<OpenStage>>,
      'canvas' | 'hudValues' | 'pointAt' | 'timeUpdate' | 'draw' | 'visibleArea' | 'rendererName'
    >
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
    /** Draws the frame with `draw` and gives back its picture for a save; the stage's own canvas, read at once, by default. */
    picture?(draw: () => void): string | undefined
    /** One of the game's screens has a `watch-replay` button: only then is each round kept. */
    keepsRounds?: boolean
  },
) {
  const { game, own, stage, bindings, saves, feed, events, online } = options
  const loads = createLoadBoundary(options.prepareLoad)
  const retry = retryPoint(game, own, saves)
  const seats = options.seats?.()
  const pause = { playing: () => options.playing?.() ?? false, send: () => events.emit('send', 'pause') }
  const listen = () => playInput(stage, options.controls, bindings, seats, pause)
  let input = listen()
  const players = (): number => seats?.length ?? Math.max(1, bindings.length)
  const set = (next: State<GameState>): State<GameState> => {
    options.setState(next)
    return next
  }
  const run = createEpisodeRun(options)
  // The ids of files changed live wait here for the next step of play. A new state, read from the new files, needs none.
  const reloadDue = new Set<string>()
  const begin = (seed: number): State<GameState> => {
    loads.reset()
    reloadDue.clear()
    const start = run.start(players(), seed, seats)
    const owned = options.owned?.()
    if (owned) start.owned = owned
    options.runEnded?.()
    return set(newState(game, start, own))
  }
  // The menu's likely pick made ready before its press (9-p b), only before any play: its state is `current` already.
  // `slot` is the save it was read from. Play takes it away; dropped, the menu's own game comes back (critic B, R1).
  let ready: { slot?: string | undefined } | undefined
  let started = false
  const take = (slot?: string): boolean => {
    takeChanges()
    const kept = ready !== undefined && ready.slot === slot
    ;[ready, started] = [undefined, true]
    reloadDue.clear()
    return kept
  }
  const unready = (): void => void (ready && ([ready, current] = [undefined, begin(1)]))
  // A damaged save with an earlier one counts, by that save's time: Continue then offers it (step 10).
  const newest = (): string | undefined => saves.playable().toSorted((a, b) => b.savedAt - a.savedAt)[0]?.slot

  let current = begin(1)
  const drawGame = (progress = 1) => stage.draw(game, current, progress)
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
      const taken = takePicture(stage.canvas, draw, undefined, stage.visibleArea())
      if (taken === undefined && !warned) {
        warned = true
        const renderer = (() => {
          try {
            return stage.rendererName()
          } catch {
            return 'none'
          }
        })()
        console.warn(`The game's picture could not be read for a save (renderer: ${renderer}); it is kept without one.`)
      }
      return taken
    })

  let latestWrite = 0
  const latestBySlot = new Map<string, number>()
  function write(slot: string, finished?: true): boolean {
    const shot = picture(drawGame)
    const about = {
      ...run.about(),
      ...(finished && { finished }),
      played,
      ...(options.seats ? { seats: savedSeats(current, options.seats()) } : {}),
      ...(shot === undefined ? {} : { picture: shot }),
    }
    const kept = saves.write(slot, current as State<unknown>, about).ok
    const writeNumber = ++latestWrite
    latestBySlot.set(slot, writeNumber)
    function complete(ok: boolean) {
      if (writeNumber !== latestBySlot.get(slot)) return
      if (writeNumber === latestWrite) {
        cannotKeep.set(!ok)
        if (current === written && current.tick === tick) playSaved.set(ok)
      }
      if (ok) events.emit('saved', { slot })
      if (slot !== 'auto') options.saved?.(ok)
    }
    const written = current
    const tick = current.tick
    if (kept && options.flush)
      void options.flush().then(
        () => complete(true),
        () => complete(false),
      )
    else complete(kept)
    refreshSaves()
    return kept
  }

  const save = (): boolean => retry.save(current, write)

  /** One step of the game, the play time with it, and the Autosave when the step called `checkpoint()`. */
  function advance(): void {
    if (loads.waiting()) return
    if (reloadDue.size) {
      const ids = [...reloadDue]
      reloadDue.clear()
      runReload(game, current, ids)
      takeCheckpoint(simulationOf(own))
      rounds.begin()
    }
    const playing = current.outcome === null
    const inputs = feed.next(input.real)
    rounds.note(inputs)
    current = set(step(game, current, inputs))
    loads.predict(simulationOf(own), current.tick)
    loads.confirm(current.tick)
    played += 1
    playSaved.set(false)
    const marked = takeCheckpoint(simulationOf(own))
    rounds.stepped(marked)
    if (playing && game.plus && current.outcome === 'win' && run.last()) write('auto', true)
    else if (marked) save()
  }

  /** Each drawn frame: a file changed live drops the kept round, and the next step of play runs `reload` first. */
  function takeChanges(): void {
    const ids = takeReloaded(own)
    if (ids.length === 0) return
    if (ready) unready()
    // Before the first tick there is nothing to keep, so the same run begins again from the new files.
    else if (current.tick === 0 && !online?.play.state) current = begin(current.seed)
    else for (const id of ids) reloadDue.add(id)
    rounds.begin()
  }

  /** Loads a slot into the game (its world, episode and carry too), its episode's files read first; else the problem. */
  async function load(which: string): Promise<Result<true>> {
    const about = saves.aboutOf(which)
    const files = await run.readOf(run.episodeOf(about), false, () => saves.exportSlot(which))
    if (!files.ok) return files
    const read = take(which) ? { ok: true as const, value: current } : saves.read(which, own)
    if (!read.ok) return read
    options.runEnded?.()
    loads.reset()
    retry.start(which)
    played = about.played ?? 0
    if (!game.plus) delete about.plus
    run.load(about)
    current = set(read.value as State<GameState>)
    rounds.begin()
    playSaved.set(true)
    options.loaded(current)
    return { ok: true, value: true }
  }
  const finishedSlot = () => {
    const row = saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]
    return row?.finished ? row.slot : undefined
  }
  const canPlus = () => !!game.plus && finishedSlot() !== undefined
  const episodes = run.controls(
    () => (game.carry ? structuredClone(game.carry(current)) : undefined),
    retry.start,
    () => {
      current = begin(newSeed())
      rounds.begin()
      save()
    },
  )
  return {
    get reader() {
      return input.reader
    },
    reconnect() {
      input.reader?.stop()
      input.pointer.stop()
      input = listen()
      input.reader?.inPlay(pause.playing())
    },
    online,
    /** The debug window's speed, 1 until it sets another: one factor of the speed the game runs at. */
    debugSpeed: atom(1),
    hasSave,
    round: rounds.generation,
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
    simulation: () => simulationOf(own),
    hudState: () => (stage.hudValues ? { ...current, stage: stage.hudValues() } : current),
    players,
    /** Ticks played in this playthrough. */
    played: (): number => played,
    advance,
    takeChanges,
    newGame(): void {
      retry.start()
      run.restart()
      played = 0
      current = take() && !seats ? current : begin(newSeed())
      rounds.begin()
      playSaved.set(true)
    },
    /** Play that was left on purpose (Main menu): nothing is lost any more by loading another save. */
    forget(): void {
      loads.reset()
      rounds.invalidate()
      playSaved.set(true)
    },
    retry(): void {
      loads.reset()
      const restored = online?.play.state ? undefined : retry.read(current)
      if (restored) options.runEnded?.()
      current = restored ? set(restored) : begin(newSeed())
      rounds.begin()
      if (restored) save()
    },
    ...episodes,
    canPlus,
    canStart(event: string, screen?: string): boolean {
      if (event === 'new-game-plus') return canPlus()
      return event !== 'next-episode' || screen !== 'next-episode' || episodes.canPlayNext()
    },
    async startNext(event: string): Promise<boolean> {
      if (event === 'next-episode') return episodes.nextEpisode()
      const slot = finishedSlot()
      if (event !== 'new-game-plus' || !game.plus || !slot) return false
      if (ready || current.outcome !== 'win' || !run.last()) {
        if (!(await load(slot)).ok) return false
      }
      if (!(await run.readOf(run.episodeOf())).ok) return false
      take()
      run.plus(game.plus(current))
      retry.start()
      played = 0
      current = begin(newSeed())
      rounds.begin()
      write('auto')
      return true
    },
    /** The slot of the newest save, if there is one. */
    newestSave: newest,
    /** The menu's likely pick made ready, its files read quietly first; only before any play (9-p b, `ready`). */
    async prepare(pick: 'continue' | 'new-game'): Promise<void> {
      const slot = pick === 'continue' ? newest() : undefined
      if (started || (pick === 'continue' && slot === undefined)) return
      unready()
      const its = run.episodeOf(slot === undefined || !options.episodes ? undefined : saves.aboutOf(slot))
      if (!(await run.readOf(its, true)).ok || started) return
      const made = slot === undefined ? { ok: true, value: begin(newSeed()) } : saves.read(slot, own)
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
    load,
    /** Starts the loop: steps only while `playing()` says so; the screens above keep working when the game fails. */
    start(hooks: {
      playing(consume?: boolean): boolean
      replaying?(): boolean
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
        mode() {
          if (run.reading() || loads.waiting()) return 'waiting'
          if (online?.play.state) return 'playing'
          if (current.outcome) return 'ended'
          return !online?.play.dialog && (hooks.playing(false) || hooks.replaying?.()) ? 'playing' : 'paused'
        },
        step() {
          const state = online?.play.state ?? current
          const frozen = state.tick < (state.pace?.frozenUntil ?? 0)
          if (online?.play.state) {
            const advanced = online.step(() => feed.next(input.real), !hooks.playing())
            if (online.play.state) {
              current = set(online.play.state)
              // A predicted ending can still be undone by a late input.
              if (current.outcome && online.play.confirmed === current.tick) {
                online.play.leave()
                hooks.ended(current.outcome)
              }
            }
            if (!advanced) return 'waiting'
          } else if (hooks.replaying?.()) hooks.replay()
          else if (hooks.playing()) {
            const begun = performance.now()
            advance()
            stage.timeUpdate(performance.now() - begun)
            if (current.outcome !== null) hooks.ended(current.outcome)
          }
          if (frozen) return 'frozen'
        },
        draw(progress): void {
          if (online?.play.state) current = set(online.play.state)
          takeChanges()
          if (ready === undefined) drawGame(reloadDue.size ? 1 : progress) // a ready pick is not shown until its press (9-p)
          input.pointer.show(hooks.playing)
          online?.present()
          hooks.drawn()
        },
        onError: (error) => hooks.failed(error),
      })
    },
  }
}

export type Session = ReturnType<typeof createSession>
