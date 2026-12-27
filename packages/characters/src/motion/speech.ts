import { clamp } from '@automataframework/core'
import { smoothMotion } from '../gait/motion-intent.ts'
/** Associates a mouth pose with a playback tick. */
export type SpeechCue = { tick: number; mouth: number; jawDrop?: number; round?: number }

/**
 * Samples the mouth transition around a playback tick.
 * @param cues - Timed mouth movements.
 * @param tick - Playback tick to sample.
 */
export function viseme(cues: readonly SpeechCue[], tick: number) {
  let current: SpeechCue | undefined, next: SpeechCue | undefined
  for (const cue of cues) {
    if (cue.tick <= tick && (!current || cue.tick >= current.tick)) current = cue
    if (cue.tick > tick && (!next || cue.tick <= next.tick)) next = cue
  }
  const duration = current && next ? clamp(next.tick - current.tick, 1, 5) : 5
  const mix = next ? smoothMotion(1 - (next.tick - tick) / duration) : 0
  function channel(cue: SpeechCue | undefined, key: 'mouth' | 'jawDrop' | 'round') {
    if (!cue || cue.mouth <= 0) return 0
    return clamp(cue[key] ?? (key === 'round' ? 1 - cue.mouth : cue.mouth))
  }
  function blend(key: 'mouth' | 'jawDrop' | 'round') {
    const start = channel(current, key)
    return start + (channel(next, key) - start) * mix
  }
  return { mouth: blend('mouth'), jawDrop: blend('jawDrop'), round: blend('round') }
}
/**
 * Returns the active mouth shape for speech playback.
 * @param cues - Speech cue sequence.
 * @param tick - Playback tick to sample.
 */
export function speech(cues: readonly SpeechCue[], tick: number) {
  return viseme(cues, tick).mouth
}
