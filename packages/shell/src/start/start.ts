import { gameTick } from '@automataframework/core'
import {
  type Bindings,
  type SoundFile,
  type AudioBusLayout,
  type PipelineManifest,
  type SimulationHost,
  type Controls,
  type Game,
  type GameDefinition,
  type HostPort,
  gameFromPlan,
  type State,
  applyOverrides,
  createSimulationHost,
  createFeed,
  createSaves,
  editionOf,
  loadEpisode,
  hashState,
  recordChanges,
  timeSystems,
} from '@automataframework/core'
import { browserHost } from '../platform/browser.ts'
import { openSafeBox } from '../page/safe-box.ts'
import { prepareGame, configureControls } from '../stage/prepare.ts'
import { watchActivity } from '../platform/storage.ts'
import type { Stage } from '@automataframework/core'
import { mount, unmount } from 'svelte'
import { atom, computed } from 'nanostores'
import { m as shellMessages } from '../../compiled/messages.js'
import { type Events, createEvents } from '../events/bus.ts'
import { wantsDebug } from '../debug/debug.ts'
import { wireDebug } from '../debug/wire.ts'
import { questionScreen } from '../loading/error.ts'
import { createAccess } from '../access/access.ts'
import { type Credits, type PageFile, type Theme, pauseWhenAway } from '../formats/screen-schemas.ts'
import { createFlow } from '../round/flow.ts'
import { levelsDiffer, qualityIndex, qualityName } from '../page/graphics.ts'
import { loadingPictures } from '../loading/art/loading-art.ts'
import { type createLoading, pickTip } from '../loading/loading.ts'
import { watchTurn } from '../turns/turn.ts'
import { quietBrowser } from '../page/gestures.ts'
import { screenControls } from '../platform/screen.ts'
import { fullGate } from '../first-steps/full-gate.ts'
import { guardPage } from '../page/guard.ts'
import { firstSteps } from '../first-steps/first-steps.ts'
import { placeTopBar } from '../page/open.ts'
import { createShownFrame } from '../frames/shown.ts'
import { watchSideways } from '../page/sideways.ts'
import { createParts } from '../parts/parts.ts'
import { lists } from '../startup/startup.ts'
import { createSafeStart } from '../startup/safe-start.ts'
import { touchFirst } from '../startup/tags.ts'
import { createPauseHolders, followSound } from '../events/holders.ts'
import { wireStory } from '../stage/story.ts'
import { storyPort } from '../game-port/story.ts'
import { wireGame } from '../game-port/game.ts'
import { commandFeed } from '../play-input/commands.ts'
import { createGameScreens } from '../selection/screens.ts'
import type { SelectFile } from '../formats/game-formats.ts'
import { createNavigator } from '../navigate/navigate.ts'
import { createViewer } from '../replay/viewer.ts'
import { wireReplay } from '../display/watch-session.ts'
import { missingStage, prepareStage, stageGraphics, stageHints } from '../stage/open.ts'
import { nextEpisodeName } from '../round/flow.ts'
import { nextEpisodeScreen } from '../round/next-episode.ts'
import { createSession } from '../play/session.ts'
import { firstOpen } from '../startup/guess.ts'
import { preparePick } from '../startup/prepare.ts'
import type { Address } from '../online/transport.ts'
import { localInput } from '../local-input/local.ts'
import { createCapture } from '../controls/capture.ts'
import { followBack } from '../page/back.ts'
import { layoutsBindings } from '../controls/layouts.ts'
import { watchDevice } from '../devices/device.ts'
import { bannerHolder, openControlsBanner } from '../hint-layout/strip.ts'
import { rumblePad } from '../devices/pad.ts'
import { createPadReader } from '../remap/pad.ts'
import { createSaveFiles } from '../saves/saves-screen/files.ts'
import { createSavingSign } from '../saves/saves-screen/sign.ts'
import Shell from '../root/Shell.svelte'
import { levelStyle } from '../settings/settings.ts'
import { connectSound } from '../sound/sound.ts'
import { hasFontFace, registerFonts } from '../theme/css.ts'
import { lookOf } from '../theme/default.ts'
import { openLanguages } from '../words/languages.ts'
import { markLanguage } from '../words/page-language.ts'
import { createTouchState } from '../touch-controls/state.ts'
import { type Messages, createWords, pageWords } from '../words/words.ts'
import { type Api, createApi } from '../api/api.ts'
import type { ChangeContent } from '../live/live.ts'
import { followHud } from '../host/hud.ts'
import { extensionStart, type ExtensionOptions } from '../stage/extensions.ts'
import type { Host } from '../host/host.ts'
import { makeHost } from '../api/make-host.ts'
import { createFilm } from '../film/film.ts'
import { episodeReader } from '../files/episode.ts'
import { type Files, checkedReader, openBox, say } from '../files/page.ts'

const pads = (): (Gamepad | null)[] => Array.from(globalThis.navigator.getGamepads?.() ?? [])
export type StartOptions = ExtensionOptions & {
  host?: HostPort
  prepareLoad?: import('@automataframework/core').PrepareLoad
  /** Read a game file in place of fetch. */
  read?: (path: string) => Promise<Blob>
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  /**
   * The game's own words, compiled by Paraglide. Not needed with the framework's Vite plugin (`automata()` from
   * `@automataframework/shell/vite`), which brings a game's `messages/` in by itself.
   */
  messages?: Messages
  /** Which edition this build is, by its id in the episodes file (the first edition when not given). */
  edition?: string
  /** Where the controls strip goes (the bottom of `root` by default); the bar's Full screen takes it too. */
  strip?: HTMLElement
}

/**
 * The whole of a game's main file: loads the game's files, draws its screens from them over the canvas, and plays it.
 * A mistake in a file is written on the page and no game starts. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Gives back the game's own events (`events` has them too), and
 * `changeContent`, the one port a changed content file comes in by.
 */
export function startGame<GameState>(
  source: Game<GameState> | GameDefinition<GameState>,
  options: StartOptions = {},
): Promise<void> & { events: Events; changeContent: ChangeContent } {
  if ('init' in source || !source.modules?.some((module) => module.openRenderer)) throw Error(missingStage)
  const extension = extensionStart(options)
  const root = options.root ?? document.body
  const feed = createFeed()
  const events = createEvents()
  // This game's own context: its inputs, its world and its renderer.
  const own = createSimulationHost()
  const { api, setStage, setState } = createApi<GameState>(own, feed, events)
  Object.assign(window, { __automata: api })
  const platform = options.host ?? browserHost()
  const safe = createSafeStart({
    lifecycle: platform.lifecycle,
    frame: (run) => requestAnimationFrame(run),
    reload: () => location.reload(),
  })
  const setup = { extension, own, feed, events, api, setStage, setState, safe }
  const started = begin(source, root, options, setup, platform).catch((error: unknown) => {
    setup.safe.failed()
    say(root, [
      {
        file: 'the game',
        line: 1,
        message: `It cannot start here. ${error instanceof Error ? error.message : String(error)}`,
        fix: 'Check the files and reload.',
      },
    ])
  })
  return Object.assign(started, { events, changeContent: api.changeContent })
}

async function begin<GameState>(
  source: GameDefinition<GameState>,
  root: HTMLElement,
  options: StartOptions,
  setup: {
    extension: ReturnType<typeof extensionStart>
    safe: ReturnType<typeof createSafeStart>
    own: SimulationHost
    feed: ReturnType<typeof createFeed>
    events: Events
    setStage(stage: Stage): void
    api: Api
    setState(state: State<GameState>): void
  },
  platform: HostPort,
): Promise<void> {
  const { plan, store, settings, loaded, holder, loading, loadingScreen, firstList, tags, read, blob, newVersion } =
    await prepareGame(source, platform, setup, root, options, setup.extension.load)
  function problem(problems: Parameters<typeof say>[1]) {
    setup.safe.cancel()
    return say(root, problems)
  }
  if (!loaded.ok) return problem(loaded.problems)
  const { ofKind, flow: flowFile, screens, huds, episodes: episodesFile }: Files = loaded.value
  const manifest = applyOverrides(loaded.value.manifest, tags)
  const version = plan.version
  if (!Number.isInteger(version) || version < 1) {
    const fix = 'Give the game a version that is a whole number, 1 or more, such as version: 2.'
    return problem([{ file: 'the game', line: 1, message: `The game's version is ${version}.`, fix }])
  }
  if (!episodesFile && options.edition !== undefined) {
    const fix = 'List an episodes file in automata.json, or start the game with no edition.'
    const message = `There is no episodes file, so no edition "${options.edition}".`
    return problem([{ file: 'automata.json', line: 1, message, fix }])
  }
  const edition = episodesFile ? editionOf(episodesFile, options.edition) : undefined
  if (edition && !edition.ok) return problem(edition.problems)
  const episodes = episodesFile && edition?.ok ? { file: episodesFile, edition: edition.value } : undefined
  // The first episode's files before the game is made: its first state is made at once, and may read them.
  const first = firstOpen(episodes)
  const firstFiles = first === undefined ? undefined : await loadEpisode(read, first, setup.own)
  if (firstFiles && !firstFiles.ok) return problem(firstFiles.problems)
  const theme = ofKind<Theme>('theme')[0]
  const saves = createSaves(store, manifest.id, () => Date.now(), version, setup.own)
  const { controls, actions } = configureControls(
    settings,
    ofKind<Controls>('controls')[0],
    flowFile.players?.most ?? 1,
  )
  const languages = openLanguages(settings, setup.api)
  const look = languages.look(lookOf(theme))
  const words = createWords(
    { game: options.messages ?? pageWords(), shell: shellMessages, plain: { gameName: manifest.name } },
    () => settings.get('language'),
    languages.pack,
  )
  const page: Partial<PageFile> = ofKind<PageFile>('page')[0] ?? {}
  const pictures = loadingPictures(page, manifest)
  loading.art.set(pictures.path())
  const dress = (wait: ReturnType<typeof createLoading>, tip = pickTip(page.loadingTips)): void => {
    if (tip) wait.tip.set(words.word(tip))
    wait.word.set(words.word('loading'))
    wait.look.set(levelStyle(settings.all()).vars)
  }
  const firstTip = pickTip(page.loadingTips)
  dress(loading, firstTip)
  await Promise.all([registerFonts(manifest.assets, document.fonts), languages.ready()])
  // Japanese, Chinese and Korean words come in a later file: dressed again once they are in, with the same tip.
  dress(loading, firstTip)
  for (const font of manifest.assets) if (font.kind === 'font') loading.done(font.path)
  // The letters switch shows only where the game brought the font its theme names (the shell ships only Noto Sans).
  const readableFont = hasFontFace(document.fonts, look.fonts.readable)
  const box = openBox(root)
  const parts = createParts()
  const display = screenControls(platform, root, box, options.strip)
  const pageFullscreen = display.page
  const activity = watchActivity(platform)
  const gate = fullGate(manifest.fullscreen === 'required', pageFullscreen, parts, display.framed)
  let waitingForPress = gate.gate || page.pressToStart === true
  const barHeight = placeTopBar(root, box, pageFullscreen, page.topBar, settings, words)
  box.append(holder)
  const browser = quietBrowser(box, document, { waitForPress: waitingForPress, framed: display.framed })
  const checked = checkedReader(blob, manifest.assets)
  const readAsset = (path: string): Promise<Blob> => checked(path).finally(() => loading.done(path))
  const [pipelines] = ofKind<PipelineManifest>('pipelines')
  const { safeBox } = openSafeBox(box, root === document.body)
  const { stage, renderer, recover, recovering, fit, thumbs, actionRow, placedHud, clearHud } = await prepareStage(
    setup,
    {
      manifest: pictures.stage,
      quality: settings.get('graphics') || (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'),
      pixelArt: look.pixelArt,
      parent: box,
      read: readAsset,
      ...(pipelines && { pipelines }),
      pipelineProgress: loading.pipelineProgress,
    },
    safeBox,
    plan,
  )
  const game = gameFromPlan(source, plan, renderer)
  const graphics = stageGraphics(
    stage,
    setup.api,
    () => qualityIndex(settings.get('graphics')),
    () => !activity.paused() && navigator.view.get().kind === 'play',
    recovering,
  )
  const systemTimes = wantsDebug(location.search) ? timeSystems(() => performance.now(), setup.own) : undefined
  const fullscreen = manifest.fullscreen === 'required' ? pageFullscreen : display.game
  setup.events.on('send', (event) => event === 'fullscreen' && fullscreen.toggle())
  const turn = watchTurn(manifest.orientations, fullscreen.on, platform.screen, display.framed)
  const turning = computed([turn.asking, gate.back], (asking, back) => asking || back)
  const bindings: Bindings[] = structuredClone(settings.get('bindings'))
  const local =
    flowFile.players && flowFile.players.most > 1
      ? localInput(flowFile.players, actions, bindings, pads, () => performance.now())
      : undefined
  const address = ofKind<Address>('online')[0]
  const rooms = address && local ? await import('../room/session.ts') : undefined
  const online =
    rooms && local && address
      ? rooms.roomSession(game, setup.own, manifest.id, local, parts, address, turning, options.prepareLoad)
      : undefined
  if (online) Object.assign(setup.api, { online: online.inspect })
  const players = atom(local?.most ?? Math.max(1, bindings.length))
  const keepsRounds = lists(screens.values(), (item) => item.type === 'button' && item.does === 'watch-replay')
  const holders = createPauseHolders()
  const place = () => (online?.play.state ? online.play.lobby?.place : undefined)
  const feed = commandFeed(setup.feed, { own: setup.own, holders, place })
  let owned = await platform.store?.owned()
  const session = createSession({
    owned: () => owned,
    flush: () => platform.storage.flush(),
    saved: (ok) => navigator.notice.set(words.word(ok ? 'savedPlace' : 'cannotKeepSaves')),
    prepareLoad: options.prepareLoad,
    playing: (): boolean => navigator.view.get().kind === 'play',
    online,
    game,
    runEnded: () => {
      if (!recovering()) renderer().shutdown()
    },
    own: setup.own,
    stage,
    controls,
    bindings,
    ...(local ? { seats: () => local.seats } : {}),
    saves,
    feed,
    events: setup.events,
    setState: setup.setState,
    loaded: (now) => void (setup.api.loaded = hashState(now as State<unknown>)),
    episodes,
    keepsRounds,
    readEpisode: episodeReader(setup.own, root, box, holder, (wait, episode, save) => {
      wait.art.set(pictures.path(episode, save))
      dress(wait)
    }),
  })
  platform.store?.onChange((items) => {
    owned = [...items]
    session.drop()
  })
  const viewer = createViewer(() => navigator.replayClosed())
  const changes = wantsDebug(location.search) ? recordChanges(setup.own, 20, true) : undefined
  const sound = connectSound({
    own: setup.own,
    settings: { get: settings.all, subscribe: settings.subscribe },
    definitions: ofKind<SoundFile>('sound'),
    layout: ofKind<AudioBusLayout>('audioBusLayout')[0],
    sounds: manifest.assets.filter((asset) => asset.kind === 'sound'),
    read: checked,
    arrived: (path) => loading.done(path),
    canBuzz: page.buzz !== false,
    haptic: (pulse) => platform.haptic(pulse),
    heard: (items) => setup.events.emit('heard', items),
    feedback: (items) => setup.events.emit('feedback', items),
    popup: parts.say,
  })
  setup.api.gain = sound.gain
  setup.api.played = sound.played
  setup.api.sound = sound.state
  settings.subscribe((all) => {
    bindings.splice(0, bindings.length, ...structuredClone(all.bindings))
    markLanguage(document.documentElement, all.language, manifest.direction)
    graphics.settingChanged()
  })
  setup.events.on('popup', ({ word, player }) => parts.say(word, undefined, undefined, player))

  const named = Object.hasOwn(applyOverrides(JSON.parse(firstList), tags), 'orientations')
  const sideways = watchSideways(manifest, !named && page.turnSideways !== false, true)
  setup.api.device = () => ({
    turn: turn.asking.get() || sideways.asking.get(),
    gate: gate.gate && waitingForPress,
    back: gate.back.get(),
  })
  // What lands on the controls banner is not a use of a device, nor a waiting action's new key.
  const banner = page.controlsBanner ? bannerHolder() : undefined
  const onStrip = (event: Event): boolean => banner?.onStrip(event) === true
  const currentDevice = watchDevice({
    events: window,
    pads,
    now: () => performance.now(),
    coarse: touchFirst(),
    touchScreen: 'ontouchstart' in window || globalThis.navigator.maxTouchPoints > 0,
    ignore: onStrip,
  })
  if (page.buzz !== false)
    setup.events.on('feedback', (items) => {
      if (!shown.clock.filming()) rumblePad(currentDevice.activePad(), items, settings.all())
    })
  function menuPads(): (Gamepad | null)[] {
    const pad = local?.seats[local.selected.get()]?.pad
    return pad === undefined || !capture.capturing.get() ? pads() : pads().filter((one) => one?.index === pad)
  }
  const padReader = createPadReader(menuPads, undefined, () => capture.capturing.get() !== null)
  const capture = createCapture(settings, actions, onStrip, () => padReader.axes(), local)
  const touch = createTouchState(actions, settings, currentDevice.device, safeBox)
  thumbs(touch)
  const touchInput: Host['touchInput'] = (action, value) => session.reader?.touch(action, value, local?.touch() ?? 0)
  const connect = () =>
    stage.connect?.((action, value) => touchInput(action, typeof value === 'boolean' ? value : [...value]))
  connect()
  const flow = createFlow(flowFile, { startPlaying: manifest.start === 'play' })
  const deliver: HostPort['deliver'] = (file, name) => platform.deliver(file, name)
  const files = createSaveFiles({
    deliver,
    flush: () => platform.storage.flush(),
    box,
    gameId: manifest.id,
    saves,
    rows: () => host.saves([]),
    changed: () => session.refreshSaves(),
    notice: (word) => navigator.notice.set(words.word(word)),
  })

  const selects = new Map(ofKind<SelectFile>('select').map((file) => [file.id, file]))
  const story = storyPort()
  const gameScreens = createGameScreens({
    holders,
    allowed: (): boolean => navigator.view.get().kind === 'play' && !session.state().outcome,
    tabs: (id) => selects.get(id)?.tabs.length ?? 0,
  })
  const extras = wireStory({
    session,
    settings,
    game,
    own: setup.own,
    ui: setup.extension.ui,
    path: page.ruleMemory,
    file: ofKind<import('../host/host.ts').Difficulty>('difficulty').find((file) => file.id === page.difficulty),
  })
  const navigator = createNavigator({
    game: { ...gameScreens, talk: story.talk },
    motion: () => settings.get('motion'),
    local,
    online,
    flow,
    screens,
    madeScreen: (name) =>
      name === nextEpisodeName && episodes
        ? nextEpisodeScreen(episodes.file, episodes.edition, session.episode())
        : extras.screen(name),
    huds,
    session,
    saves,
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
    viewer,
    speed: () => (online?.play.state ? 1 : setup.api.speed()),
    drawn: () => {
      setup.api.ready = true
      currentDevice.poll()
      sound.frame()
      if (!turning.get()) port.frame()
      if (!shown.clock.filming()) shown.refreshHud()
    },
  })
  const port = wireGame({
    ...setup,
    game,
    page,
    session,
    story,
    screens: gameScreens,
    feed,
    view: navigator.view,
    select: () => selects.get(flowFile.screens[flow.place().at]?.select ?? ''),
  })
  Object.assign(port, extras.port)
  navigator.view.subscribe(extras.show)
  const shown = createShownFrame({
    own: setup.own,
    tick: () => session.state().tick,
    gameTick: () => gameTick(session.state()),
    refreshHud: navigator.refreshHud,
    emit: (lines) => setup.events.emit('feedback', lines),
    captions: () => access.captions(),
    mute(on) {
      access.clear()
      sound.hidden(on || activity.paused())
      if (!on) fit()
    },
  })
  const access: ReturnType<typeof createAccess> = createAccess({
    shown,
    own: setup.own,
    settings,
    actions,
    places: () => touch.controls.get().map((control) => control.place),
    readableFont,
    root: box,
    events: setup.events,
    notice: navigator.notice,
    word: (name, inputs) => words.word(name, inputs),
  })
  const host = makeHost({
    ui: setup.extension.ui,
    game: port,
    drawnTick: shown.drawnTick,
    device: currentDevice.device,
    local,
    online,
    settings,
    words,
    keeper: languages,
    events: setup.events,
    look,
    picture: () => stage.canvas,
    actionRow,
    placedHud,
    lookAt: (palette, order = settings.get('playerOrder')) => {
      const chosen = languages.look(lookOf(theme, palette))
      chosen.colours.player = order.map((index) => chosen.colours.player[index]!)
      return chosen
    },
    readableFont,
    languages: manifest.languages,
    actions,
    saves,
    session,
    viewer,
    saving: createSavingSign(setup.events),
    navigator,
    capture,
    touch,
    has:
      page.buzz === false ? computed(currentDevice.has, (has) => ({ ...has, canRumblePad: false })) : currentDevice.has,
    touchStick: controls?.touchStick ?? 'floating',
    layouts: controls?.layouts ?? [],
    layoutBindings: (id) => layoutsBindings(controls, id) ?? settings.defaultBindings(),
    touchInput,
    hints: stageHints(stage, setup, () => gameTick(session.state())),
    credits: () => ofKind<Credits>('credits')[0],
    access,
    assetUrl: (id) => manifest.assets.find((asset) => asset.id === id)?.path,
    parts,
    fullscreen,
    sideways,
    turn,
    lowered: stage.looks?.lowered && (() => stage.looks?.lowered?.() ?? []),
    qualities: stage.looks?.qualities(),
    sharpScreen: levelsDiffer(window.devicePixelRatio || 1),
    canBuzz: page.buzz !== false && platform.can.haptics,
    saveFiles: platform.can.saveFiles,
    destination: platform.id,
    film: createFilm({
      own: setup.own,
      shown,
      game,
      session,
      stage,
      viewer,
      settings,
      sound,
      deliver,
      visible: activity.visible,
      refused: navigator.notice.set,
      name: manifest.id,
    }),
  })
  turning.subscribe((on) => {
    holders.set('turn', on)
    if (on) host.film.stop()
  })
  host.presentationFlags = plan.presentationFlags
  followHud(host, navigator)
  const shell = mount(Shell, {
    target: box,
    props: {
      host,
      view: navigator.view,
      hud: navigator.hud,
      hudValues: navigator.hudValues,
      asking: (word: string) => questionScreen(word, words.has),
      players,
      touchShown: touch.shown,
      stats: () => stage.stats(),
    },
  })
  if (banner)
    openControlsBanner({
      ...banner,
      turning,
      root,
      into: options.strip,
      box,
      barHeight,
      host,
      device: currentDevice.device,
      view: navigator.view,
      flowBack: () => flow.handles('back'),
      game: { page: named ? { ...page, turnSideways: false } : page, manifest },
    })
  navigator.setPadPress((command) => shell.padPress(command))
  navigator.setPadScroll((pixels) => shell.padScroll(pixels))
  const back = followBack({
    on: page.backGesture !== false && !display.framed,
    history,
    events: window,
    depth: () =>
      port.depth.get() +
      navigator.depth() +
      Number(parts.dialog.get() !== null) +
      Number(capture.capturing.get() !== null),
    back: () => shell.goBack(),
  })
  for (const stepsMoved of [navigator.view, port.depth, parts.dialog, capture.capturing])
    stepsMoved.listen(() => back.sync())
  setup.api.hud = () => ({ values: navigator.hudValues.get(), sets: navigator.hudSets() })
  // Game speed counts only in a game that offers its slider; any other runs at 100%.
  const offersSpeed = lists(screens.values(), (item) => 'setting' in item && item.setting === 'gameSpeed')
  Object.assign(
    setup.api,
    wireReplay({ wheel: port.speed, navigator, session, viewer, settings, fit, clearHud, turning, offersSpeed }),
  )
  await sound.loaded
  loading.finish()
  unmount(loadingScreen)
  holder.remove()

  // Every error on the page, not only the game's own, shows the error screen; Try again or Main menu clears it.
  const guard = guardPage(window, setup.safe.guarded(navigator.fail))
  // The game's loop, held still by the debug window when it asks, and on its first frame until "Click to try".
  const debug = wireDebug({ stage, holders, own: setup.own, session, waiting: () => waitingForPress })
  const retryDevice = recover(
    navigator.run(),
    () => {
      graphics.apply()
      session.reconnect()
      connect()
    },
    () => !navigator.failed() && !activity.paused(),
    guard.report,
  )
  setup.events.on('send', (event) => {
    if (event !== 'retry' && event !== 'main-menu') return
    guard.clear()
    retryDevice()
  })

  const offerNewVersion = (): void => {
    if (newVersion.ready.get() && navigator.view.get().kind !== 'play')
      parts.say('newVersion', { label: 'getNewVersion', does: () => location.reload() })
  }
  newVersion.ready.subscribe(offerNewVersion)
  navigator.view.subscribe(offerNewVersion)
  followSound(navigator.view, holders, sound)
  activity.follow(
    (hidden) => {
      if (hidden || !recovering()) navigator.hidden(hidden)
      sound.hidden(hidden || shown.clock.filming())
      if (!hidden) void newVersion.check()
    },
    () => navigator.notice.set(words.word('cannotKeepSaves')),
  )
  await platform.ready()
  // A game that asks waits, its first frame dimmed, until a person presses "Click to try"; only then come the questions.
  if (waitingForPress) {
    setup.api.waiting = true
    await gate.press(box, (name) => words.word(name), levelStyle(settings.all()).vars)
    browser.lockTouch()
    waitingForPress = false
    setup.api.waiting = false
  }
  await firstSteps({
    safe: setup.safe.step(parts.ask, { box, device: currentDevice.device }),
    sideways,
    turn,
    languages: manifest.languages,
    settings,
    events: setup.events,
    page,
    parts,
    show(screen) {
      navigator.view.set({ kind: 'screen', screen })
      setup.events.emit('screen', { name: screen.id })
    },
    tip: gate.tip(store, manifest.id, session.holds),
  })
  if (manifest.start === 'play') session.newGame()
  navigator.show()
  setup.safe.shown()
  // After the menu's first frame, its likely pick is made ready quietly (row 9-p); a new size draws the menu again.
  const resized = (heard: () => void): (() => void) => {
    const watch = new ResizeObserver(() => heard())
    watch.observe(box)
    return () => watch.disconnect()
  }
  const madeFrom = [session.savesChanged.listen, (heard: () => void) => settings.subscribe(() => heard()), resized]
  const { hasSave, prepare, drop } = session
  if (!online) preparePick({ hasSave, prepare, drop, changes: madeFrom })
  setup.api.started = true

  if (wantsDebug(location.search))
    setup.api.debug = await debug.open({
      box,
      screen: () => setup.api.screen(),
      graphics: () => qualityName(graphics.level.get()),
      sounds: () => sound.played(),
      systemTimes,
      changes,
      send: (event) => setup.events.emit('send', event),
      events: [...new Set(Object.values(flowFile.screens).flatMap((screen) => Object.keys(screen.on)))].toSorted(),
    })
}
