import { onGameResume } from '../events/holders.ts'
import { resumeCount } from '../credits/resume-count/count.ts'
import type { ReadableAtom } from 'nanostores'
import type { createSaves } from '@automataframework/core'
import type { Viewer } from '../replay/viewer.ts'
import type { Events } from '../events/bus.ts'
import type { Hud, Screen } from '../formats/screen-schemas.ts'
import type { Dialog } from '../parts/parts.ts'
import type { createPadReader } from '../remap/pad.ts'
import type { createFlow } from '../round/flow.ts'
import type { Session } from '../play/session.ts'
import type { Local } from '../local-input/local.ts'
import type { GamePort, View } from '../host/host.ts'
export type NavigationOptions = {
  game: Pick<GamePort, 'open' | 'holders' | 'talk'>
  online?: import('../room/session.ts').RoomSession | undefined
  local?: Local | undefined

  flow: ReturnType<typeof createFlow>
  screens: Map<string, Screen>
  /** A screen the shell makes itself when it shows (the next-episode screen), or undefined for the game's own. */
  madeScreen?(name: string): Screen | undefined
  huds: Map<string, Hud>
  session: Session
  /** The game's saves: why a slot cannot be read, and the save before a damaged one. */
  saves: Pick<ReturnType<typeof createSaves>, 'aboutOf' | 'stateOf' | 'earlierOf' | 'restoreEarlier'>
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
  motion(): 0 | 1 | 2
  /** How fast game time runs now (`speedOf`). */
  speed(): number
}

export function navigationCount(options: NavigationOptions, view: ReadableAtom<View>) {
  const { holders } = options.game
  const count = resumeCount(() => performance.now())
  view.subscribe((value) => holders.set('menu', value.kind !== 'play'))
  onGameResume(holders, () => {
    if (options.flow.place().resumeCount && !options.online?.play.state) count.start(options.motion())
  })
  return count
}
