import {
  type Bindings,
  type Context,
  type Controls,
  type Game,
  type OpenStage,
  type State,
  createContext,
  createFeed,
  createSaves,
  defaultBindings,
  editionOf,
  hashState,
  provide,
} from '@automataframework/core'
import { browserStore } from '@automataframework/core/browser'
import { openStage } from '@automataframework/2d'
import { mount } from 'svelte'
import { atom } from 'nanostores'
import * as shellMessages from '../../../compiled/messages.js'
import { type Events, createEvents } from '../bus/bus.ts'
import { questionScreen } from '../error/error.ts'
import { createAccess } from '../access/access.ts'
import type { Credits, Theme } from '../formats/formats.ts'
import { createFlow } from '../flow/flow.ts'
import { createNavigator } from '../navigate/navigate.ts'
import { nextEpisodeName } from '../flow/flow.ts'
import { nextEpisodeScreen } from '../next-episode/next-episode.ts'
import { createSession } from '../play/session.ts'
import { createCapture } from '../remap/capture.ts'
import { createPadReader } from '../remap/pad.ts'
import { createSaveFiles } from '../saves-screen/files.ts'
import { addLook } from '../screens/look.ts'
import Shell from '../screens/Shell.svelte'
import { browserAsks, createSettings } from '../settings/settings.ts'
import { connectSound } from '../sound/sound.ts'
import { registerFonts } from '../theme/css.ts'
import { lookOf } from '../theme/default.ts'
import { createTouchState } from '../touch-controls/state.ts'
import { createScene } from '../cutscene/cutscene.ts'
import { type Messages, createWords } from '../words/words.ts'
import { type Api, createApi } from './api.ts'
import { makeHost } from './host.ts'
import { type Files, loadFiles, openBox, readBlob, say } from './page.ts'

export type StartOptions = {
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  /** The game's own words, compiled by Paraglide: `import * as messages from './paraglide/messages.js'`. */
  messages?: Messages
  /** Where the game is drawn: the 2D stage unless another is given (Strategy), such as the 3D package's `openStage3d`. */
  stage?: OpenStage
  /** Which edition this build is, by its id in the episodes file (the first edition when not given). */
  edition?: string
}

/**
 * The whole of a game's main file: loads the game's files, draws its screens from them over the canvas, and plays it.
 * A mistake in a file is written on the page and no game starts. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Gives back the game's own events (`events` has them too).
 */
export function startGame<G>(game: Game<G>, options: StartOptions = {}): { events: Events } {
  const root = options.root ?? document.body
  const feed = createFeed()
  const events = createEvents()
  // This game's own context: its inputs, its world and its renderer.
  const own = createContext()
  const { api, setState, setStage } = createApi<G>(feed, events, own)
  Object.assign(window, { __automata: api })
  const setup = { own, feed, events, api, setState, setStage }
  begin(game, root, options, setup).catch((error: unknown) =>
    say(root, [
      {
        file: 'the game',
        line: 1,
        message: `It cannot start here. ${error instanceof Error ? error.message : String(error)}`,
        fix: 'Check the files and reload.',
      },
    ]),
  )
  return { events }
}

async function begin<G>(
  game: Game<G>,
  root: HTMLElement,
  options: StartOptions,
  setup: {
    own: Context
    feed: ReturnType<typeof createFeed>
    events: Events
    api: Pick<Api, 'ready' | 'loaded' | 'gain'>
    setState(state: State<G>): void
    setStage: ReturnType<typeof createApi<G>>['setStage']
  },
): Promise<void> {
  const loaded = await loadFiles()
  if (!loaded.ok) return say(root, loaded.problems)
  const { manifest, ofKind, flow: flowFile, screens, huds, episodes: episodesFile }: Files = loaded.value
  const version = game.version ?? 1
  if (!Number.isInteger(version) || version < 1) {
    const fix = 'Give the game a version that is a whole number, 1 or more, such as version: 2.'
    return say(root, [{ file: 'the game', line: 1, message: `The game's version is ${version}.`, fix }])
  }
  if (!episodesFile && options.edition !== undefined) {
    const fix = 'List an episodes file in automata.json, or start the game with no edition.'
    return say(root, [
      {
        file: 'automata.json',
        line: 1,
        message: `There is no episodes file, so no edition "${options.edition}".`,
        fix,
      },
    ])
  }
  const edition = episodesFile ? editionOf(episodesFile, options.edition) : undefined
  if (edition && !edition.ok) return say(root, edition.problems)
  const episodes = episodesFile && edition?.ok ? { file: episodesFile, edition: edition.value } : undefined
  const look = lookOf(ofKind<Theme>('theme')[0])
  const store = browserStore()
  const saves = createSaves(store, manifest.id, () => Date.now(), version)
  const controls = ofKind<Controls>('controls')[0]
  const actions = controls?.actions ?? []
  const settings = createSettings(
    store,
    manifest.id,
    manifest.languages,
    browserAsks(),
    controls ? defaultBindings(controls) : [],
  )
  const words = createWords({ game: options.messages, shell: shellMessages, plain: { gameName: manifest.name } }, () =>
    settings.get('language'),
  )
  await registerFonts(manifest.assets, document.fonts)

  const box = openBox(root)
  const open = options.stage ?? openStage
  const stage = await provide(setup.own, () =>
    open({ manifest, pixelArt: look.pixelArt, parent: box, read: readBlob, files: loaded.value.files }),
  )
  setup.setStage(stage)
  const fit = (): void => stage.fit(box.clientWidth, box.clientHeight)
  new ResizeObserver(fit).observe(box)
  fit()

  const bindings: Bindings[] = structuredClone(settings.get('bindings'))
  const players = atom(Math.max(1, bindings.length))
  const session = createSession({
    game,
    own: setup.own,
    stage,
    controls,
    bindings,
    saves,
    feed: setup.feed,
    events: setup.events,
    setState: setup.setState,
    loaded: (now) => void (setup.api.loaded = provide(setup.own, () => hashState(now as State<unknown>))),
    episodes,
  })
  stage.connect((action, value) => session.reader?.touch(action, value))
  setup.api.gain = connectSound(settings) ?? setup.api.gain
  settings.subscribe((all) => {
    bindings.splice(0, bindings.length, ...structuredClone(all.bindings))
    document.documentElement.lang = all.language
  })

  const capture = createCapture(settings)
  const scene = createScene()
  const touch = createTouchState(actions, settings)
  const flow = createFlow(flowFile, { startPlaying: manifest.start === 'play' })
  const files = createSaveFiles({
    box,
    gameId: manifest.id,
    saves,
    rows: () => host.saves([]),
    changed: () => session.refreshSaves(),
    notice: (word) => navigator.notice.set(words.word(word)),
  })
  const navigator = createNavigator({
    flow,
    screens,
    madeScreen: (name) =>
      name === nextEpisodeName && episodes
        ? nextEpisodeScreen(episodes.file, episodes.edition, session.episode())
        : undefined,
    huds,
    session,
    events: setup.events,
    root,
    files,
    capture,
    pads: createPadReader(() => Array.from(globalThis.navigator.getGamepads?.() ?? [])),
    touch,
    padGone: (player) => words.word('padGone', { player: words.word('player', { number: player + 1 }) }),
    setPlace: () => {},
    drawn: () => {
      setup.api.ready = true
      provide(setup.own, () => scene.read(session.state() as State<unknown>))
    },
  })
  const access = createAccess({
    settings,
    actions,
    places: () => touch.controls.get().map((control) => control.place),
    root: box,
    events: setup.events,
    notice: navigator.notice,
    word: (name) => words.word(name),
  })
  const host = makeHost({
    settings,
    words,
    events: setup.events,
    look,
    languages: manifest.languages,
    actions,
    saves,
    session,
    navigator,
    capture,
    touch,
    touchInput: (action, value) => session.reader?.touch(action, value),
    skipScene: () => session.skipScene(),
    credits: () => ofKind<Credits>('credits')[0],
    access,
    assetUrl: (id) => manifest.assets.find((asset) => asset.id === id)?.path,
  })
  addLook()
  const shell = mount(Shell, {
    target: box,
    props: {
      host,
      view: navigator.view,
      get hud() {
        return navigator.hud()
      },
      hudValues: navigator.hudValues,
      asking: (word: string) => questionScreen(word, words.has),
      players,
      touchShown: touch.shown,
      stats: () => stage.stats() as { fps: number; lowest: number },
      scene: scene.scene,
    },
  })
  navigator.setPadPress((command) => shell.padPress(command))
  navigator.run()
  document.addEventListener('visibilitychange', () => navigator.hidden(document.hidden))
  if (manifest.start === 'play') session.newGame()
  navigator.show()
}
