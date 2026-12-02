import { atom } from 'nanostores'

type Screen = { width: number; height: number; coarse: boolean }

/** A game wider than tall, on a touch screen held upright: the player is asked to turn it. */
export function needsTurning([width, height]: readonly [number, number], screen: Screen): boolean {
  return screen.coarse && width > height && screen.height > screen.width
}

/**
 * "Turn your phone sideways" (Observer over the window's size): `asking` is true while it should show. "Play upright
 * anyway" closes it for this visit; turning the phone closes it too. `held` keeps it back (under "Click to try")
 * until `release`.
 */
export function watchSideways(size: readonly [number, number], on: boolean, held = false) {
  const asking = atom(false)
  let upright = false
  const check = (): void => {
    const screen = {
      width: window.innerWidth,
      height: window.innerHeight,
      coarse: window.matchMedia?.('(pointer: coarse)').matches === true,
    }
    asking.set(on && !held && !upright && needsTurning(size, screen))
  }
  window.addEventListener('resize', check)
  check()
  return {
    asking,
    release(): void {
      held = false
      check()
    },
    playUpright(): void {
      upright = true
      check()
    },
  }
}
