import {
  type Bindings,
  type Context,
  type Controls,
  type Game,
  type State,
  createContext,
  createFeed,
  createSaves,
  defaultBindings,
  editionOf,
  entityCounts,
  hashState,
  provide,
  recordChanges,
  timeSystems,
} from '@automataframework/core'
import { browserStore } from '@automataframework/core/browser'
import { frameStats, openStage2D } from '@automataframework/2d'
import { mount, unmount } from 'svelte'
import { atom } from 'nanostores'
import * as shellMessages from '../../../compiled/messages.js'
import { type Events, createEvents } from '../bus/bus.ts'
import { openDebug, wantsDebug } from '../debug/debug.ts'
import { questionScreen } from '../error/error.ts'
import { createAccess } from '../access/access.ts'
import { type Credits, type PageFile, type Theme, pauseWhenAway } from '../formats/formats.ts'
import { createFlow } from '../flow/flow.ts'
import { createGraphics, levelsDiffer, pixelRatioCap } from '../graphics/graphics.ts'
import { createLoading } from '../loading/loading.ts'
import Loading from '../loading/Loading.svelte'
import { quietBrowser } from '../page/gestures.ts'
import { createFullscreen } from '../page/fullscreen.ts'
import { deviceCanBuzz } from '../page/buzz.ts'
import { rendererName, softwareDrawing } from '../page/gpu.ts'
import { guardPage } from '../page/guard.ts'
import { waitForPress } from '../press-to-start/press-to-start.ts'
import { openTopBar } from '../top-bar/top-bar.ts'
import { watchSideways } from '../page/sideways.ts'
import { watchVersion } from '../page/version.ts'
import { createParts } from '../parts/parts.ts'
import { askFlashing, askLanguage, runSteps, waitSideways } from '../startup/startup.ts'
import { createNavigator } from '../navigate/navigate.ts'
import { nextEpisodeName } from '../flow/flow.ts'
import { nextEpisodeScreen } from '../next-episode/next-episode.ts'
import { createSession } from '../play/session.ts'
import { createCapture } from '../controls-screen/capture.ts'
import { followBack } from '../page/back.ts'
import { layoutsBindings } from '../controls-screen/layouts.ts'
import { watchDevice } from '../device/device.ts'
import { bannerHolder, openControlsBanner } from '../controls-banner/controls-banner.ts'
import { createPadReader } from '../remap/pad.ts'
import { createSaveFiles } from '../saves-screen/files.ts'
import { createSavingSign } from '../saves-screen/sign.ts'
import { addLook } from '../screens/look.ts'
import Shell from '../screens/Shell.svelte'
import { browserAsks, createSettings } from '../settings/settings.ts'
import { connectSound } from '../sound/sound.ts'
import { cssVars, hasFontFace, registerFonts } from '../theme/css.ts'
import { lookOf, softLook } from '../theme/default.ts'
import { openLanguages } from '../languages/languages.ts'
import { createTouchState } from '../touch-controls/state.ts'
import { type Messages, createWords, pageWords } from '../words/words.ts'
import { type Api, createApi } from './api.ts'
import { makeHost } from '../make-host/make-host.ts'
import { type Files, loadFiles, openBox, readBlob, readText, say } from './page.ts'

const pads = (): (Gamepad | null)[] => Array.from(globalThis.navigator.getGamepads?.() ?? [])

export type StartOptions = {
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  /**
   * The game's own words, compiled by Paraglide. Not needed with the framework's Vite plugin (`automata()` from
   * `@automataframework/shell/vite`), which brings a game's `messages/` in by itself.
   */
  messages?: Messages
  /** Which edition this build is, by its id in the episodes file (the first edition when not given). */
  edition?: string
}

/**
 * The whole of a game's main file: loads the game's files, draws its screens from them over the canvas, and plays it.
 * A mistake in a file is written on the page and no game starts. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Gives back the game's own events (`events` has them too).
 */
export function startGame<GameState>(game: Game<GameState>, options: StartOptions = {}): { events: Events } {
  const root = options.root ?? document.body
  const feed = createFeed()
  const events = createEvents()
  // This game's own context: its inputs, its world and its renderer.
  const own = createContext()
  const { api, setState } = createApi<GameState>(own, feed, events)
  Object.assign(window, { __automata: api })
  const setup = { own, feed, events, api, setState }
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

async function begin<GameState>(
  game: Game<GameState>,
  root: HTMLElement,
  options: StartOptions,
  setup: {
    own: Context
    feed: ReturnType<typeof createFeed>
    events: Events
    api: Pick<
      Api,
      'ready' | 'started' | 'waiting' | 'loaded' | 'gain' | 'played' | 'sound' | 'graphics' | 'debug' | 'screen' | 'hud'
    >
    setState(state: State<GameState>): void
  },
): Promise<void> {
  // The loading screen comes first, in the shell's own look, in the device's language until the game's is known.
  addLook()
  const loading = createLoading()
  const holder = document.createElement('div')
  holder.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none'
  root.append(holder)
  const device = globalThis.navigator?.language?.toLowerCase().startsWith('es') ? 'es' : 'en'
  const loadingScreen = mount(Loading, {
    target: holder,
    props: {
      progress: loading.progress,
      word: shellMessages.loading({}, { locale: device }),
      vars: Object.entries(cssVars(softLook))
        .map(([name, value]) => `${name}:${value}`)
        .join(';'),
    },
  })
  let firstList = ''
  const read = loading.track((path: string) =>
    readText(path).then((text) => (path === 'automata.json' ? (firstList = text) : text)),
  )
  const loaded = await loadFiles(read, setup.own)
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
  const theme = ofKind<Theme>('theme')[0]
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
    (layout) => layoutsBindings(controls, layout),
  )
  const languages = openLanguages(settings, setup.api)
  const look = languages.look(lookOf(theme))
  const words = createWords(
    { game: options.messages ?? pageWords(), shell: shellMessages, plain: { gameName: manifest.name } },
    () => settings.get('language'),
    languages.pack,
  )
  const page: Partial<PageFile> = ofKind<PageFile>('page')[0] ?? {}
  await Promise.all([registerFonts(manifest.assets, document.fonts), languages.ready()])
  for (const font of manifest.assets) if (font.kind === 'font') loading.done(font.path)
  // The letters switch shows only where the game brought the font its theme names (the shell ships only Noto Sans).
  const readableFont = hasFontFace(document.fonts, look.fonts.readable)

  const box = openBox(root)
  let barHeight = 0
  if (page.topBar) {
    // The bar's Full screen takes the bar with the game, so Mute and the way back stay in reach.
    const pageFullscreen = createFullscreen(root === document.body ? document.documentElement : root)
    const bar = openTopBar({
      root,
      name: manifest.name,
      source: page.topBar.source,
      fullscreen: pageFullscreen,
      muted: {
        get: () => settings.get('mute'),
        subscribe: (listener) => settings.subscribe((all) => listener(all.mute)),
      },
      setMuted: (on) => settings.set('mute', on),
      word: (name) => words.word(name),
      languageChanged: (listener) => settings.subscribe(() => listener()),
    })
    barHeight = bar.height
    box.style.top = `${bar.height}px`
  }
  box.append(holder)
  quietBrowser(box)
  const readAsset = (path: string): Promise<Blob> => readBlob(path).finally(() => loading.done(path))
  const stage = await provide(setup.own, () =>
    openStage2D({ manifest, pixelArt: look.pixelArt, parent: box, read: readAsset }),
  )
  const fit = (): void => stage.fit(box.clientWidth, box.clientHeight)
  new ResizeObserver(fit).observe(box)
  fit()
  const graphics = createGraphics({
    setting: () => settings.get('graphics'),
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
  })
  graphics.level.subscribe((level) => stage.limitPixelRatio(pixelRatioCap(level)))
  // Only seconds of play count: loading and menus are no measure of how the game runs.
  setInterval(() => {
    if (navigator.view.get().kind === 'play' && !document.hidden) graphics.second(provide(setup.own, frameStats).fps)
  }, 1000)
  setup.api.graphics = () => ({ level: graphics.level.get(), resolution: stage.canvas.width / manifest.size[0] })

  // With `?debug`, each group and set of the game's systems is timed from the first one that runs.
  const systemTimes = wantsDebug(location.search)
    ? provide(setup.own, () => timeSystems(() => performance.now()))
    : undefined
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
    loaded: (now) => void (setup.api.loaded = hashState(now as State<unknown>)),
    episodes,
  })
  // With `?debug`, the game state's changes are kept once the game has begun.
  const changes = wantsDebug(location.search)
    ? provide(setup.own, () => recordChanges(() => session.state().tick))
    : undefined
  const parts = createParts()
  const sound = connectSound({
    own: setup.own,
    settings: { get: settings.all, subscribe: settings.subscribe },
    sounds: manifest.assets.filter((asset) => asset.kind === 'sound'),
    read: readBlob,
    arrived: (path) => loading.done(path),
    canBuzz: page.buzz !== false,
    popup: (word) => parts.say(word),
  })
  setup.api.gain = sound.gain
  setup.api.played = sound.played
  setup.api.sound = sound.state
  settings.subscribe((all) => {
    bindings.splice(0, bindings.length, ...structuredClone(all.bindings))
    document.documentElement.lang = all.language
    graphics.settingChanged()
  })
  setup.events.on('popup', ({ word }) => parts.say(word))

  const fullscreen = createFullscreen(box)
  setup.events.on('send', (event) => event === 'fullscreen' && fullscreen.toggle())
  // Under "Click to try" nothing is asked yet, the turn-sideways card included.
  const sideways = watchSideways(manifest.size, page.turnSideways !== false, page.pressToStart === true)
  // What lands on the controls banner is not a use of a device, nor a waiting action's new key.
  const banner = page.controlsBanner === true ? bannerHolder() : undefined
  const onStrip = (event: Event): boolean => banner?.onStrip(event) === true
  const currentDevice = watchDevice({
    events: window,
    pads,
    now: () => performance.now(),
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
    touchScreen: 'ontouchstart' in window || globalThis.navigator.maxTouchPoints > 0,
    ignore: onStrip,
  })
  const padReader = createPadReader(pads, undefined, () => capture.capturing.get() !== null)
  const capture = createCapture(settings, actions, onStrip, () => padReader.axes())
  const touch = createTouchState(actions, settings, currentDevice.device)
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
    pads: padReader,
    touch,
    padGone: (player) => words.word('padGone', { player: words.word('player', { number: player + 1 }) }),
    touchScreen: () => currentDevice.device.get() === 'touch',
    setPlace: () => {},
    ask: (dialog) => parts.ask(dialog),
    answer: (id) => parts.answer(id),
    word: (name, inputs) => words.word(name, inputs),
    pauseWhenAway: pauseWhenAway(page),
    drawn: () => {
      setup.api.ready = true
      sound.frame()
      currentDevice.poll()
    },
  })
  const access = createAccess({
    own: setup.own,
    settings,
    actions,
    places: () => touch.controls.get().map((control) => control.place),
    readableFont,
    root: box,
    events: setup.events,
    notice: navigator.notice,
    word: (name) => words.word(name),
  })
  const host = makeHost({
    settings,
    words,
    keeper: languages,
    events: setup.events,
    look,
    lookAt: (palette) => languages.look(lookOf(theme, palette)),
    readableFont,
    languages: manifest.languages,
    actions,
    saves,
    session,
    saving: createSavingSign(setup.events),
    navigator,
    capture,
    touch,
    has: currentDevice.has,
    touchStick: controls?.touchStick ?? 'fixed',
    layouts: controls?.layouts ?? [],
    layoutBindings: (id) => layoutsBindings(controls, id) ?? settings.defaultBindings(),
    touchInput: (action, value) => session.reader?.touch(action, value),
    credits: () => ofKind<Credits>('credits')[0],
    access,
    assetUrl: (id) => manifest.assets.find((asset) => asset.id === id)?.path,
    parts,
    fullscreen,
    sideways,
    sharpScreen: levelsDiffer(window.devicePixelRatio || 1),
    canBuzz: page.buzz !== false && deviceCanBuzz(),
  })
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
      stats: () => provide(setup.own, frameStats),
    },
  })
  if (banner)
    openControlsBanner({
      ...banner,
      root,
      box,
      barHeight,
      host,
      device: currentDevice.device,
      view: navigator.view,
      startsInPlay: manifest.start === 'play',
      flowBack: () => flow.handles('back'),
    })
  navigator.setPadPress((command) => shell.padPress(command))
  navigator.setPadScroll((pixels) => shell.padScroll(pixels))
  const back = followBack({
    on: page.backGesture !== false && window.top === window.self,
    history,
    events: window,
    depth: () => navigator.depth() + Number(parts.dialog.get() !== null) + Number(capture.capturing.get() !== null),
    back: () => shell.goBack(),
  })
  for (const stepsMoved of [navigator.view, parts.dialog, capture.capturing]) stepsMoved.listen(() => back.sync())
  setup.api.hud = () => ({ values: navigator.hudValues.get(), sets: navigator.hudSets() })
  await sound.loaded
  loading.finish()
  unmount(loadingScreen)
  holder.remove()

  // Every error on the page, not only the game's own, shows the error screen; Try again or Main menu clears it.
  const guard = guardPage(window, () => navigator.fail())
  setup.events.on('send', (event) => (event === 'retry' || event === 'main-menu') && guard.clear())

  // The game's loop, held still by the debug window when it asks (Decorator over the loop's hooks).
  let held = false
  let oneTick = false
  // Before "Click to try" is pressed, the game stays on its first frame.
  let waitingForPress = page.pressToStart === true
  const start = session.start
  session.start = (hooks) =>
    start({
      ...hooks,
      playing: () => {
        if (waitingForPress || !hooks.playing()) return false
        if (!held) return true
        const go = oneTick
        oneTick = false
        return go
      },
    })
  navigator.run()

  const newVersion = watchVersion({
    first: firstList,
    read: () => fetch('automata.json', { cache: 'no-store' }).then((r) => r.text()),
  })
  const offerNewVersion = (): void => {
    if (newVersion.ready.get() && navigator.view.get().kind !== 'play')
      parts.say('newVersion', { label: 'getNewVersion', does: () => location.reload() })
  }
  newVersion.ready.subscribe(offerNewVersion)
  navigator.view.subscribe((view) => {
    sound.playing(view.kind === 'play')
    offerNewVersion()
  })
  document.addEventListener('visibilitychange', () => {
    navigator.hidden(document.hidden)
    sound.hidden(document.hidden)
    if (!document.hidden) void newVersion.check()
  })
  // A game that asks waits, its first frame dimmed, until a person presses "Click to try"; only then come the questions.
  if (waitingForPress) {
    setup.api.waiting = true
    await waitForPress(box, (name) => words.word(name))
    waitingForPress = false
    setup.api.waiting = false
    sideways.release()
  }
  // Before the first screen, one at a time and each only when needed: turn the phone sideways, the language, then the
  // flashing-lights warning. The no-graphics-card note waits until they are all answered.
  await runSteps([
    waitSideways(sideways.asking),
    askLanguage({
      languages: manifest.languages,
      settings,
      show(screen) {
        navigator.view.set({ kind: 'screen', screen })
        setup.events.emit('screen', { name: screen.id })
      },
      picked: () =>
        new Promise((done) => {
          const heard = (event: string): void => {
            if (event !== 'language-picked') return
            setup.events.off('send', heard)
            done()
          }
          setup.events.on('send', heard)
        }),
    }),
    askFlashing({ on: page.flashingWarning !== false, settings, ask: (dialog) => parts.ask(dialog) }),
  ])
  if (manifest.start === 'play') session.newGame()
  navigator.show()
  // Said once per device: a player cannot change it, so saying it on every visit only gets in the way.
  if (page.gpuWarning !== false && !settings.get('gpuNoted') && softwareDrawing(rendererName())) {
    parts.say('noGraphicsCard')
    settings.set('gpuNoted', true)
  }
  setup.api.started = true

  if (wantsDebug(location.search)) {
    const debug = await openDebug({
      box,
      read: () => {
        const stats = provide(setup.own, frameStats)
        return {
          fps: stats.fps,
          lowest: stats.lowest,
          worstMs: stats.worstMs,
          tick: session.state().tick,
          hash: hashState(session.state() as State<unknown>),
          screen: setup.api.screen(),
          graphics: ['auto', 'low', 'medium', 'high'][graphics.level.get()] ?? '',
          sounds: sound.played(),
          ...entityCounts(session.state().world),
          groups: [...(systemTimes?.().groups ?? [])],
          sets: [...(systemTimes?.().sets ?? [])],
          timers: [...(systemTimes?.().named ?? [])],
        }
      },
      actions: {
        freeze: (on) => void (held = on),
        stepOnce: () => void (oneTick = true),
        send: (event) => setup.events.emit('send', event),
      },
      events: [...new Set(Object.values(flowFile.screens).flatMap((screen) => Object.keys(screen.on)))].toSorted(),
      changes: () => changes?.() ?? [],
    })
    setup.api.debug = debug
  }
}
