import { soundKey } from '../engine/plan.ts'
import type { Location } from '../audio-sources/observation.ts'
import type { Place } from '../view/stage.ts'
import { clamp } from '../numbers/numbers.ts'

/** Returns the share of a sound that passes from one place to the other, from 0 to 1. */
export type SoundOcclusion = (ear: Place, sound: Place) => number

export type Voice = {
  node: AudioBufferSourceNode
  output: AudioNode
  location: Location
  stage?: { factor: number; filter: BiquadFilterNode; volume: GainNode; disconnect(restore?: boolean): void }
}
type Port = {
  apply?(context: BaseAudioContext, voice: Voice, ear?: Place): void
  listeners?: Set<() => void>
}

export function soundPort(owner?: object) {
  return (owner as { [soundKey]?: Port } | undefined)?.[soundKey]
}

export function transmission(read: SoundOcclusion | null, ear?: Place, sound?: Place) {
  if (!read || !ear || !sound) return 1
  const factor = read(ear, sound)
  return Number.isNaN(factor) ? 1 : clamp(factor) || 0
}
