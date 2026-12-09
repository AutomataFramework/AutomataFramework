import type { PadCommand } from '../remap/pad.ts'

/** What a person can do to a replay: the one table the bar's buttons, the keys and the pad all call (Command). */
export type ReplayCommand = 'play-or-pause' | 'jump-back' | 'jump-forward' | 'slower' | 'faster' | 'close' | 'go-to'
/** Saving the replay (board 4b): X makes the video, Y the picture. */
type FilmCommand = 'save-video' | 'save-picture'

/** Space plays and pauses, Left and Right jump 5 s, Up and Down change the speed, Escape closes. */
const keys: Record<string, ReplayCommand> = {
  ' ': 'play-or-pause',
  ArrowLeft: 'jump-back',
  ArrowRight: 'jump-forward',
  ArrowUp: 'faster',
  ArrowDown: 'slower',
  Escape: 'close',
}

/** A plays and pauses, left and right jump 5 s, the shoulder buttons and up and down change the speed, B closes. */
const pad: Partial<Record<PadCommand, ReplayCommand | FilmCommand>> = {
  press: 'play-or-pause',
  left: 'jump-back',
  right: 'jump-forward',
  up: 'faster',
  down: 'slower',
  faster: 'faster',
  slower: 'slower',
  back: 'close',
  video: 'save-video',
  picture: 'save-picture',
}

export const keyCommand = (key: string): ReplayCommand | undefined => keys[key]
export const padCommand = (command: PadCommand): ReplayCommand | FilmCommand | undefined => pad[command]
