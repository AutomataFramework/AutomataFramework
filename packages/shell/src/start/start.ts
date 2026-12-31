import { type Game, type GameDefinition, type HostPort, gameTick } from '@automataframework/core'
import { applyOverrides, createSimulationHost, createFeed, editionOf, loadEpisode } from '@automataframework/core'
import { browserHost } from '../platform/browser.ts'
import { prepareGame } from '../stage/prepare.ts'
import { mount } from 'svelte'
import { type Events, createEvents } from '../events/bus.ts'
import { questionScreen } from '../loading/error.ts'
import { openRecorder, taps } from '../playtest/tap.ts'
import { wantsDebug } from '../debug/debug.ts'
import { createAccess } from '../access/access.ts'
import { firstSteps } from '../first-steps/first-steps.ts'
import { createShownFrame, type ShownFrame } from '../frames/shown.ts'
import { createSafeStart } from '../startup/safe-start.ts'
import { missingStage } from '../stage/open.ts'
import { firstOpen } from '../startup/guess.ts'
import { preparePick } from '../startup/prepare.ts'
import { followBack } from '../page/back.ts'
import { openControlsBanner } from '../hint-layout/strip.ts'
import Shell from '../root/Shell.svelte'
import type { StartOptions } from '../stage/options.ts'
import { levelStyle } from '../settings/settings.ts'
import { createApi } from '../api/api.ts'
import type { ChangeContent } from '../live/live.ts'
import { followHud } from '../host/hud.ts'
import { extensionStart } from '../stage/extensions.ts'
import { say } from '../files/page.ts'
import { openHosts, type Setup } from '../start-hosts/hosts.ts'
import { wirePlay, wirePlayback, wireLoop } from '../start-wiring/wiring.ts'
import type { SaveRow } from '../host/host.ts'

export type { StartOptions } from '../stage/options.ts'

/**
 * The whole of a game's main file: loads the game's files, draws its screens from them over the canvas, and plays it.
 * A mistake in a file is written on the page and no game starts. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen. Gives back the game's own events (`events` has them too), and
 * `changeContent`, the one port a changed content file comes in by.
 * @param source - Game definition or playable game.
 * @param options - Host, controls and content overrides.
 * @example `startGame(game)`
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
    events: window,
    lifecycle: platform.lifecycle,
    frame: (run) => requestAnimationFrame(run),
    reload: () => location.reload(),
  })
  const setup = { extension, own, feed, events, api, setStage, setState, safe }
  const started = begin(source, root, options, setup, platform).catch((error: unknown) => {
    safe.failed()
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
  setup: Setup<GameState>,
  platform: HostPort,
): Promise<void> {
  const { own, events, api, safe, extension } = setup
  const prepared = await prepareGame(source, platform, setup, root, options, extension.load)
  const { plan, store, settings, loaded, tags, read } = prepared
  function problem(problems: Parameters<typeof say>[1]) {
    safe.cancel()
    return say(root, problems)
  }
  if (!loaded.ok) return problem(loaded.problems)
  const { screens, episodes: episodesFile } = loaded.value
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
  const firstFiles = first === undefined ? undefined : await loadEpisode(read, first, own)
  if (firstFiles && !firstFiles.ok) return problem(firstFiles.problems)
  const game = { source, setup, root, options, platform, manifest, edition: episodes }
  const context = {
    ...prepared,
    ...loaded.value,
    ...game,
    shown: (): ShownFrame => shown,
    rows: (): SaveRow[] => host.saves([]),
  }
  const hosts = await openHosts(context)
  const play = Object.assign(hosts, await wirePlay(hosts))
  const { session, navigator, sound, stage, activity, fit, actions, touch, readableFont, box, words, parts } = play
  const { currentDevice, online, holders, turning, players, languages, banner, barHeight, named, page } = play
  const { display, port, capture, browser, gate, sideways, turn } = play
  const shown = createShownFrame({
    own,
    tick: () => session.state().tick,
    gameTick: () => gameTick(session.state()),
    refreshHud: navigator.refreshHud,
    emit: (lines) => events.emit('feedback', lines),
    captions: () => access.captions(),
    mute(on) {
      access.clear()
      sound.hidden(on || activity.paused())
      if (!on) fit()
    },
  })
  const access: ReturnType<typeof createAccess> = createAccess({
    shown,
    own,
    settings,
    actions,
    places: () => touch.controls.get().map((control) => control.place),
    readableFont,
    root: box,
    events,
    notice: navigator.notice,
    word: (name, inputs) => words.word(name, inputs),
  })
  const host = play.screenHost(play, shown, access)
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
      theme: hosts.theme,
      view: navigator.view,
      hud: navigator.hud,
      hudValues: navigator.hudValues,
      asking: (word: string) => questionScreen(word, words.has),
      players,
      touchShown: touch.shown,
      stats: () => stage.stats(),
    },
  })
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    const { connectPreviews } = await import('../previews/connect.ts')
    connectPreviews({
      box,
      host,
      settings,
      words,
      languages,
      screens,
      direction: manifest.direction,
      pad: currentDevice.activePad,
      platform,
    })
  }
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
      flowBack: () => play.screenFlow.handles('back'),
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
  if (openRecorder && new URLSearchParams(location.search).get('playtest') === '1')
    taps?.set(own, (await openRecorder()).record(play))
  const stopLoading = wirePlayback(play)
  await sound.loaded
  stopLoading()
  const openDebug = wireLoop(play)
  await platform.ready()
  // A game that asks waits, its first frame dimmed, until a person presses "Click to try"; only then come the questions.
  if (play.waitingForPress) {
    api.waiting = true
    await gate.press(box, (name) => words.word(name), levelStyle(settings.all()).vars)
    browser.lockTouch()
    play.waitingForPress = false
    api.waiting = false
  }
  await firstSteps({
    safe: safe.step(parts.ask, { box, device: currentDevice.device }),
    sideways,
    turn,
    languages: manifest.languages,
    settings,
    events,
    page,
    parts,
    show(screen) {
      navigator.view.set({ kind: 'screen', screen })
      events.emit('screen', { name: screen.id })
    },
    tip: gate.tip(store, manifest.id, session.holds),
  })
  if (manifest.start === 'play') session.newGame()
  navigator.show()
  safe.shown()
  // After the menu's first frame, its likely pick is made ready quietly (row 9-p); a new size draws the menu again.
  const resized = (heard: () => void): (() => void) => {
    const watch = new ResizeObserver(() => heard())
    watch.observe(box)
    return () => watch.disconnect()
  }
  const madeFrom = [session.savesChanged.listen, (heard: () => void) => settings.subscribe(() => heard()), resized]
  const { hasSave, prepare, drop } = session
  if (!online) preparePick({ hasSave, prepare, drop, changes: madeFrom })
  api.started = true
  if (wantsDebug(location.search)) await openDebug()
}
