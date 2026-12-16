import { flushSync } from 'svelte'
import { atom } from 'nanostores'
import type { Events } from '../bus/bus.ts'
import { somethingWentWrong } from '../error/error.ts'
import { type createFlow, nextEpisodeName } from '../flow/flow.ts'
import { createTimedScreen, takesFocus } from '../flow/timed.ts'
import { reveal } from '../fold/drop.ts'
import type { Hud, Screen } from '../formats/formats.ts'
import type { Dialog } from '../parts/parts.ts'
import type { View } from '../host/host.ts'
import { readPath } from '../hud/read-path.ts'
import { type Session, debugShowing } from '../play/session.ts'
import type { PadCommand, createPadReader } from '../remap/pad.ts'
import type { Viewer } from '../replay/viewer.ts'
import { createPlaces } from './places.ts'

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
  /** A screen the shell makes itself when it shows (the next-episode screen), or undefined for the game's own. */
  madeScreen?(name: string): Screen | undefined
  huds: Map<string, Hud>
  session: Session
  events: Events
  root: HTMLElement
  files: { copyNewest(): void; bringIn(): void }
  capture: {
    capturing: { get(): string | null; set(action: string | null): void }
    padButton(button: number | undefined): boolean
  }
  pads: ReturnType<typeof createPadReader>
  touch: { shown: { set(on: boolean): void } }
  padGone(player: number): string
  /** True while the device in use is a touch screen: a screen that opens by itself then takes no focus. */
  touchScreen(): boolean
  setPlace(name: string): void
  /** Told after each frame is drawn. */
  drawn(): void
  /** Asks a question in the shell's own dialog; the answer is the id of the button pressed. */
  ask(dialog: Dialog): Promise<string>
  /** Answers the dialog showing now, as its button would. */
  answer(id: string): void
  /** A word by its message name, in the language now chosen. */
  word(name: string, inputs?: Record<string, unknown>): string
  /** On a device with a mouse, play pauses when the window is left; false when the page file turns it off. */
  pauseWhenAway?: boolean
  /** The replay's viewer, which `watch-replay` opens over the screen that asked. */
  viewer: Viewer
  /** How fast game time runs now (`speedOf`). */
  speed(): number
}) {
  const { flow, session, events } = options
  const view = atom<View>({ kind: 'none' })
  const hudValues = atom<string[]>([])
  const notice = atom('')
  let hud: Hud | undefined
  let playing = false
  let failed = false
  let keyboard = false
  const timed = createTimedScreen()
  // True while the screen that opens is the one a timeout opened.
  let byTime = false
  let padPress: (command: PadCommand) => void = nothing
  let padScroll: (pixels: number) => void = nothing
  let loop: { pause(): void; resume(): void } | undefined
  let hudSets = 0
  const places = createPlaces()
  // The part the next screen's focus goes to: the one kept for it when Back brought the player there, else its first.
  let comeBackTo = 0

  /** Reads what the HUD shows from the state, and sets its values only when one of them changed. */
  function refreshHud(): void {
    if (!playing && view.get().kind !== 'replay') return
    const next = (hud?.items ?? []).map((item) => readPath(session.state(), item.shows))
    if (next.join('\u0000') === hudValues.get().join('\u0000')) return
    hudSets += 1
    hudValues.set(next)
  }

  function show(): void {
    timed.stop()
    options.pads.rest()
    notice.set('')
    options.capture.capturing.set(null)
    if (failed) {
      options.setPlace('error')
      view.set({ kind: 'screen', screen: somethingWentWrong })
    } else {
      const here = flow.place()
      options.setPlace(here.at)
      events.emit('screen', { name: here.at })
      if (here.play) {
        // A HUD is optional: with none, nothing is drawn over the game.
        hud = here.hud === undefined ? undefined : options.huds.get(here.hud)
        // A key tapped on a menu is the menu's: what came and went before play begins is dropped here, as play begins,
        // so the game's first tick does not see it. A key or pad button pressed on the menu and still held is a button
        // only once let go and pressed again; a stick takes it at once, and a key held since play stays held.
        if (!playing) session.reader?.forget()
        places.forget()
        playing = true
        view.set({ kind: 'play' })
      } else {
        playing = false
        if (here.asking !== undefined) view.set({ kind: 'ask', word: here.asking })
        else view.set({ kind: 'screen', screen: screenOf(here.screen ?? '') })
        if (here.asking === undefined)
          timed.start(here, () => {
            byTime = true
            send('timeout')
            byTime = false
          })
      }
    }
    // A screen takes focus for a keyboard (or, opened by time, for a device that is not a touch screen), never for a
    // finger: its first button, key cap or step, in order. It is
    // given on the next frame, not now: the key that opened the screen is still being handled, and focus moved now
    // would let that same key press the new screen's first button too.
    cancelAnimationFrame(focusDue)
    const focuses = takesFocus({ keyboard, byTime, touchScreen: options.touchScreen() })
    focusDue = focuses && !playing ? requestAnimationFrame(focusScreen) : 0
    if (focusDue === 0) comeBackTo = 0
  }

  /** The one place a screen is chosen: one the shell makes now, else the game's file of that name. */
  const screenOf = (name: string): Screen => options.madeScreen?.(name) ?? (options.screens.get(name) as Screen)

  // The focus the newest screen still waits for (a dirty flag): the next key or pad press settles it before it acts,
  // so a key that comes before that frame moves on from the screen's first part instead of being undone by it.
  let focusDue = 0
  function focusScreen(): void {
    cancelAnimationFrame(focusDue)
    focusDue = 0
    flushSync()
    const kept = comeBackTo > 0 ? (viewButtons()[comeBackTo] as HTMLButtonElement | undefined) : undefined
    comeBackTo = 0
    // A part given back low in a long list is scrolled clear of the list's fade, as an arrow press would.
    if (kept && !kept.disabled) return (kept.focus({ preventScroll: true }), reveal(kept))
    options.root
      .querySelector<HTMLElement>('button.item:enabled, button.key:enabled, button.step:enabled, .splash')
      ?.focus({ preventScroll: true })
  }

  // A part can go away while its screen stays ("Bring in a save" once a save is there). If it had the focus, the
  // screen's first part takes it on the next frame, for keys and pad only, so the focus is never lost.
  session.hasSave.listen(() => {
    if (!keyboard || playing) return
    requestAnimationFrame(() => {
      // A focused part that went away leaves the focus on the page itself.
      const lost = document.activeElement === null || document.activeElement === document.body
      if (!playing && focusDue === 0 && lost) focusScreen()
    })
  })

  /** Loads a slot and plays it; false when it cannot. A save that is there but cannot be read says why. */
  const load = async (which: string): Promise<boolean> => {
    const read = await session.load(which)
    if (read.ok) {
      flow.play()
      return true
    }
    const [why] = read.problems
    if (why && session.holds(which)) notice.set(`${why.message} ${why.fix}`)
    return false
  }

  const saveName = (slot: string): string =>
    slot === 'auto' ? options.word('autosave') : options.word('slot', { number: slot })
  // The shell's own question showing now, if any: `ask-yes` and `ask-no` answer it at once, as they answer a flow's.
  let asked: (() => void) | undefined
  const viewButtons = (): HTMLElement[] => [...options.root.querySelectorAll<HTMLElement>('.view button')]
  /** Asks first, in the shell's dialog; `go` runs only on the answer that goes on. "Keep it" is the main, safe one. */
  function askFirst(title: string, body: string, keep: string, yes: string, go: () => void): void {
    const buttons = [
      { id: 'keep', label: keep, main: true },
      { id: 'yes', label: yes },
    ]
    const at = viewButtons().indexOf(document.activeElement as HTMLElement)
    asked = go
    void options.ask({ title, body, buttons, safe: 'keep' }).then((answer) => {
      // A "no" gives the focus back to the part that asked, once its screen is drawn again under no dialog.
      if (answer !== 'yes') requestAnimationFrame(() => (flushSync(), viewButtons()[at]?.focus()))
      if (asked !== go) return
      asked = undefined
      if (answer === 'yes') go()
    })
  }
  /** Answers the shell's own question from an event; false when none is showing. */
  function answerAsked(event: string): boolean {
    const go = asked
    if (!go || (event !== 'ask-yes' && event !== 'ask-no')) return false
    asked = undefined
    options.answer(event === 'ask-yes' ? 'yes' : 'keep')
    if (event === 'ask-yes') go()
    return true
  }
  /** Play since the last save would be lost: a game is under way, not won or lost, and a step ran since it saved. */
  const unsaved = (): boolean => !session.playSaved.get() && session.state().outcome === null
  const cannotSave = (): void => notice.set(options.word('cannotKeepSaves'))
  /** Saves into one of Save 1 to 3 by the player's hand; says so when the device cannot keep it. */
  function saveInto(which: string): boolean {
    const kept = session.saveInto(which)
    if (!kept) cannotSave()
    return kept
  }

  /** The saves list's own events: load a slot, save into one, delete one. True when the event was one of them. */
  function savesEvent(event: string): boolean {
    const [, kind, which = ''] = /^(slot|save-slot|delete-slot)-(.+)$/.exec(event) ?? []
    const named = (word: string): string => options.word(word, { save: saveName(which) })
    if (kind === 'slot') {
      const play = (): void => void load(which).then((ok) => ok && show())
      if (session.holds(which) && unsaved()) askFirst(named('askLoad'), 'notSavedBody', 'keepPlaying', 'load', play)
      else play()
    } else if (kind === 'save-slot') {
      if (!session.holds(which)) saveInto(which)
      // A save from a newer version of the game is never written over: its card cannot be pressed.
      else if (session.reads(which))
        askFirst(named('askSaveOver'), 'askSaveOverBody', 'keepIt', 'saveOverIt', () => saveInto(which))
    } else if (kind === 'delete-slot') {
      // Then the focus lands on the nearest card that can be pressed, below first, else on the screen's first part.
      const rows = [...options.root.querySelectorAll('.save-row')]
      const at = Math.max(0, rows.findIndex((row) => row.contains(document.activeElement)) as number)
      if (session.holds(which))
        askFirst(named('askDelete'), 'askDeleteBody', 'keepIt', 'delete', () => {
          session.remove(which)
          requestAnimationFrame(() => {
            flushSync()
            const left = [...options.root.querySelectorAll('.save-row button.item')] as HTMLButtonElement[]
            const next = [...left.slice(at), ...left.slice(0, at).toReversed()].find((button) => !button.disabled)
            void (next ? next.focus() : focusScreen())
          })
        })
    } else return false
    return true
  }

  /** Main menu while play is not saved: asks first, then leaves, answering the flow's own question if it has one. */
  function leave(): void {
    askFirst(options.word('askLeave'), 'notSavedBody', 'keepPlaying', 'leave', () => {
      if (!flow.send('main-menu')) return
      if (flow.place().asking !== undefined) flow.send('ask-yes')
      session.forget()
      show()
    })
  }

  function onFailed(event: string): void {
    if (event === 'retry') {
      failed = false
      session.retry()
      flow.play()
      loop?.resume()
    } else if (event === 'main-menu') {
      failed = false
      flow.to('menu')
      loop?.resume()
    } else return
    show()
  }

  // The screen's part that opened the replay: the focus goes back to it when the replay closes.
  let replayFrom = -1
  /** Shows the kept round over the screen that asked; the flow stays where it is and hears nothing from it. */
  function watchReplay(): void {
    const port = session.replay()
    if (!port) return
    replayFrom = viewButtons().indexOf(document.activeElement as HTMLElement)
    timed.stop()
    view.set({ kind: 'replay' })
    options.viewer.open(port)
  }
  /** The viewer closed it: the game is back at the round's end, and the screen that opened it shows again. */
  function replayClosed(): void {
    comeBackTo = Math.max(0, replayFrom)
    show()
  }

  function send(event: string): void {
    if (failed) return onFailed(event)
    if (view.get().kind === 'replay') return
    if (event === 'watch-replay' && !flow.handles('watch-replay')) return watchReplay()
    if (answerAsked(event)) return
    // A splash that holds its skip takes none until its time.
    if (event === 'skip' && !timed.canSkip.get()) return
    if (event === 'export-save') return options.files.copyNewest()
    if (event === 'import-save') return options.files.bringIn()
    if (savesEvent(event)) return
    if (event === 'main-menu' && unsaved() && !flow.place().play && flow.handles('main-menu')) return leave()
    if (event === 'continue' && !flow.handles('continue')) {
      const newest = session.newestSave()
      return void (newest && load(newest).then((ok) => ok && show()))
    }
    // Only on the next-episode screen is `next-episode` the shell's; a game may use the name for its own button elsewhere.
    if (event === 'next-episode' && flow.place().screen === nextEpisodeName && !session.canPlayNext()) return
    const before = flow.place()
    const leftAt = viewButtons().indexOf(document.activeElement as HTMLElement)
    if (!flow.send(event)) return
    const after = flow.place()
    if (after.at !== before.at && !before.play) places.leave(before.at, leftAt)
    if (after.at !== before.at) comeBackTo = places.arrive(after.at, event === 'back')
    const starts = after.play && !before.play
    if (starts && event === 'new-game') session.newGame()
    if (starts && event === 'retry') session.retry()
    // Play shows once the next episode has begun (its files read), as Continue does.
    if (starts && event === 'next-episode') return void session.nextEpisode().then(show)
    // Play left on purpose is gone: loading another save then asks nothing.
    if (!after.play && (event === 'main-menu' || (event === 'ask-yes' && before.asking !== undefined))) session.forget()
    if (event === 'pause' || event === 'resume' || event === 'win' || event === 'lose') events.emit(event)
    show()
    // Pausing saves nothing; an autosave that failed since is said here, where the player can act on it.
    if (before.play && !after.play && event === 'pause' && session.cannotKeep.get()) cannotSave()
  }
  events.on('send', send)
  // With a mouse, play pauses when the window is left (a click on another window), saving nothing; it never resumes
  // by itself. Never on a touch screen, even one a mouse is used on (a hidden page already pauses there), and not
  // while the `?debug` window is open.
  const hasTouch = 'ontouchstart' in window || globalThis.navigator.maxTouchPoints > 0
  window.addEventListener('blur', () => {
    if (options.pauseWhenAway !== false && playing && !failed && !hasTouch && !debugShowing()) send('pause')
  })

  // The pad on the screens, and a pad that goes away in play.
  const gone = new Set<number>()
  function padFrame(): void {
    // In play a held direction is the game's: the screens' repeat waits from the moment play stops.
    if (playing) options.pads.rest()
    const { commands, button } = options.pads.poll()
    if (!options.capture.padButton(button)) {
      // A press goes to what had the focus as the frame began, before any step; once it starts an action waiting for
      // its new input, the rest of the frame belongs to the wait, not to the screen.
      const ordered = [...commands.filter((one) => one === 'press'), ...commands.filter((one) => one !== 'press')]
      for (const command of ordered) {
        padPress(command)
        if (options.capture.capturing.get() !== null) break
      }
    }
    // The right stick scrolls a long list on the screens; in play it is the game's.
    const pixels = options.pads.scroll()
    if (pixels !== 0 && !playing) padScroll(pixels)
    if (commands.length > 0) options.touch.shown.set(false)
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
    /** False while the screen showing holds its skip (`skipAfter`). */
    canSkip: timed.canSkip,
    hud: (): Hud | undefined => hud,
    show,
    noteKeyboard: (on = true): void => void (keyboard = on),
    settleFocus: (): void => void (focusDue !== 0 && focusScreen()),
    /** The screens' own pad handling, once they are mounted. */
    setPadPress: (press: (command: PadCommand) => void): void => void (padPress = press),
    /** The screens' own right-stick scrolling, once they are mounted. */
    setPadScroll: (scroll: (pixels: number) => void): void => void (padScroll = scroll),
    /** How many times the HUD's values were set: only when one of them changed. */
    hudSets: (): number => hudSets,
    /** How many steps of the flow Back would undo (a question counts, and so does a replay). */
    depth: (): number => flow.depth() + Number(view.get().kind === 'replay'),
    replayClosed,
    /** Starts the game's loop; the game steps only while the player is playing. */
    run(): { pause(): void; resume(): void } {
      // The HUD hears the game's store (Observer): a `setKey` on a value it shows is on it at once.
      session.state().store.listen(() => {
        if ((hud?.items ?? []).some((item) => item.shows.startsWith('game.'))) refreshHud()
      })
      loop = session.start({
        playing: () => playing,
        replay: () => void (view.get().kind === 'replay' && options.viewer.step()),
        speed: options.speed,
        ended: (outcome) => send(outcome),
        drawn(): void {
          options.drawn()
          padFrame()
          // Once per drawn frame as well: a value written in place (no listener hears it) and paths outside `game.`.
          refreshHud()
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
    saveInto,
    /**
     * A hidden page stops the loop and, in play, autosaves and pauses the game (a phone may close it without asking);
     * coming back never runs a burst of missed ticks.
     */
    hidden(isHidden: boolean): void {
      if (isHidden) {
        loop?.pause()
        // A replay left playing waits, paused where it was, for the person to come back.
        if (view.get().kind === 'replay' && options.viewer.mode.get() === 'playing')
          options.viewer.command('play-or-pause')
        if (playing && !failed) session.save()
        if (playing) send('pause')
      } else if (!failed) loop?.resume()
    },
  }
}
