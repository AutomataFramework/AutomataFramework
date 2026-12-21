import { clamp } from '@automataframework/core'
export type SpeechCue3D = { tick: number; mouth: number }

// Hold each key until the next one, including explicit closed-mouth rests.
export function speech3D(cues: readonly SpeechCue3D[], tick: number) {
  let current: SpeechCue3D | undefined
  for (const cue of cues) if (cue.tick <= tick && (!current || cue.tick >= current.tick)) current = cue
  return clamp(current?.mouth ?? 0, 0, 1)
}
