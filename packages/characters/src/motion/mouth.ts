import type { MouthShape } from '@automataframework/core'
import type { SpeechCue } from './speech.ts'
export type { MouthShape }

/** Maps mouth shapes to jaw, rounding and mouth controls. */
export const mouthShapes: Readonly<Record<MouthShape, Omit<SpeechCue, 'tick'>>> = Object.freeze({
  rest: { mouth: 0, jawDrop: 0, round: 0 },
  closed: { mouth: 0, jawDrop: 0, round: 0 },
  narrow: { mouth: 0.25, jawDrop: 0.12, round: 0.25 },
  open: { mouth: 0.8, jawDrop: 0.9, round: 0.2 },
  wide: { mouth: 1, jawDrop: 0.45, round: 0 },
  round: { mouth: 0.55, jawDrop: 0.6, round: 1 },
  teeth: { mouth: 0.32, jawDrop: 0.08, round: 0 },
  tongue: { mouth: 0.45, jawDrop: 0.3, round: 0.1 },
})
type Marker = { readonly tick: number; readonly shape: MouthShape }
/**
 * Turns timed markers into ordered speech cues.
 * @param markers - Source markers.
 * @param startTick - Tick offset for playback.
 */
export function markerCues(markers: readonly Marker[], startTick: number): readonly SpeechCue[] {
  return markers
    .toSorted((a, b) => a.tick - b.tick)
    .map(({ tick, shape }) => Object.assign({ tick: startTick + tick }, mouthShapes[shape]))
}

const letters = [
  ['bmp', 'closed'],
  ['fvsz', 'teeth'],
  ['ae', 'open'],
  ['iy', 'wide'],
  ['ouw', 'round'],
  ['dlnrt', 'tongue'],
  ['cghjkqx', 'narrow'],
] as const
/**
 * Estimates speech cues from the letters of a phrase.
 * @param text - Words to animate.
 * @param startTick - Tick when speech starts.
 * @param ticksPerLetter - Duration assigned to each letter.
 */
export function textCues(text: string, startTick: number, ticksPerLetter: number): readonly SpeechCue[] {
  if (!Number.isSafeInteger(ticksPerLetter) || ticksPerLetter < 1)
    throw Error('Give a positive whole number of ticks per letter.')
  const markers: Marker[] = []
  let tick = 0
  for (const letter of text.normalize('NFC')) {
    const known = letters.find(([group]) => group.includes(letter.toLowerCase()))
    const spoken = /\p{L}/u.test(letter)
    markers.push({ tick, shape: known?.[1] ?? (spoken ? 'open' : 'rest') })
    if (!known && spoken) markers.push({ tick: tick + (ticksPerLetter + (ticksPerLetter % 2)) / 2, shape: 'closed' })
    tick += ticksPerLetter
  }
  if (tick && markers.at(-1)?.tick !== tick) markers.push({ tick, shape: 'rest' })
  return markerCues(markers, startTick)
}
