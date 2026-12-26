import type { MouthShape3D } from '@automataframework/core'
import type { SpeechCue3D } from './speech.ts'
export type { MouthShape3D }

export const mouthShapes3D: Readonly<Record<MouthShape3D, Omit<SpeechCue3D, 'tick'>>> = Object.freeze({
  rest: { mouth: 0, jawDrop: 0, round: 0 },
  closed: { mouth: 0, jawDrop: 0, round: 0 },
  narrow: { mouth: 0.25, jawDrop: 0.12, round: 0.25 },
  open: { mouth: 0.8, jawDrop: 0.9, round: 0.2 },
  wide: { mouth: 1, jawDrop: 0.45, round: 0 },
  round: { mouth: 0.55, jawDrop: 0.6, round: 1 },
  teeth: { mouth: 0.32, jawDrop: 0.08, round: 0 },
  tongue: { mouth: 0.45, jawDrop: 0.3, round: 0.1 },
})
type Marker = { readonly tick: number; readonly shape: MouthShape3D }
export function markerCues3D(markers: readonly Marker[], startTick: number): readonly SpeechCue3D[] {
  return markers
    .toSorted((a, b) => a.tick - b.tick)
    .map(({ tick, shape }) => Object.assign({ tick: startTick + tick }, mouthShapes3D[shape]))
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
export function textCues3D(text: string, startTick: number, ticksPerLetter: number): readonly SpeechCue3D[] {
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
  return markerCues3D(markers, startTick)
}
