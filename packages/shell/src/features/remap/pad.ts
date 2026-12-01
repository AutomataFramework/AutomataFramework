/** What a pad press means on a screen. */
export type PadCommand = 'up' | 'down' | 'left' | 'right' | 'press' | 'back' | 'start'

// The standard pad layout: A is 0, B is 1, Start is 9, then the d-pad's up, down, left and right.
const commands: [number, PadCommand][] = [
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
  [0, 'press'],
  [1, 'back'],
  [9, 'start'],
]

/**
 * Reads the first pad for the screens: each press counts once, when it starts, and the left stick counts as the d-pad.
 * `poll` is called once a frame. While the game is being remapped, `poll` also says which button went down, so it can be
 * given to an action.
 */
export function createPadReader(pads: () => (Gamepad | null)[]) {
  let before = new Set<string>()
  return {
    poll(): { commands: PadCommand[]; button: number | undefined } {
      const pad = pads().find((one) => one?.connected)
      if (!pad) {
        before = new Set()
        return { commands: [], button: undefined }
      }
      const now = new Set<string>()
      pad.buttons.forEach((button, index) => button.pressed && now.add(`b${index}`))
      const [x = 0, y = 0] = pad.axes
      if (y < -0.5) now.add('b12')
      if (y > 0.5) now.add('b13')
      if (x < -0.5) now.add('b14')
      if (x > 0.5) now.add('b15')
      const fresh = [...now].filter((name) => !before.has(name))
      before = now
      const pressed = fresh.map((name) => Number(name.slice(1)))
      return {
        commands: commands.filter(([index]) => pressed.includes(index)).map(([, command]) => command),
        button: pressed.find((index) => index < 12 || index > 15),
      }
    },
  }
}
