import {
  type SimulationHost,
  type Inputs,
  type State,
  type createFeed,
  hashState,
  serialize,
  createStats,
  type Stage,
  type PipelineManifest,
} from '@automataframework/core'
import type { Events } from '../events/bus.ts'
import { contentPort } from '../live/live.ts'

/** One track playing (music or background sound): its id, and its own level from 0 to 1 (part way through a fade). */
type TrackNow = { id: string; level: number }
/** What the test API's `sound()` reads: the audio clock in seconds, the tracks by bus, the count of effects playing. */
export type SoundNow = { time: number; tracks: { music: TrackNow[]; background: TrackNow[] }; effects: number }

type Place = { left: number; top: number; width: number; height: number }
/** What the test API's `view()` reads: the scale, the canvas's box on the page, and the view in the game's pixels. */
export type ViewNow = {
  scale: number
  canvas: Place
  /** Number of rectangle searches since startup, so a test can spot work on unchanged frames. */
  searches: number
  /** The area the game can draw in, in whole game pixels. */
  uncovered: ViewNow['view']
  view: { left: number; top: number; right: number; bottom: number }
}
const none: Place = { left: 0, top: 0, width: 0, height: 0 }

/**
 * What the tools and the tests drive a game with: `window.__automata` (Facade over the game's context, feed and bus).
 * `setState` is the shell's own way in; the rest is the api.
 */
export function createApi<GameState>(own: SimulationHost, feed: ReturnType<typeof createFeed>, events: Events) {
  let state: State<GameState> | undefined
  type Diagnostics = Pick<Stage, 'stats' | 'rendererName' | 'pipelines'>
  let stage: Diagnostics | undefined
  const empty = createStats(() => 0).stats()
  let place = 'loading'
  events.on('screen', ({ name }) => (place = name))
  const api = {
    ready: false,
    /** True once the start-up questions (language, flashing lights) are answered and the first screen shows. */
    started: false,
    /** True while the game waits, dimmed, for "Click to try" (`pressToStart` in its page file). */
    waiting: false,
    device: () => ({ turn: false, gate: false, back: false }),
    state: () => (state ? serialize(state) : state) as State<GameState>,
    pipelines: (): PipelineManifest['entries'] | undefined => stage?.pipelines?.(),
    stats: () => ({
      ticks: state?.tick ?? 0,
      ...(stage?.stats() ?? empty),
      renderer: api.ready && stage ? stage.rendererName() : null,
    }),
    feed: (inputs: Inputs | null) => feed.hold(inputs),
    feedRuns: (runs: [number, Inputs][]) => feed.runs(runs),
    /** Does what a button does: `send('new-game')`. An event the screen does not handle changes nothing. */
    send: (event: string) => events.emit('send', event),
    /** Changes one of the game's content files: `ok` when it was taken, else its mistakes (step 9's live change). */
    changeContent: contentPort(own),
    /** The name of the flow state the player is in. */
    screen: () => place,
    /** The game's state as a hash: the same state always gives the same text. */
    hash: () => (state ? hashState(state as State<unknown>) : ''),
    /** The hash of the state when a save was last loaded, or null. */
    loaded: null as string | null,
    /** The volume a sound bus is set to, between 0 and 1 (the master reads 0 while muted). */
    gain: (_bus: string): number => 0,
    /** How many of the game's sounds have started playing. */
    played: (): number => 0,
    /** What plays now: the tracks on each bus, each with its own level, the effects playing, and the audio clock. */
    sound: (): SoundNow => ({ time: 0, tracks: { music: [], background: [] }, effects: 0 }),
    /** The graphics level drawn now (1 Low, 2 Medium, 3 High, 4 Ultra) and the canvas's pixels per game pixel. */
    graphics: (): { level: number; resolution: number } => ({ level: 0, resolution: 1 }),
    /** Step 10c: how the picture is shown: the scale, the canvas's box on the page, and the view in game pixels. */
    view: (): ViewNow => ({
      scale: 0,
      canvas: none,
      searches: 0,
      uncovered: { left: 0, top: 0, right: 0, bottom: 0 },
      view: { left: 0, top: 0, right: 0, bottom: 0 },
    }),
    /** What the HUD shows now, and how many times its values were set (only when one changed). */
    hud: (): { values: string[]; sets: number } => ({ values: [], sets: 0 }),
    /** The language files fetched so far (packs and fonts, each by its file name, once), and the "Keep it?" count. */
    languages: (): { fetched: string[]; count: number | null } => ({ fetched: [], count: null }),
    /**
     * While a replay shows: the tick shown, the round's first and last, the speed picked, and `same` once it has ended
     * on the round's own hash (false when it did not; null before its end). Null with no replay showing.
     */
    replay: (): null | {
      tick: number
      first: number
      last: number
      speed: 'slow' | 'normal' | 'fast'
      same: boolean | null
    } => null,
    /** The speed the game runs at now, as a share of Normal (1): Game speed, a slow moment and the debug window's. */
    speed: (): number => 1,
    /** With `?debug`: the lines the debug window shows, and where each of its buttons is on the page. */
    debug: null as null | {
      lines(): string[]
      at(label: string): { x: number; y: number } | undefined
      rules(): string[]
      changes(): { rows: string[]; picked: string[] }
    },
  }
  return {
    api,
    setStage: (next: Diagnostics) => void (stage = next),
    setState: (next: State<GameState>) => void (state = next),
  }
}

export type Api = ReturnType<typeof createApi>['api']
