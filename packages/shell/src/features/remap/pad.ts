import { createRepeater } from './repeat.ts'

/** What a pad press means on a screen. */
export type PadCommand =
  'up' | 'down' | 'left' | 'right' | 'press' | 'back' | 'start' | 'slower' | 'faster' | 'video' | 'picture'
type Direction = 'up' | 'down' | 'left' | 'right'

// The standard pad layout: A is 0, B is 1, X is 2, Y is 3, the shoulder buttons 4 and 5, Start is 9, then the d-pad.
// X and Y are a replay's film camera and camera only.
const commands: [number, PadCommand][] = [
  [4, 'slower'],
  [5, 'faster'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
  [0, 'press'],
  [1, 'back'],
  [9, 'start'],
  [2, 'video'],
  [3, 'picture'],
]
const directions: Record<number, Direction> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' }

/** A right stick pushed less than this far is resting: a worn stick drifts a little and must not scroll. */
const restingStick = 0.25
/** How far a list scrolls in a second with the right stick pushed all the way. */
const scrollPerSecond = 800
/** The most time one scroll counts, so a page that comes back from hidden never jumps the list. */
const longestScrollMs = 100

/**
 * Reads the first pad for the screens: each press counts once, when it starts, and the left stick counts as the d-pad.
 * A direction held on the d-pad or the stick repeats after a wait (`createRepeater`); a button never does. `poll` is
 * called once a frame. While the game is being remapped, `poll` also says which button went down, and `axes` where the
 * sticks are, so they can be given to an action; while `waiting` says an action waits, the stick moves no focus, and a push
 * still held when the wait ends is not a fresh step. `scroll`, also once a frame, says how far the right stick scrolls
 * a long list.
 */
export function createPadReader(
  pads: () => (Gamepad | null)[],
  clock: () => number = () => performance.now(),
  waiting: () => boolean = () => false,
) {
  let before = new Set<string>()
  const repeater = createRepeater<Direction>()
  let scrolledAt: number | undefined
  const firstPad = (): Gamepad | undefined => pads().find((one) => one?.connected) ?? undefined
  return {
    poll(): { commands: PadCommand[]; button: number | undefined } {
      const pad = firstPad()
      if (!pad) {
        before = new Set()
        repeater.releaseAll()
        return { commands: [], button: undefined }
      }
      const now = new Set<string>()
      pad.buttons.forEach((button, index) => button.pressed && now.add(`b${index}`))
      const [x = 0, y = 0] = pad.axes
      const fromStick = new Set<string>()
      if (y < -0.5) fromStick.add('b12')
      if (y > 0.5) fromStick.add('b13')
      if (x < -0.5) fromStick.add('b14')
      if (x > 0.5) fromStick.add('b15')
      // While an action waits the stick is the wait's; it is still seen, so it is no fresh step once the wait ends.
      const seen = new Set([...now, ...fromStick])
      if (!waiting()) for (const name of fromStick) now.add(name)
      const fresh = [...now].filter((name) => !before.has(name))
      before = seen
      const pressed = fresh.map((name) => Number(name.slice(1)))
      const time = clock()
      for (const [index, direction] of Object.entries(directions)) {
        if (!now.has(`b${index}`)) repeater.release(direction)
        else if (pressed.includes(Number(index))) repeater.press(direction, time)
      }
      const repeats = repeater.due(time)
      return {
        commands: [...commands.filter(([index]) => pressed.includes(index)).map(([, command]) => command), ...repeats],
        button: pressed.find((index) => index < 12 || index > 15),
      }
    },
    /** Where the first pad's sticks are now, for a waiting action; empty with no pad. */
    axes(): number[] {
      return [...(firstPad()?.axes ?? [])]
    },
    /** A direction still held waits the whole delay again: called as a screen opens, and every frame in play. */
    rest: (): void => repeater.restart(clock()),
    /** How many pixels the right stick scrolls a list now: down is more than 0, up less, and a resting stick 0. */
    scroll(): number {
      const time = clock()
      const since = scrolledAt === undefined ? 0 : Math.min(time - scrolledAt, longestScrollMs)
      scrolledAt = time
      // Only the standard layout puts the right stick's up and down on axis 3; elsewhere it may be a trigger at rest.
      const pad = firstPad()
      const down = pad?.mapping === 'standard' ? (pad.axes[3] ?? 0) : 0
      if (Math.abs(down) < restingStick) return 0
      return (down * scrollPerSecond * since) / 1000
    },
  }
}
