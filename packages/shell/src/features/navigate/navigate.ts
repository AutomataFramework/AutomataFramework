import { roomNavigation } from '../room-navigation/navigation.ts'
import { type NavigationOptions, navigationCount } from '../navigation-options/options.ts'
import { flushSync } from 'svelte'
import { atom } from 'nanostores'
import { createAskFirst, earlierQuestion, viewButtons as buttonsIn } from '../ask-first/ask-first.ts'
import { somethingWentWrong } from '../error/error.ts'
import { nextEpisodeName } from '../flow/flow.ts'
import { createTimedScreen, takesFocus } from '../flow/timed.ts'
import type { Hud, Screen } from '../formats/formats.ts'
import type { View } from '../host/host.ts'
import { readsGame, valuesOf } from '../hud-values/read-path.ts'
import { debugShowing } from '../play/session.ts'
import type { PadCommand } from '../remap/pad.ts'

import { focusDrawnScreen } from '../screen-focus/screen-focus.ts'
import { createPlaces } from '../screen-focus/places.ts'

// Until the screens hand over what a pad press does, a press does nothing.
const nothing = (): void => {}

/**
 * Where the player is, and what happens on each event (State, with the flow file as the machine): the view the
 * screens draw, the game playing or not, saves on pause, the error screen when the game's code fails, and the pad on
 * the screens. Events come in on the game's bus as `send`; what happened goes out on it.
 */
export function createNavigator(options: NavigationOptions) {
  const { flow, session, events, local } = options
  const view = atom<View>({ kind: 'none' })
  const hudValues = atom<string[]>([])
  const notice = atom('')
  const hud = atom<Hud | undefined>(undefined)
  const count = navigationCount(options, view)
  let playing = false
  const gameKeys = () => playing && !options.game.open.get()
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
  const rooms = roomNavigation(options, show)
  // The part the next screen's focus goes to: the one kept for it when Back brought the player there, else its first.
  let comeBackTo = 0

  /** Reads what the HUD shows from the state, and sets its values only when one of them changed. */
  function refreshHud(): void {
    if (!playing && view.get().kind !== 'replay') return
    const next = valuesOf(hud.get()?.items ?? [], session.state())
    if (next.join('\u0000') === hudValues.get().join('\u0000')) return
    hudSets += 1
    hudValues.set(next)
  }

  function showJoin() {
    view.set({ kind: 'screen', screen: { format: 1, id: 'join', kind: 'screen', items: [] } })
  }
  function show(message = ''): void {
    if (failed || !flow.place().play) count.stop()
    timed.stop()
    options.pads.rest()
    notice.set(message)
    options.capture.capturing.set(null)
    if (failed) {
      options.setPlace('error')
      view.set({ kind: 'screen', screen: somethingWentWrong })
    } else {
      const here = flow.place()
      options.setPlace(here.at)
      events.emit('screen', { name: here.at })
      const panel = rooms.screen()
      if (panel) {
        playing = false
        view.set({ kind: 'screen', screen: panel })
      } else if (here.play) {
        // A HUD is optional: with none, nothing is drawn over the game.
        hud.set(here.hud === undefined ? undefined : options.huds.get(here.hud))
        // A key tapped on a menu is the menu's: what came and went before play begins is dropped here, as play begins,
        // so the game's first tick does not see it. A key or pad button pressed on the menu and still held is a button
        // only once let go and pressed again; a stick takes it at once, and a key held since play stays held.
        if (!playing) session.reader?.forget()
        places.forget()
        playing = true
        // Mount temporary bars with the initial share, before the first change of the round.
        refreshHud()
        view.set({ kind: 'play' })
        // Unmount now so returning to the same HUD in this task mounts and measures it again.
        if (!hud.get()) flushSync()
      } else {
        playing = false
        if (here.asking !== undefined) view.set({ kind: 'ask', word: here.asking })
        else if (local && here.screen === 'join') {
          local.open('new')
          showJoin()
        } else view.set({ kind: 'screen', screen: screenOf(here.screen ?? ''), paused: flow.handles('resume') })
        if (here.asking === undefined)
          timed.start(here, () => {
            byTime = true
            send('timeout')
            byTime = false
          })
      }
    }
    local?.setPlaying(playing && !failed)
    session.reader?.inPlay(gameKeys() && !failed)
    cancelAnimationFrame(focusDue)
    focusAtOpen = document.activeElement
    const focuses = takesFocus({ keyboard, byTime, touchScreen: options.touchScreen() })
    focusDue = focuses && !playing ? requestAnimationFrame(focusScreen) : 0
    if (focusDue === 0) comeBackTo = 0
  }

  /** The one place a screen is chosen: one the shell makes now, else the game's file of that name. */
  const screenOf = (name: string): Screen => options.madeScreen?.(name) ?? (options.screens.get(name) as Screen)

  // The focus the newest screen still waits for (a dirty flag): the next key or pad press settles it before it acts,
  // so a key that comes before that frame moves on from the screen's first part instead of being undone by it.
  let focusDue = 0
  let focusAtOpen: Element | null = null
  function focusScreen(): void {
    cancelAnimationFrame(focusDue)
    focusDue = 0
    flushSync()
    focusDrawnScreen(options.root, focusAtOpen, comeBackTo)
    comeBackTo = 0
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
    if (session.holds(which)) tell(read.problems)
    return false
  }
  const tell = ([why]: { message: string; fix: string }[]): void =>
    void (why && notice.set(`${why.message} ${why.fix}`))

  const saveName = (slot: string): string =>
    slot === 'auto' ? options.word('autosave') : options.word('slot', { number: slot })
  const viewButtons = (): HTMLElement[] => buttonsIn(options.root)
  const { askFirst, answerAsked } = createAskFirst(options)
  /** Play since the last save would be lost: a game is under way, not won or lost, and a step ran since it saved. */
  const unsaved = (): boolean => !session.playSaved.get() && session.state().outcome === null
  const cannotSave = (): void => notice.set(options.word('cannotKeepSaves'))
  /** Saves into one of Save 1 to 3 by the player's hand; says so when the device cannot keep it. */
  function saveInto(which: string): boolean {
    const kept = session.saveInto(which)
    if (!kept) cannotSave()
    return kept
  }

  /**
   * Plays a slot. A damaged one with the save before it kept asks first, in its own words, and on "Load the earlier
   * save" puts that save back and plays it; "Not now" changes nothing. The question comes before any file is read.
   */
  function play(which: string): void {
    const go = (): void => {
      if (!local) return void load(which).then((ok) => ok && show())
      local.open('load', which, options.saves.aboutOf(which).seats)
      showJoin()
    }
    const earlier = options.saves.earlierOf(which)
    if (!earlier) return go()
    askFirst(
      earlierQuestion(options.word, () => saveName(which), earlier.savedAt),
      () => {
        const back = options.saves.restoreEarlier(which)
        session.refreshSaves()
        return back.ok ? go() : tell(back.problems)
      },
    )
  }

  /** The saves list's own events: load a slot, save into one, delete one. True when the event was one of them. */
  function savesEvent(event: string): boolean {
    const [, kind, which = ''] = /^(slot|save-slot|delete-slot)-(.+)$/.exec(event) ?? []
    const named = (word: string): string => options.word(word, { save: saveName(which) })
    if (kind === 'slot') {
      if (session.holds(which) && unsaved())
        askFirst({ title: named('askLoad'), body: 'notSavedBody', keep: 'keepPlaying', yes: 'load' }, () => play(which))
      else play(which)
    } else if (kind === 'save-slot') {
      if (!session.holds(which)) saveInto(which)
      // A save from a newer version of the game is never written over: its card cannot be pressed. A damaged one may be.
      else if (options.saves.stateOf(which) !== 'newer')
        askFirst({ title: named('askSaveOver'), body: 'askSaveOverBody', keep: 'keepIt', yes: 'saveOverIt' }, () =>
          saveInto(which),
        )
    } else if (kind === 'delete-slot') {
      // Then the focus lands on the nearest card that can be pressed, below first, else on the screen's first part.
      const rows = [...options.root.querySelectorAll('.save-row')]
      const at = Math.max(0, rows.findIndex((row) => row.contains(document.activeElement)) as number)
      if (session.holds(which))
        askFirst({ title: named('askDelete'), body: 'askDeleteBody', keep: 'keepIt', yes: 'delete' }, () => {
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
    askFirst({ title: options.word('askLeave'), body: 'notSavedBody', keep: 'keepPlaying', yes: 'leave' }, () => {
      if (!flow.send('main-menu')) return
      if (flow.place().asking !== undefined) flow.send('ask-yes')
      session.forget()
      show()
    })
  }

  function onFailed(event: string): void {
    if (event !== 'retry' && event !== 'main-menu') return
    failed = false
    if (event === 'retry') {
      session.retry()
      flow.play()
    } else flow.to('menu')
    loop?.resume()
    show()
  }

  let replayFrom = -1
  /** Shows the kept round over the screen that asked; the flow stays where it is and hears nothing from it. */
  function watchReplay(): void {
    const port = session.replay()
    if (!port) return
    replayFrom = viewButtons().indexOf(document.activeElement as HTMLElement)
    timed.stop()
    view.set({ kind: 'replay' })
    options.viewer.open(port)
    refreshHud()
  }
  /** The viewer closed it: the game is back at the round's end, and the screen that opened it shows again. */
  function replayClosed(): void {
    comeBackTo = Math.max(0, replayFrom)
    show()
  }

  function send(event: string): void {
    if (failed) return onFailed(event)
    if (rooms.send(event)) return
    if (local?.missing() && !local.board.get() && flow.handles('resume') && (event === 'resume' || event === 'back'))
      return send('players')
    if (local && event === 'players' && flow.handles('resume')) {
      local.open('players')
      return showJoin()
    }
    if (local?.board.get()) {
      const { paused, slot } = local
      if (event === 'back') {
        local.close(false)
        if (paused || slot) return show()
      } else if (event === (paused ? 'resume' : 'start')) {
        const state = local.board.get()?.read()
        if (!(paused ? state?.canResume : state?.start)) return
        local.close(true)
        if (slot) return void load(slot).then((ok) => show(ok ? '' : notice.get()))
      } else return
    }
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
      return void (newest && play(newest))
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
    const resumes = event === 'resume' || event === 'back'
    if (starts && resumes && after.resumeCount && !options.online?.play.state) count.start(options.motion())
    if (starts && (event === 'new-game' || (local && event === 'start'))) session.newGame()
    if (starts && event === 'retry') session.retry()
    // Play shows once the next episode has begun (its files read), as Continue does.
    if (starts && event === 'next-episode') return void session.nextEpisode().then(() => show())
    // Play left on purpose is gone: loading another save then asks nothing.
    if (!after.play && (event === 'main-menu' || (event === 'ask-yes' && before.asking !== undefined))) session.forget()
    if (event === 'pause' || event === 'resume' || event === 'win' || event === 'lose') events.emit(event)
    show()
    // Pausing saves nothing; an autosave that failed since is said here, where the player can act on it.
    if (before.play && !after.play && event === 'pause' && session.cannotKeep.get()) cannotSave()
  }
  events.on('send', send)
  const hasTouch = 'ontouchstart' in window || globalThis.navigator.maxTouchPoints > 0
  window.addEventListener('blur', () => {
    if (hasTouch || !playing || failed || options.online?.play.state) return
    if (options.pauseWhenAway !== false && !debugShowing()) send('pause')
  })

  // The pad on the screens, and a pad that goes away in play.
  const gone = new Set<number>()
  function padFrame(): void {
    // In play a held direction is the game's: the screens' repeat waits from the moment play stops.
    if (gameKeys()) options.pads.rest()
    const { commands, button } = options.pads.poll()
    if (options.game.holders.held.get().includes('turn')) return void (commands.includes('press') && padPress('press'))
    const board = local?.poll()
    if (board) {
      if (board.read().start) send('start')
      else if (local?.back) send('back')
      else if (local?.resume) send('resume')
      return
    }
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
    if (pixels !== 0 && !gameKeys()) padScroll(pixels)
    if (commands.length > 0) options.touch.shown.set(false)
    const reader = session.reader
    if (!playing || !reader || options.online?.play.state) return
    if (reader.lastUsed() === 'pad') options.touch.shown.set(false)
    const missing = reader.padsMissing()
    for (const player of gone) if (!missing.includes(player)) gone.delete(player)
    const fresh = missing.find((player) => !gone.has(player))
    if (fresh === undefined) return
    gone.add(fresh)
    events.emit('padLost', { player: fresh })
    send('pause')
    if (local) send('players')
    else notice.set(options.padGone(fresh))
  }

  return {
    view,
    counting: count.current,
    hudValues,
    refreshHud,
    notice,
    /** False while the screen showing holds its skip (`skipAfter`). */
    canSkip: timed.canSkip,
    hud,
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
    depth: (): number => rooms.depth + Math.max(flow.depth(), Number(playing)) + Number(view.get().kind === 'replay'),
    replayClosed,
    /** Starts the game's loop; the game steps only while the player is playing. */
    run(): { pause(): void; resume(): void } {
      // The HUD hears the game's store (Observer): a `setKey` on a value it shows is on it at once.
      session.state().store.listen(() => {
        if ((hud.get()?.items ?? []).some(readsGame)) refreshHud()
      })
      loop = session.start({
        playing: () =>
          playing && (!!options.online?.play.state || (options.game.holders.free('debug') && !count.holds())),
        replay: () => void (view.get().kind === 'replay' && options.viewer.step()),
        speed: options.speed,
        ended: (outcome) => send(outcome),
        drawn(): void {
          if (!failed) rooms.sync()
          count.draw()
          // Once per drawn frame as well: a value written in place (no listener hears it) and paths outside `game.`.
          refreshHud()
          options.drawn()
          padFrame()
        },
        failed(error): void {
          console.error(error)
          failed = true
          playing = false
          show()
          // The loop stopped on the error. Read the pad until the player retries or leaves.
          requestAnimationFrame(function readPad() {
            if (!failed) return
            padFrame()
            if (failed) requestAnimationFrame(readPad)
          })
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
        if (options.online?.play.state) return
        if (playing && !failed) session.save()
        if (playing) send('pause')
      } else if (!failed) loop?.resume()
    },
  }
}
