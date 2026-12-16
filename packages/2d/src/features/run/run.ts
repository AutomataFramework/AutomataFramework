import {
  type Controls,
  type Game,
  type Inputs,
  type State,
  createContext,
  createFeed,
  defaultBindings,
  loadGame,
  newState,
  provide,
  serialize,
  step,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { frameStats } from '../frame-count/frame-count.ts'
import { rendererName2D } from '../renderer/renderer.ts'
import { openStage2D } from '../stage/stage.ts'
import { readControls } from './controls.ts'

const readText = (path: string): Promise<string> =>
  fetch(path).then((r) => (r.ok ? r.text() : Promise.reject(new Error(path))))

type Touch = (action: string, value: boolean | [number, number], player?: number) => void
// Until the game has started there is nothing to touch.
const noTouch: Touch = () => {}

const say = (words: string): void => {
  document.body.textContent = words
}

/**
 * Loads the game's files, then plays it: 60 updates a second and a draw each frame, filling the window as the
 * shell fills its box (`openStage2D`'s `fit`): the part `automata.json`'s `size` names whole and as big as it can be. A game with no shell. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Each call is its own game, with its own context, so two
 * games can share a page; the last one started is `window.__automata`, and each call returns its own.
 */
export function run<GameState>(game: Game<GameState>, options: { canvas?: HTMLCanvasElement } = {}) {
  const own = createContext()
  let state: State<GameState> | undefined
  let touch: Touch = noTouch
  const feed = createFeed()
  const api = {
    ready: false,
    /** The state as the tools and a save see it (`serialize`), not the live one. */
    state: () => (state === undefined ? undefined : serialize(state)),
    stats: () =>
      provide(own, () => ({ ticks: state?.tick ?? 0, ...frameStats(), renderer: api.ready ? rendererName2D() : null })),
    /** Holds these inputs for every tick, so the tools can drive the game. `null` lets go. */
    feed: (inputs: Inputs | null) => feed.hold(inputs),
    /** Plays a recording's runs, one tick each. */
    feedRuns: (runs: [number, Inputs][]) => feed.runs(runs),
    /** What on-screen controls call: holds an action (`true`), lets it go (`false`), or pushes a stick. */
    touch: (action: string, value: boolean | [number, number], player = 0) => touch(action, value, player),
  }
  Object.assign(window, { __automata: api })
  provide(own, () =>
    start(game, options, {
      setState: (next) => (state = next),
      setTouch: (next) => (touch = next),
      api,
      feed,
      own,
    }),
  ).catch((error: unknown) =>
    say(`This game cannot start here. ${error instanceof Error ? error.message : String(error)}`),
  )
  return api
}

async function start<GameState>(
  game: Game<GameState>,
  options: { canvas?: HTMLCanvasElement },
  hooks: {
    setState: (state: State<GameState>) => State<GameState>
    setTouch: (touch: Touch) => void
    api: { ready: boolean }
    feed: ReturnType<typeof createFeed>
    own: ReturnType<typeof createContext>
  },
): Promise<void> {
  const { own, feed, api, setState } = hooks
  const loaded = await loadGame(readText, own)
  if (!loaded.ok) {
    say(loaded.problems.map((p) => `${p.file}, line ${p.line}: ${p.message} ${p.fix}`).join('\n'))
    return
  }
  const { manifest, files } = loaded.value
  // The window is the game's box: the canvas is placed in it and anything past it is clipped.
  if (!options.canvas)
    document.body.style.cssText = 'margin:0;background:#000;height:100vh;overflow:clip;position:relative'
  // A theme file may ask for pixel art: then the canvas grows by whole numbers and stays sharp.
  const pixelArt = (files['theme'] as { pixelArt?: boolean } | undefined)?.pixelArt === true
  const stage = await provide(own, () =>
    openStage2D({
      manifest,
      pixelArt,
      parent: document.body,
      ...(options.canvas ? { canvas: options.canvas } : {}),
      read: (path) => fetch(path).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${path} is not there.`)))),
    }),
  )
  // The whole window is the part kept clear (a game with no shell has no bars), as the shell's safe box is in a shell.
  // A canvas the page placed itself keeps the size the page gave it.
  const given = options.canvas?.getBoundingClientRect()
  const fit = (): void => stage.fit(given?.width ?? window.innerWidth, given?.height ?? window.innerHeight)
  fit()
  if (!given) window.addEventListener('resize', fit)

  const reader = readControls(stage, files['controls'] as Controls | undefined, defaultBindings)
  hooks.setTouch(reader.touch)
  let state = setState(provide(own, () => newState(game, { players: 1, seed: 1 })))
  let updateMs = 0
  startLoop({
    step() {
      const begun = performance.now()
      state = setState(provide(own, () => step(game, state, feed.next(reader.read))))
      updateMs += performance.now() - begun
    },
    draw() {
      stage.timeUpdate(updateMs)
      updateMs = 0
      stage.draw(game, state)
      api.ready = true
    },
    // The game's own code failed: the loop stops, and the browser reports it as it would any error on the page.
    onError: (error) => globalThis.reportError(error),
  })
}
