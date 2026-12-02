import {
  type Context,
  type Inputs,
  type Stage,
  type State,
  type createFeed,
  hashState,
  provide,
  serialize,
} from '@automataframework/core'
import type { Events } from '../bus/bus.ts'

/**
 * What the tools and the tests drive a game with: `window.__automata` (Facade over the game's context, feed and bus).
 * `setState` is the shell's own way in; the rest is the api. The state and its hash are read in the game's own
 * context, so its parts (a physics world) are in them.
 */
export function createApi<G>(feed: ReturnType<typeof createFeed>, events: Events, own: Context) {
  let state: State<G> | undefined
  let stage: Stage | undefined
  let place = 'loading'
  events.on('screen', ({ name }) => (place = name))
  const api = {
    ready: false,
    state: () => (state ? provide(own, () => serialize(state as State<G>)) : state) as State<G>,
    // What the stage reports (the frame rate, the renderer, a 3D camera's mode), whichever stage it is.
    stats: () => {
      const shown = stage?.stats() ?? {}
      return { ticks: state?.tick ?? 0, ...shown, renderer: api.ready ? (shown['renderer'] ?? null) : null }
    },
    feed: (inputs: Inputs | null) => feed.hold(inputs),
    feedRuns: (runs: [number, Inputs][]) => feed.runs(runs),
    /** Does what a button does: `send('new-game')`. An event the screen does not handle changes nothing. */
    send: (event: string) => events.emit('send', event),
    /** The name of the flow state the player is in. */
    screen: () => place,
    /** The game's state as a hash: the same state always gives the same text. */
    hash: () => (state ? provide(own, () => hashState(state as State<unknown>)) : ''),
    /** The hash of the state when a save was last loaded, or null. */
    loaded: null as string | null,
    /** The volume a sound bus is set to, between 0 and 1 (the master reads 0 while muted). */
    gain: (_bus: string): number => 0,
  }
  return { api, setState: (next: State<G>) => void (state = next), setStage: (next: Stage) => void (stage = next) }
}

export type Api = ReturnType<typeof createApi>['api']
