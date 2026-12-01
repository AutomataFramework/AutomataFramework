import {
  type Bindings,
  type Controls,
  type Game,
  type Inputs,
  type Problem,
  type State,
  createFeed,
  createSaves,
  defaultBindings,
  hashState,
  loadGame,
  newState,
  step,
} from '@automataframework/core'
import { browserStore, createAudio, readInputs, startLoop } from '@automataframework/core/browser'
import { frameStats, openStage } from '@automataframework/2d'
import { flushSync, mount } from 'svelte'
import { derived, get, writable } from 'svelte/store'
import * as shellMessages from '../../../compiled/messages.js'
import { questionScreen, somethingWentWrong } from '../error/error.ts'
import { type Credits, type Flow, type Hud, type Screen, type Theme, defineShellKinds } from '../formats/formats.ts'
import { createFlow, flowProblems } from '../flow/flow.ts'
import { type Host, type View } from '../host/host.ts'
import Shell from '../screens/Shell.svelte'
import { readPath } from '../hud/read-path.ts'
import { type TouchPlace, browserAsks, createSettings } from '../settings/settings.ts'
import { bindKey, bindPad, canTake, keyName, padName, setTap } from '../remap/remap.ts'
import { createPadReader } from '../remap/pad.ts'
import { exportName, importSlot } from '../saves-screen/saves-screen.ts'
import { moved, placesFor, resized, touchActions } from '../touch-controls/layout.ts'
import { registerFonts } from '../theme/css.ts'
import { lookOf } from '../theme/default.ts'
import { type Messages, createWords } from '../words/words.ts'

export type StartOptions = {
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  /** The game's own words, compiled by Paraglide: `import * as messages from './paraglide/messages.js'`. */
  messages?: Messages
}

const readText = (path: string): Promise<string> =>
  fetch(path).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${path} is not there.`))))
const readBlob = (path: string): Promise<Blob> =>
  fetch(path).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${path} is not there.`))))

const nothing = (_event: string): void => undefined

const lineOf = (text: string, name: string): number => {
  const at = text.split('\n').findIndex((line) => line.includes(`"${name}"`))
  return at < 0 ? 1 : at + 1
}

/** Mistakes in a game's files, written on the page for a person. No game starts. */
function say(root: HTMLElement, problems: Problem[]): void {
  const box = document.createElement('div')
  box.setAttribute('role', 'alert')
  box.style.cssText =
    'position:absolute;inset:0;overflow:auto;padding:1em;background:#000;color:#fff;font:17px/1.4 system-ui,sans-serif;white-space:pre-wrap'
  box.textContent = problems.map((p) => `${p.file}, line ${p.line}: ${p.message} ${p.fix}`).join('\n')
  root.replaceChildren(box)
}

/**
 * The whole of a game's main file: loads the game's files, draws its screens from them over the canvas, and plays it.
 * A mistake in a file is written on the page and no game starts. `window.__automata` is there from the start, and
 * `ready` is true once the first frame is on the screen.
 */
export function startGame<G>(game: Game<G>, options: StartOptions = {}): void {
  const root = options.root ?? document.body
  const feed = createFeed()
  let state: State<G> | undefined
  let place = 'loading'
  let send = nothing
  const api = {
    ready: false,
    state: () => state as State<G>,
    stats: () => ({ ticks: state?.tick ?? 0, ...frameStats() }),
    feed: (inputs: Inputs | null) => feed.hold(inputs),
    feedRuns: (runs: [number, Inputs][]) => feed.runs(runs),
    /** Does what a button does: `send('new-game')`. An event the screen does not handle changes nothing. */
    send: (event: string) => send(event),
    /** The name of the flow state the player is in. */
    screen: () => place,
    /** The game's state as a hash: the same state always gives the same text. */
    hash: () => (state ? hashState(state as State<unknown>) : ''),
    /** The hash of the state when a save was last loaded, or null. */
    loaded: null as string | null,
    /** The volume a sound bus is set to, between 0 and 1 (the master reads 0 while muted). */
    gain: (_bus: string): number => 0,
  }
  Object.assign(window, { __automata: api })
  begin(
    game,
    root,
    options,
    feed,
    api,
    (next) => (state = next),
    (fn) => (send = fn),
    (name) => (place = name),
  ).catch((error: unknown) =>
    say(root, [
      {
        file: 'the game',
        line: 1,
        message: `It cannot start here. ${error instanceof Error ? error.message : String(error)}`,
        fix: 'Check the files and reload.',
      },
    ]),
  )
}

async function begin<G>(
  game: Game<G>,
  root: HTMLElement,
  options: StartOptions,
  feed: ReturnType<typeof createFeed>,
  api: { ready: boolean; loaded: string | null; gain(bus: string): number },
  setState: (state: State<G>) => State<G>,
  setSend: (send: (event: string) => void) => void,
  setPlace: (name: string) => void,
): Promise<void> {
  defineShellKinds()
  const loaded = await loadGame(readText)
  if (!loaded.ok) return say(root, loaded.problems)
  const { manifest, files } = loaded.value
  const ofKind = <T>(kind: string): T[] => manifest.content.filter((c) => c.kind === kind).map((c) => files[c.id] as T)
  const flow = ofKind<Flow>('flow')[0]
  const screens = new Map(ofKind<Screen>('screen').map((s) => [s.id, s]))
  const huds = new Map(ofKind<Hud>('hud').map((h) => [h.id, h]))
  if (!flow)
    return say(root, [
      {
        file: 'automata.json',
        line: 1,
        message: 'No "flow" file is listed.',
        fix: 'List a flow file that says which screen comes first.',
      },
    ])
  const flowPath = manifest.content.find((c) => c.kind === 'flow')?.path ?? 'flow'
  const links = flowProblems(flow, new Set(screens.keys()), new Set(huds.keys()))
  if (links.length > 0) {
    const text = await readText(flowPath).catch(() => '')
    return say(
      root,
      links.map((p) => ({ file: flowPath, line: lineOf(text, p.name), message: p.message, fix: p.fix })),
    )
  }

  const look = lookOf(ofKind<Theme>('theme')[0])
  const store = browserStore()
  const saves = createSaves(store, manifest.id, () => Date.now())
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
  document.documentElement.lang = settings.get('language')

  await registerFonts(manifest.assets, document.fonts)

  // --- the page: the canvas, and the shell over it ---
  if (root === document.body) {
    document.body.style.cssText = 'margin:0;background:#000'
    document.documentElement.style.cssText = 'background:#000'
  }
  const box = document.createElement('div')
  box.style.cssText = `position:${root === document.body ? 'fixed' : 'absolute'};inset:0;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center`
  root.replaceChildren(box)
  const stage = await openStage({ manifest, pixelArt: look.pixelArt, parent: box, read: readBlob })
  const fit = (): void => stage.fit(box.clientWidth, box.clientHeight)
  new ResizeObserver(fit).observe(box)
  fit()

  // --- the game ---
  // The reader keeps this one list; a remap changes what is in it, so the next tick already reads the new keys.
  const bindings: Bindings[] = structuredClone(settings.get('bindings'))
  const reader = controls ? readInputs(controls, bindings) : undefined
  const players = writable(Math.max(1, bindings.length))
  let pointer: [number, number] | null = null
  stage.canvas.addEventListener('pointerdown', (e) => (pointer = stage.pointAt(e.clientX, e.clientY)))
  stage.canvas.addEventListener('pointermove', (e) => pointer && (pointer = stage.pointAt(e.clientX, e.clientY)))
  window.addEventListener('pointerup', () => (pointer = null))
  const real = (): Inputs => {
    const inputs = reader?.read() ?? [{ down: [], sticks: {} }]
    const first = inputs[0]
    if (first && pointer) {
      first.down = [...first.down, 'pointer']
      first.sticks = { ...first.sticks, pointer }
    }
    return inputs
  }

  const playerCount = (): number => Math.max(1, bindings.length)
  let current = setState(newState(game, { players: playerCount(), seed: 1 }))
  let playing = false
  let slot = '1'
  const newGame = (): void => {
    const empty = (['1', '2', '3'] as const).find((s) => !saves.list().some((row) => row.slot === s))
    slot = empty ?? '1'
    current = setState(newState(game, { players: playerCount(), seed: Date.now() & 0x7fffffff || 1 }))
  }
  const hasSave = writable(saves.list().length > 0)
  const savesChanged = writable(0)
  const refreshSaves = (): void => {
    hasSave.set(saves.list().length > 0)
    savesChanged.update((n) => n + 1)
  }
  const notice = writable('')

  // --- sound: the Sound screen's sliders and Mute set the buses ---
  try {
    const audio = createAudio()
    api.gain = (bus) => audio.gain(bus)
    settings.subscribe((all) => {
      audio.setGain('master', all.master / 100)
      audio.setGain('music', all.music / 100)
      audio.setGain('effects', all.effects / 100)
      audio.mute(all.mute)
    })
  } catch {
    // A browser with no Web Audio plays the game without sound.
  }

  // --- what is on the screen ---
  const view = writable<View>({ kind: 'none' })
  const hudValues = writable<string[]>([])
  const width = writable(0)
  const language = writable(settings.get('language'))
  const settingsStore = writable(settings.all())
  const t = writable(words.word)
  settings.subscribe((all) => {
    settingsStore.set(all)
    bindings.splice(0, bindings.length, ...structuredClone(all.bindings))
    if (all.language !== get(language)) {
      language.set(all.language)
      document.documentElement.lang = all.language
      t.set((name, inputs) => words.word(name, inputs))
    }
  })
  let keyboard = false
  const flowMachine = createFlow(flow, { startPlaying: manifest.start === 'play' })
  let failed = false
  let hud: Hud | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  // --- remapping, and the on-screen controls ---
  const capturing = writable<string | null>(null)
  window.addEventListener(
    'keydown',
    (event) => {
      const action = get(capturing)
      if (action === null) return
      event.preventDefault()
      event.stopPropagation()
      if (event.code !== 'Escape' && canTake(event.code))
        settings.set('bindings', bindKey(settings.get('bindings'), 0, action, event.code))
      capturing.set(null)
    },
    { capture: true },
  )
  const onTouch = touchActions(actions)
  const places = () => placesFor(onTouch, settings.get('touch'))
  const touchControls = derived(settingsStore, (all) => {
    const at = placesFor(onTouch, all.touch)
    return onTouch.map((action, index) => ({
      action: action.id,
      label: action.label,
      kind: action.kind,
      place: at[index] ?? { x: 0.5, y: 0.5, size: 1 },
    }))
  })
  const changePlace = (index: number, change: (place: TouchPlace) => TouchPlace): void => {
    const all = [...places()]
    const place = all[index]
    if (!place) return
    all[index] = change(place)
    settings.set('touch', all)
  }
  // Shown at first on a touch screen; hidden by keys or a pad, shown again by a touch.
  const touchShown = writable(globalThis.matchMedia?.('(pointer: coarse)').matches === true)
  window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && touchShown.set(true), { capture: true })
  // The key caps show the pad's buttons once a pad is used on the screens, and the keys again once a key is pressed.
  const usingPad = writable(false)
  window.addEventListener('keydown', () => {
    touchShown.set(false)
    usingPad.set(false)
  })
  const tappable = actions.some((action) => action.canTap === true)

  const host: Host = {
    t,
    settings: settingsStore,
    set: (name, value) => settings.set(name, value),
    send: (event) => sendEvent(event),
    hasSave,
    languages: manifest.languages,
    look,
    stageWidth: width,
    setStageWidth: (w) => width.set(w),
    noteKeyboard: (on = true) => void (keyboard = on),
    settleFocus: () => void (focusDue !== 0 && focusScreen()),
    notice,
    savesChanged,
    saves: (paths) =>
      (['auto', '1', '2', '3'] as const).map((s) => {
        const found = saves.list().find((row) => row.slot === s)
        const read = found ? saves.read(s) : undefined
        const values = read?.ok ? paths.map((path) => readPath(read.value, path)) : []
        return { slot: s, empty: !found, savedAt: found?.savedAt ?? 0, values }
      }),
    controls: derived(settingsStore, (all) =>
      actions.map((action) => {
        const key = all.bindings[0]?.keys[action.id]?.[0]
        const pad = all.bindings[0]?.pad[action.id]?.[0]
        return {
          id: action.id,
          label: action.label,
          kind: action.kind,
          key: key ? keyName(key) : '–',
          pad: pad ? padName(pad) : '–',
          canTap: action.canTap === true,
        }
      }),
    ),
    usingPad,
    capturing,
    capture: (action) => capturing.set(action),
    tapping: derived(settingsStore, (all) => tappable && (all.bindings[0]?.tap.length ?? 0) > 0),
    setTapping: (on) => settings.set('bindings', setTap(settings.get('bindings'), actions, on)),
    touchControls,
    touchPick: writable(0),
    moveTouch: (index, x, y) => changePlace(index, (place) => moved(place, x, y)),
    resizeTouch: (index, by) => changePlace(index, (place) => resized(place, by)),
    resetTouch: () => settings.set('touch', []),
    touchInput: (action, value) => reader?.touch(action, value),
    credits: () => ofKind<Credits>('credits')[0],
    assetUrl: (id) => manifest.assets.find((asset) => asset.id === id)?.path,
  }
  const shell = mount(Shell, {
    target: box,
    props: {
      host,
      view,
      get hud() {
        return hud
      },
      hudValues,
      asking: (word: string) => questionScreen(word, words.has),
      players,
      touchShown,
      stats: frameStats,
    },
  })

  // A save file the player brings in from the device.
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'application/json,.json'
  picker.hidden = true
  box.append(picker)
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    const into = importSlot(host.saves([]))
    const done = saves.importInto(into, await file.text())
    refreshSaves()
    notice.set(words.word(done.ok ? 'saveBroughtIn' : 'saveNotRead'))
  })
  /** Saves a copy of the newest save to the device, as a plain JSON file. */
  function exportNewest(): void {
    const newest = saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]
    if (!newest) return notice.set(words.word('nothingSaved'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([saves.exportSlot(newest.slot)], { type: 'application/json' }))
    link.download = exportName(manifest.id, newest.slot, newest.savedAt)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    notice.set(words.word('copySaved'))
  }

  function show(): void {
    clearTimeout(timer)
    notice.set('')
    capturing.set(null)
    if (failed) {
      setPlace('error')
      view.set({ kind: 'screen', screen: somethingWentWrong })
    } else {
      const here = flowMachine.place()
      setPlace(here.at)
      if (here.hud !== undefined) {
        hud = huds.get(here.hud)
        playing = true
        view.set({ kind: 'play' })
      } else {
        playing = false
        if (here.asking !== undefined) view.set({ kind: 'ask', word: here.asking })
        else view.set({ kind: 'screen', screen: screens.get(here.screen ?? '') as Screen })
        if (here.after !== undefined && here.asking === undefined)
          timer = setTimeout(() => sendEvent('timeout'), here.after)
      }
    }
    // A screen takes focus for a keyboard, never for a finger: its first button, key cap or step, in order. It is
    // given on the next frame, not now: the key that opened the screen is still being handled, and focus moved now
    // would let that same key press the new screen's first button too.
    cancelAnimationFrame(focusDue)
    focusDue = keyboard && !playing ? requestAnimationFrame(focusScreen) : 0
  }

  // The focus the newest screen still waits for (a dirty flag): the next key or pad press settles it before it acts,
  // so a key that comes before that frame moves on from the screen's first part instead of being undone by it.
  let focusDue = 0
  function focusScreen(): void {
    cancelAnimationFrame(focusDue)
    focusDue = 0
    flushSync()
    root
      .querySelector<HTMLElement>('button.item, button.key, button.step:not([disabled]), .splash')
      ?.focus({ preventScroll: true })
  }

  // The autosave slot is written with the player's own slot on pause (a hidden page pauses), never after a win or lose.
  const saveHere = (): void => {
    if (current.outcome === null) {
      saves.write(slot, current as State<unknown>)
      if (slot !== 'auto') saves.write('auto', current as State<unknown>)
    }
    refreshSaves()
  }
  const loadSlot = (which: string): boolean => {
    const read = saves.read(which)
    if (!read.ok) return false
    slot = which
    current = setState(read.value as State<G>)
    api.loaded = hashState(current as State<unknown>)
    flowMachine.play()
    return true
  }

  function sendEvent(event: string): void {
    if (failed) {
      if (event === 'retry') {
        failed = false
        newGame()
        flowMachine.play()
        loop.resume()
      } else if (event === 'main-menu') {
        failed = false
        flowMachine.to('menu')
        loop.resume()
      } else return
      return show()
    }
    if (event === 'export-save') return exportNewest()
    if (event === 'import-save') return picker.click()
    if (event.startsWith('slot-')) {
      const which = event.slice(5)
      if (!loadSlot(which)) {
        slot = which
        newGame()
        slot = which
        flowMachine.play()
      }
      return show()
    }
    if (event === 'continue' && !flowMachine.handles('continue')) {
      const newest = saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]
      if (newest && loadSlot(newest.slot)) show()
      return
    }
    const before = flowMachine.place()
    if (!flowMachine.send(event)) return
    const after = flowMachine.place()
    if (after.hud !== undefined && before.hud === undefined && (event === 'new-game' || event === 'retry')) newGame()
    if (before.hud !== undefined && after.hud === undefined && event === 'pause') saveHere()
    show()
  }
  setSend(sendEvent)

  // --- the loop: only the game stops when it fails; the screens above keep working ---
  const loop = startLoop({
    step(): void {
      if (!playing) return
      const begun = performance.now()
      current = setState(step(game, current, feed.next(real)))
      stage.timeUpdate(performance.now() - begun)
      if (current.outcome !== null) sendEvent(current.outcome)
    },
    draw(): void {
      stage.draw(game, current)
      padFrame()
      if (playing) {
        const next = (hud?.items ?? []).map((item) => readPath(current, item.shows))
        if (next.join('\u0000') !== get(hudValues).join('\u0000')) hudValues.set(next)
      }
      api.ready = true
    },
    onError(error: unknown): void {
      console.error(error)
      failed = true
      show()
    },
  })
  // --- the pad on the screens, and a pad that goes away in play ---
  const pads = createPadReader(() => Array.from(navigator.getGamepads?.() ?? []))
  const gone = new Set<number>()
  function padFrame(): void {
    const { commands, button } = pads.poll()
    const action = get(capturing)
    if (action !== null && button !== undefined && button !== 9) {
      if (button !== 1) settings.set('bindings', bindPad(settings.get('bindings'), 0, action, `button:${button}`))
      capturing.set(null)
    } else for (const command of commands) shell.padPress(command)
    if (commands.length > 0) {
      touchShown.set(false)
      usingPad.set(true)
    }
    if (!playing || !reader) return
    if (reader.lastUsed() === 'pad') touchShown.set(false)
    const missing = reader.padsMissing()
    for (const player of gone) if (!missing.includes(player)) gone.delete(player)
    const fresh = missing.find((player) => !gone.has(player))
    if (fresh === undefined) return
    gone.add(fresh)
    sendEvent('pause')
    notice.set(words.word('padGone', { player: words.word('player', { number: fresh + 1 }) }))
  }

  // A hidden page stops the loop and, in play, pauses the game; coming back never runs a burst of missed ticks.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loop.pause()
      if (playing) sendEvent('pause')
    } else if (!failed) loop.resume()
  })

  if (manifest.start === 'play') newGame()
  show()
}
