import type { Bindings, SoundFile, AudioBusLayout, State } from '@automataframework/core'
import { applyOverrides, hashState, recordChanges, timeSystems } from '@automataframework/core'
import { atom, computed } from 'nanostores'
import { wantsDebug } from '../debug/debug.ts'
import { wireDebug } from '../debug/wire.ts'
import { pauseWhenAway } from '../formats/screen-schemas.ts'
import { createFlow, nextEpisodeName } from '../round/flow.ts'
import { qualityIndex, qualityName } from '../page/graphics.ts'
import { watchTurn } from '../turns/turn.ts'
import { guardPage } from '../page/guard.ts'
import { watchSideways } from '../page/sideways.ts'
import { lists } from '../startup/startup.ts'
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
import { stageGraphics } from '../stage/open.ts'
import { nextEpisodeScreen } from '../round/next-episode.ts'
import { createSession } from '../play/session.ts'
import type { Address } from '../online/transport.ts'
import { localInput } from '../local-input/local.ts'
import { createCapture } from '../controls/capture.ts'
import { watchDevice } from '../devices/device.ts'
import { bannerHolder } from '../hint-layout/strip.ts'
import { rumblePad } from '../devices/pad.ts'
import { createPadReader } from '../remap/pad.ts'
import { connectSound } from '../sound/sound.ts'
import { markLanguage } from '../words/page-language.ts'
import { createTouchState } from '../touch-controls/state.ts'
import type { Host } from '../host/host.ts'
import type { openHosts } from '../start-hosts/hosts.ts'

type Hosts<GameState> = Awaited<ReturnType<typeof openHosts<GameState>>>

const pads = (): (Gamepad | null)[] => Array.from(globalThis.navigator.getGamepads?.() ?? [])

export async function wirePlay<GameState>(context: Hosts<GameState>) {
  const { stage, setup, activity, settings, recovering, manifest, display, platform, gate, actions, ofKind, game } =
    context
  const { options, parts, screens, words, controls, saves, checked, loading, page, firstList, tags, safeBox } = context
  const { thumbs, root, huds, flow: flowFile, edition: episodes, createEpisodeReader, runEnded } = context
  const graphics = stageGraphics(
    stage,
    setup.api,
    () => qualityIndex(settings.get('graphics')),
    () => !activity.paused() && navigator.view.get().kind === 'play',
    recovering,
  )
  const systemTimes = wantsDebug(location.search) ? timeSystems(() => performance.now(), setup.own) : undefined
  const fullscreen = manifest.fullscreen === 'required' ? display.page : display.game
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
  const sessionOptions = { online, game, runEnded, own: setup.own, stage, controls, bindings }
  const session = createSession({
    owned: () => owned,
    flush: () => platform.storage.flush(),
    saved: (ok) => navigator.notice.set(words.word(ok ? 'savedPlace' : 'cannotKeepSaves')),
    prepareLoad: options.prepareLoad,
    playing: (): boolean => navigator.view.get().kind === 'play',
    ...sessionOptions,
    ...(local ? { seats: () => local.seats } : {}),
    saves,
    feed,
    events: setup.events,
    setState: setup.setState,
    loaded: (now) => void (setup.api.loaded = hashState(now as State<unknown>)),
    episodes,
    keepsRounds,
    readEpisode: createEpisodeReader(),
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
    gate: gate.gate && context.waitingForPress,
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
      if (!context.shown().clock.filming()) rumblePad(currentDevice.activePad(), items, settings.all())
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
  const files = context.saveFiles(session, (word) => navigator.notice.set(words.word(word)))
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
  const navigation = { local, online, flow, screens, huds, session, saves, events: setup.events, root, files }
  const navigator = createNavigator({
    game: { ...gameScreens, talk: story.talk },
    motion: () => settings.get('motion'),
    ...navigation,
    madeScreen: (name) =>
      name === nextEpisodeName && episodes
        ? nextEpisodeScreen(episodes.file, episodes.edition, session.episode())
        : extras.screen(name),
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
      if (!context.shown().clock.filming()) context.shown().refreshHud()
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
  const devices = { named, sideways, banner, currentDevice, capture, touch, touchInput, connect }
  const play = { local, online, session, viewer, sound, port, navigator, holders, players, fullscreen, turn, turning }
  return { ...devices, ...play, flowFile, screenFlow: flow, graphics, systemTimes, changes }
}

type Play<GameState> = Hosts<GameState> & Awaited<ReturnType<typeof wirePlay<GameState>>>

export function wirePlayback<GameState>(context: Play<GameState>) {
  const { setup, navigator, screens, port, session, viewer, settings, fit, clearHud, turning } = context
  setup.api.hud = () => ({ values: navigator.hudValues.get(), sets: navigator.hudSets() })
  // Game speed counts only in a game that offers its slider; any other runs at 100%.
  const offersSpeed = lists(screens.values(), (item) => 'setting' in item && item.setting === 'gameSpeed')
  Object.assign(
    setup.api,
    wireReplay({ wheel: port.speed, navigator, session, viewer, settings, fit, clearHud, turning, offersSpeed }),
  )
  return context.stopLoading
}

export function wireLoop<GameState>(context: Play<GameState>) {
  const { setup, navigator, stage, holders, session, recover, graphics, connect } = context
  const { activity, newVersion, parts, recovering, sound, words } = context
  // Every error on the page, not only the game's own, shows the error screen; Try again or Main menu clears it.
  const guard = guardPage(window, setup.safe.guarded(navigator.fail))
  // The game's loop, held still by the debug window when it asks, and on its first frame until "Click to try".
  const debug = wireDebug({ stage, holders, own: setup.own, session, waiting: () => context.waitingForPress })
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
      sound.hidden(hidden || context.shown().clock.filming())
      if (!hidden) void newVersion.check()
    },
    () => navigator.notice.set(words.word('cannotKeepSaves')),
  )
  return async () => {
    const { box, systemTimes, changes, flowFile } = context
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
}
