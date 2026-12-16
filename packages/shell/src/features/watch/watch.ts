import type { Session } from '../play/session.ts'
import type { createNavigator } from '../navigate/navigate.ts'
import type { Viewer } from '../replay/viewer.ts'
import type { Settings } from '../settings/settings.ts'
import { speedOf } from '../speed/speed.ts'
import type { ReadableAtom } from 'nanostores'
import type { SafeBox } from '../safe-box/safe-box.ts'

/**
 * Shows the picture as big as the box lets it be. In a replay it steps up to make room for the bar under it, and the
 * two sit together in the middle of the box, so the bar never covers the play.
 */
export function fitAboveBar(box: HTMLElement, stage: { canvas: HTMLElement; fit(w: number, h: number): void }): void {
  const bar = box.querySelector<HTMLElement>('.replay-bar')
  const gap = box.clientHeight < 300 ? 4 : 8
  const room = box.clientHeight - (bar ? bar.offsetHeight + gap * 2 : 0)
  stage.fit(box.clientWidth, room)
  const top = bar ? Math.max(0, (room - stage.canvas.offsetHeight) / 2) : 0
  box.style.alignItems = bar ? 'flex-start' : 'center'
  stage.canvas.style.marginTop = bar ? `${top}px` : ''
  box.style.setProperty('--replay-top', `${top + stage.canvas.offsetHeight + gap}px`)
}

/** Fits the picture now and again whenever the box or its safe box changes; gives the fit, for a replay to call. */
export function fitStage(box: HTMLElement, stage: Parameters<typeof fitAboveBar>[1], safeBox: ReadableAtom<SafeBox>) {
  const fit = (): void => fitAboveBar(box, stage)
  new ResizeObserver(fit).observe(box)
  safeBox.listen(fit)
  fit()
  return fit
}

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
  /** The game lists the Game speed slider: else it runs at 100% whatever is kept. */
  offersSpeed: boolean
}) {
  const { navigator, session, viewer, settings } = parts
  const replaying = (): boolean => navigator.view.get().kind === 'replay'
  // The bar is drawn on the frame after the view changes; the picture is fitted once it is there, or gone.
  navigator.view.subscribe(() => requestAnimationFrame(parts.fit))
  return {
    speed: (): number =>
      speedOf({
        replay: replaying() ? viewer.speed.get() : null,
        gameSpeed: parts.offersSpeed ? settings.get('gameSpeed') : 100,
        slow: session.slow(),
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
