import { clamp } from '@automataframework/core'
import { smoothMotion3D } from '../motion-intent/intent.ts'
export type SpeechCue3D = { tick: number; mouth: number; jawDrop?: number; round?: number }

export function viseme3D(cues: readonly SpeechCue3D[], tick: number) {
  let current: SpeechCue3D | undefined, next: SpeechCue3D | undefined
  for (const cue of cues) {
    if (cue.tick <= tick && (!current || cue.tick >= current.tick)) current = cue
    if (cue.tick > tick && (!next || cue.tick <= next.tick)) next = cue
  }
  const duration = current && next ? clamp(next.tick - current.tick, 1, 5) : 5
  const mix = next ? smoothMotion3D(1 - (next.tick - tick) / duration) : 0
  function channel(cue: SpeechCue3D | undefined, key: 'mouth' | 'jawDrop' | 'round') {
    if (!cue || cue.mouth <= 0) return 0
    return clamp(cue[key] ?? (key === 'round' ? 1 - cue.mouth : cue.mouth))
  }
  function blend(key: 'mouth' | 'jawDrop' | 'round') {
    const start = channel(current, key)
    return start + (channel(next, key) - start) * mix
  }
  return { mouth: blend('mouth'), jawDrop: blend('jawDrop'), round: blend('round') }
}
export function speech3D(cues: readonly SpeechCue3D[], tick: number) {
  return viseme3D(cues, tick).mouth
}
