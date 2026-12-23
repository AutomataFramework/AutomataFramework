import type { ReadableAtom } from 'nanostores'
import type { Session } from '../play/session.ts'
import type { createNavigator } from '../navigate/navigate.ts'
import type { Viewer } from '../replay/viewer.ts'
import type { Settings } from '../settings/settings.ts'
import { speedOf } from '../round/speed.ts'

/**
 * The page's side of a replay: the speed the game runs at (`speedOf`, read by the loop and the test API), what the
 * test API's `replay()` reads, and the picture fitted again whenever the replay opens or closes.
 */
export function wireReplay(parts: {
  navigator: ReturnType<typeof createNavigator>
  session: Session
  viewer: Viewer
  settings: { get<Key extends keyof Settings>(name: Key): Settings[Key] }
  fit(): void
  clearHud(): void
  turning: ReadableAtom<boolean>
  /** The game lists the Game speed slider: else it runs at 100% whatever is kept. */
  wheel?(): number
  offersSpeed: boolean
}) {
  const { navigator, session, viewer, settings } = parts
  const replaying = (): boolean => navigator.view.get().kind === 'replay'
  let resume = false
  function hold() {
    if (parts.turning.get() && replaying() && viewer.mode.get() === 'playing') {
      resume = true
      viewer.command('play-or-pause')
    }
  }
  // A stopped export can restore playback after the card has already opened.
  viewer.mode.listen(hold)
  parts.turning.listen((on) => {
    if (on) return hold()
    if (resume && replaying() && viewer.mode.get() === 'paused') viewer.command('play-or-pause')
    resume = false
  })
  navigator.view.subscribe(({ kind }) => {
    // Bare play and replay need the new rectangle before their first draw. Menus keep the previous one.
    if ((kind === 'play' || kind === 'replay') && !navigator.hud.get()) parts.clearHud()
    // Fit once the replay bar has mounted or gone away.
    requestAnimationFrame(parts.fit)
  })
  return {
    speed: (): number =>
      speedOf({
        replay: replaying() ? viewer.speed.get() : null,
        gameSpeed: parts.offersSpeed ? settings.get('gameSpeed') : 100,
        slow: session.slow(),
        wheel: parts.wheel?.() ?? 1,
        lessMotion: settings.get('motion') !== 0,
        debug: session.debugSpeed.get(),
      }),
    replay() {
      if (!replaying()) return null
      const { first, last } = viewer.at.get()
      return { tick: session.state().tick, first, last, speed: viewer.speed.get(), same: session.same() }
    },
  }
}
