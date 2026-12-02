import {
  type Controls,
  type Game,
  type Inputs,
  type OpenStage,
  type Stage,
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
import { openStage } from '../stage/stage.ts'
import { readControls } from './controls.ts'

const readText = (path: string): Promise<string> =>
  fetch(path).then((r) => (r.ok ? r.text() : Promise.reject(new Error(path))))

type Touch = (action: string, value: boolean | [number, number], player?: number) => void
// Until the game has started there is nothing to touch.
const noTouch: Touch = () => {}

type RunOptions = {
  canvas?: HTMLCanvasElement
  /** Where the game is drawn: the 2D stage unless another is given (Strategy), such as the 3D package's. */
  stage?: OpenStage
  /** The controls a game with no controls file gets. */
  controls?: Controls
}

const say = (words: string): void => {
  document.body.textContent = words
}

/**
 * Loads the game's files, then plays it: 60 updates a second and a draw each frame, on a canvas the size `automata.json`
 * says, shown as big as the window lets it be. A game with no shell. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Each call is its own game, with its own context, so two
 * games can share a page; the last one started is `window.__automata`, and each call returns its own.
 */
export function run<G>(game: Game<G>, options: RunOptions = {}) {
  const own = createContext()
  let state: State<G> | undefined
  let stage: Stage | undefined
  let touch: Touch = noTouch
  const feed = createFeed()
  const api = {
    ready: false,
    /** The state as the tools and a save see it (`serialize`), not the live one. */
    state: () => (state === undefined ? undefined : provide(own, () => serialize(state as State<G>))),
    stats: () => {
      const shown = stage?.stats() ?? {}
      return { ticks: state?.tick ?? 0, ...shown, renderer: api.ready ? (shown['renderer'] ?? null) : null }
    },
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
      setStage: (next) => (stage = next),
      api,
      feed,
      own,
    }),
  ).catch((error: unknown) =>
    say(`This game cannot start here. ${error instanceof Error ? error.message : String(error)}`),
  )
  return api
}

async function start<G>(
  game: Game<G>,
  options: RunOptions,
  hooks: {
    setState: (state: State<G>) => State<G>
    setTouch: (touch: Touch) => void
    setStage: (stage: Stage) => void
    api: { ready: boolean }
    feed: ReturnType<typeof createFeed>
    own: ReturnType<typeof createContext>
  },
): Promise<void> {
  const { own, feed, api, setState } = hooks
  const loaded = await loadGame(readText)
  if (!loaded.ok) {
    say(loaded.problems.map((p) => `${p.file}, line ${p.line}: ${p.message} ${p.fix}`).join('\n'))
    return
  }
  const { manifest, files } = loaded.value
  if (!options.canvas) {
    document.body.style.cssText =
      'margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh'
  }
  // A theme file may ask for pixel art: then the canvas grows by whole numbers and stays sharp.
  const pixelArt = (files['theme'] as { pixelArt?: boolean } | undefined)?.pixelArt === true
  const open = options.stage ?? openStage
  const stage = await provide(own, () =>
    open({
      manifest,
      pixelArt,
      parent: document.body,
      ...(options.canvas ? { canvas: options.canvas } : {}),
      read: (path) => fetch(path).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${path} is not there.`)))),
      files,
    }),
  )
  hooks.setStage(stage)
  const fit = (): void => stage.fit(window.innerWidth, window.innerHeight)
  fit()
  window.addEventListener('resize', fit)

  const reader = readControls(stage, (files['controls'] as Controls | undefined) ?? options.controls, defaultBindings)
  hooks.setTouch(reader.touch)
  stage.connect(reader.touch)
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
