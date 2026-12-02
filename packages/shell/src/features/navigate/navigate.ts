import { flushSync } from 'svelte'
import { atom } from 'nanostores'
import type { Events } from '../bus/bus.ts'
import { somethingWentWrong } from '../error/error.ts'
import type { createFlow } from '../flow/flow.ts'
import type { Hud, Screen } from '../formats/formats.ts'
import type { View } from '../host/host.ts'
import { readPath } from '../hud/read-path.ts'
import type { Session } from '../play/session.ts'
import type { PadCommand, createPadReader } from '../remap/pad.ts'

// Until the screens hand over what a pad press does, a press does nothing.
const nothing = (): void => {}

/**
 * Where the player is, and what happens on each event (State, with the flow file as the machine): the view the
 * screens draw, the game playing or not, saves on pause, the error screen when the game's code fails, and the pad on
 * the screens. Events come in on the game's bus as `send`; what happened goes out on it.
 */
export function createNavigator(options: {
  flow: ReturnType<typeof createFlow>
  screens: Map<string, Screen>
  huds: Map<string, Hud>
  session: Session
  events: Events
  root: HTMLElement
  files: { copyNewest(): void; bringIn(): void }
  capture: { capturing: { set(action: string | null): void }; padButton(button: number | undefined): boolean }
  pads: ReturnType<typeof createPadReader>
  touch: { shown: { set(on: boolean): void }; usingPad: { set(on: boolean): void } }
  padGone(player: number): string
  setPlace(name: string): void
  /** Told after each frame is drawn. */
  drawn(): void
}) {
  const { flow, session, events } = options
  const view = atom<View>({ kind: 'none' })
  const hudValues = atom<string[]>([])
  const notice = atom('')
  let hud: Hud | undefined
  let playing = false
  let failed = false
  let keyboard = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let padPress: (command: PadCommand) => void = nothing
  let loop: { pause(): void; resume(): void } | undefined

  function show(): void {
    clearTimeout(timer)
    notice.set('')
    options.capture.capturing.set(null)
    if (failed) {
      options.setPlace('error')
      view.set({ kind: 'screen', screen: somethingWentWrong })
    } else {
      const here = flow.place()
      options.setPlace(here.at)
      events.emit('screen', { name: here.at })
      if (here.hud !== undefined) {
        hud = options.huds.get(here.hud)
        playing = true
        view.set({ kind: 'play' })
      } else {
        playing = false
        if (here.asking !== undefined) view.set({ kind: 'ask', word: here.asking })
        else view.set({ kind: 'screen', screen: options.screens.get(here.screen ?? '') as Screen })
        if (here.after !== undefined && here.asking === undefined) timer = setTimeout(() => send('timeout'), here.after)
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
    options.root
      .querySelector<HTMLElement>('button.item, button.key, button.step:not([disabled]), .splash')
      ?.focus({ preventScroll: true })
  }

  /** Loads a slot and plays it; false when there is nothing there that can be read. */
  const load = (which: string): boolean => {
    if (!session.load(which)) return false
    flow.play()
    return true
  }

  function onFailed(event: string): void {
    if (event === 'retry') {
      failed = false
      session.newGame()
      flow.play()
      loop?.resume()
    } else if (event === 'main-menu') {
      failed = false
      flow.to('menu')
      loop?.resume()
    } else return
    show()
  }

  function send(event: string): void {
    if (failed) return onFailed(event)
    if (event === 'export-save') return options.files.copyNewest()
    if (event === 'import-save') return options.files.bringIn()
    if (event.startsWith('slot-')) {
      const which = event.slice(5)
      if (!load(which)) {
        session.newGame()
        session.setSlot(which)
        flow.play()
      }
      return show()
    }
    if (event === 'continue' && !flow.handles('continue')) {
      const newest = session.newestSave()
      if (newest && load(newest)) show()
      return
    }
    const before = flow.place()
    if (!flow.send(event)) return
    const after = flow.place()
    if (after.hud !== undefined && before.hud === undefined && (event === 'new-game' || event === 'retry'))
      session.newGame()
    if (before.hud !== undefined && after.hud === undefined && event === 'pause') session.save()
    if (event === 'pause' || event === 'resume' || event === 'win' || event === 'lose') events.emit(event)
    show()
  }
  events.on('send', send)

  // The pad on the screens, and a pad that goes away in play.
  const gone = new Set<number>()
  function padFrame(): void {
    const { commands, button } = options.pads.poll()
    if (!options.capture.padButton(button)) for (const command of commands) padPress(command)
    if (commands.length > 0) {
      options.touch.shown.set(false)
      options.touch.usingPad.set(true)
    }
    const reader = session.reader
    if (!playing || !reader) return
    if (reader.lastUsed() === 'pad') options.touch.shown.set(false)
    const missing = reader.padsMissing()
    for (const player of gone) if (!missing.includes(player)) gone.delete(player)
    const fresh = missing.find((player) => !gone.has(player))
    if (fresh === undefined) return
    gone.add(fresh)
    events.emit('padLost', { player: fresh })
    send('pause')
    notice.set(options.padGone(fresh))
  }

  return {
    view,
    hudValues,
    notice,
    hud: (): Hud | undefined => hud,
    show,
    noteKeyboard: (on = true): void => void (keyboard = on),
    settleFocus: (): void => void (focusDue !== 0 && focusScreen()),
    /** The screens' own pad handling, once they are mounted. */
    setPadPress: (press: (command: PadCommand) => void): void => void (padPress = press),
    /** Starts the game's loop; the game steps only while the player is playing. */
    run(): { pause(): void; resume(): void } {
      loop = session.start({
        playing: () => playing,
        ended: (outcome) => send(outcome),
        drawn(): void {
          options.drawn()
          padFrame()
          if (!playing) return
          const next = (hud?.items ?? []).map((item) => readPath(session.state(), item.shows))
          if (next.join('\u0000') !== hudValues.get().join('\u0000')) hudValues.set(next)
        },
        failed(error): void {
          console.error(error)
          failed = true
          show()
        },
      })
      return loop
    },
    /** An error from anywhere on the page (not the game's loop): the error screen, and the game stops stepping. */
    fail(): void {
      failed = true
      playing = false
      show()
    },
    /** A hidden page stops the loop and, in play, pauses the game; coming back never runs a burst of missed ticks. */
    hidden(isHidden: boolean): void {
      if (isHidden) {
        loop?.pause()
        if (playing) send('pause')
      } else if (!failed) loop?.resume()
    },
  }
}
