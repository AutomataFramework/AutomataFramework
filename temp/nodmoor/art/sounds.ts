// Every sound is a sum of simple voices, written as a mono WAV.
const rate = 22050
type Voice = {
  at?: number
  seconds: number
  from: number
  to?: number
  gain: number
  attack?: number
  /** How much of a glassy upper voice to add. */
  shine?: number
  hiss?: boolean
  fall?: number
}

/** Adds one voice, going round the end of the track so that a loop has no seam. */
function add(track: Float32Array, voice: Voice, turn: boolean) {
  const { at = 0, seconds, from, to = from, gain, attack = 0.004, shine = 0, hiss = false, fall = 2.2 } = voice
  const length = Math.round(seconds * rate)
  let phase = 0
  let seed = 7 + Math.round(from + at * 1000)
  let last = 0
  let slow = 0
  for (let index = 0; index < length; index += 1) {
    const share = index / length
    const pitch = from * (to / from) ** share
    phase += pitch / rate
    const fade = Math.min(1, index / rate / attack) * (1 - share) ** fall
    let value = Math.sin(phase * Math.PI * 2) + shine * Math.sin(phase * 2.76 * Math.PI * 2) * (1 - share) ** 3
    if (hiss) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      const pull = Math.min(1, pitch / 3500)
      last += (seed / 2147483648 - last) * pull
      slow += (last - slow) * pull * 0.12
      value = (last - slow) * 2.4
    }
    const place = Math.round(at * rate) + index
    if (turn) track[place % track.length]! += value * fade * gain
    else if (place < track.length) track[place]! += value * fade * gain
  }
}
function wav(seconds: number, voices: readonly Voice[], turn = false): Uint8Array {
  const track = new Float32Array(Math.round(seconds * rate))
  for (const voice of voices) add(track, voice, turn)
  const file = Buffer.alloc(44 + track.length * 2)
  file.write('RIFF', 0, 'latin1')
  file.writeUInt32LE(36 + track.length * 2, 4)
  file.write('WAVEfmt ', 8, 'latin1')
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(rate, 24)
  file.writeUInt32LE(rate * 2, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36, 'latin1')
  file.writeUInt32LE(track.length * 2, 40)
  // The soft clip keeps many voices at once from crackling.
  for (const [index, value] of track.entries()) file.writeInt16LE(Math.round(Math.tanh(value) * 30000), 44 + index * 2)
  return file
}
const loop = (seconds: number, voices: readonly Voice[]) => wav(seconds, voices, true)
/** Steps above D. */
const note = (steps: number) => 293.66 * 2 ** (steps / 12)
const count = <Value>(length: number, make: (index: number) => Value) =>
  Array.from({ length }, (_, index) => make(index))

/** A song is slow notes over two held ones. Each place has a scale of its own, and none of them comes to rest. */
function song(scale: readonly number[], low: readonly number[], seed: number, more: Partial<Voice> = {}, beat = 0.75) {
  const pick = (index: number, turn: number) =>
    ((Math.imul(index * 7919 + seed * 104729 + turn, 2654435761) >>> 9) % 1000) / 1000
  const beats = 32
  return loop(beats * beat, [
    ...low.flatMap((step, index) => {
      const at = (index * beats * beat) / low.length
      const seconds = (beats * beat * 1.4) / low.length
      return [
        { at, seconds, from: note(step - 24), gain: 0.16, attack: 1.4, fall: 1.2 },
        { at, seconds, from: note(step - 17) * 1.003, gain: 0.08, attack: 2, fall: 1.2 },
      ]
    }),
    ...count(beats, (index) => index).flatMap((index) => {
      if (pick(index, 1) > 0.52) return []
      const step = scale[Math.floor(pick(index, 2) * scale.length)]!
      const voice = { at: index * beat, seconds: 2.6, from: note(step), gain: 0.13, shine: 0.22, ...more }
      return [voice, { ...voice, at: index * beat + beat * 1.5, gain: 0.035 }]
    }),
  ])
}

export const sounds: Record<string, () => Uint8Array> = {
  'room-song': () => song([0, 4, 7, 11, 12, 16], [0, -5], 3, { gain: 0.1 }, 1),
  'landing-song': () => song([0, 2, 6, 7, 11, 14], [0, 2, 0, -1], 5, { shine: 0.4 }),
  'marsh-song': () => song([0, 3, 5, 7, 10, 12, 15], [0, -4, -7, -2], 8),
  'washing-song': () => song([-5, 0, 2, 4, 7, 9, 12], [5, 0, 7, 0], 12, { attack: 0.05, shine: 0.05 }),
  'orchard-song': () => song([0, 1, 4, 6, 7, 12], [0, 1, 0, -6], 17, { shine: 0.5, gain: 0.11 }),
  'under-song': () => song([-12, -9, -5, -4, 0], [-5, -6], 23, { attack: 0.2, gain: 0.12 }, 1.1),
  'doll-song': () => song([12, 16, 19, 23, 24, 18], [0, 6], 29, { seconds: 0.9, shine: 0.7, gain: 0.1 }, 0.6),
  'morning-song': () => song([0, 4, 7, 9, 12, 16, 19], [0, 5, 7, 0], 31, { shine: 0.15 }, 0.6),
  frogs: () =>
    loop(
      7,
      count(34, (index) => ({
        at: index * 0.2 + ((index * 37) % 11) / 60,
        seconds: 0.09,
        from: 420 + ((index * 131) % 5) * 90,
        to: 380 + ((index * 131) % 5) * 80,
        gain: 0.05 + ((index * 17) % 5) * 0.018,
        shine: 0.6,
        fall: 1,
      })),
    ),
  wind: () =>
    loop(
      6,
      count(6, (index) => ({
        at: index,
        seconds: 3,
        from: 380 + ((index * 211) % 320),
        gain: 0.55,
        attack: 1.4,
        hiss: true,
        fall: 1.2,
      })),
    ),
  hum: () =>
    loop(6, [
      ...count(3, (index) => ({ at: index * 2, seconds: 4, from: 55 + index * 2, gain: 0.35, attack: 1.6, fall: 1.1 })),
      ...count(3, (index) => ({
        at: index * 2,
        seconds: 3.4,
        from: 210,
        gain: 0.3,
        attack: 1.5,
        hiss: true,
        fall: 1.2,
      })),
    ]),
  step: () =>
    wav(0.12, [
      { seconds: 0.1, from: 900, to: 320, gain: 0.5, hiss: true },
      { seconds: 0.07, from: 130, to: 80, gain: 0.3 },
    ]),
  wade: () =>
    wav(0.35, [
      { seconds: 0.32, from: 2400, to: 700, gain: 0.5, attack: 0.03, hiss: true },
      { at: 0.06, seconds: 0.08, from: 420, to: 820, gain: 0.1 },
    ]),
  door: () =>
    wav(1.1, [
      ...count(9, (index) => ({
        at: index * 0.05,
        seconds: 0.07,
        from: 180 + index * 14,
        gain: 0.14,
        shine: 0.8,
        fall: 1,
      })),
      { at: 0.55, seconds: 0.4, from: 110, to: 52, gain: 0.7 },
      { at: 0.55, seconds: 0.18, from: 1400, to: 300, gain: 0.5, hiss: true },
    ]),
  sleep: () =>
    wav(
      1.8,
      [12, 7, 4, 0, -5].map((step, index) => ({
        at: index * 0.24,
        seconds: 1,
        from: note(step),
        gain: 0.16,
        attack: 0.05,
        shine: 0.1,
      })),
    ),
  wake: () =>
    wav(
      1.2,
      [-5, 0, 7, 14].map((step, index) => ({
        at: index * 0.09,
        seconds: 0.8,
        from: note(step),
        gain: 0.18,
        shine: 0.3,
      })),
    ),
  morning: () =>
    wav(
      3,
      [0, 4, 7, 12, 16, 19].map((step, index) => ({
        at: index * 0.22,
        seconds: 1.9,
        from: note(step),
        gain: 0.17,
        attack: 0.02,
        shine: 0.25,
      })),
    ),
  found: () =>
    wav(
      1.9,
      [0, 7, 6, 12, 19].map((step, index) => ({
        at: index * 0.15,
        seconds: 1.2,
        from: note(step),
        gain: 0.18,
        shine: 0.45,
      })),
    ),
  give: () =>
    wav(1.6, [
      { seconds: 1.5, from: note(12), gain: 0.3, shine: 0.8 },
      { at: 0.12, seconds: 1.4, from: note(19), gain: 0.14, shine: 0.6 },
    ]),
  change: () =>
    wav(0.5, [
      { seconds: 0.35, from: 500, to: 2600, gain: 0.6, attack: 0.08, hiss: true },
      { at: 0.16, seconds: 0.3, from: note(14), gain: 0.16, shine: 0.3 },
    ]),
  no: () =>
    wav(0.3, [
      { seconds: 0.12, from: 190, to: 150, gain: 0.4 },
      { at: 0.12, seconds: 0.14, from: 160, to: 120, gain: 0.4 },
    ]),
  watched: () =>
    wav(1.6, [
      { seconds: 1.5, from: note(-11), gain: 0.2, attack: 0.5, shine: 0.6, fall: 1 },
      { seconds: 1.5, from: note(-10), gain: 0.18, attack: 0.7, shine: 0.6, fall: 1 },
    ]),
  caught: () =>
    wav(1.2, [
      { seconds: 1.1, from: 420, to: 60, gain: 0.5, attack: 0.05 },
      { seconds: 1, from: 1800, to: 200, gain: 0.6, attack: 0.2, hiss: true },
    ]),
}
