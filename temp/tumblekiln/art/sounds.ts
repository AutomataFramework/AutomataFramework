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

const beat = 60 / 148
// Bars of a bright chase in D: root, then the notes the plucks run over.
const bars = [
  [0, [0, 4, 7, 12, 7, 4, 9, 7]],
  [-5, [-5, 2, 7, 11, 7, 2, 9, 7]],
  [-3, [-3, 0, 4, 9, 4, 0, 7, 4]],
  [-7, [-7, 0, 5, 9, 12, 9, 5, 0]],
  [0, [0, 4, 7, 12, 14, 12, 7, 4]],
  [-5, [-5, 2, 7, 14, 11, 7, 2, 7]],
  [-10, [2, 5, 9, 14, 9, 5, 12, 9]],
  [-5, [7, 11, 14, 19, 14, 11, 7, 2]],
] as const
const lead = [
  [0, 12, 1.5],
  [1.5, 16, 0.5],
  [2, 19, 1],
  [3, 16, 1],
  [4, 14, 1.5],
  [5.5, 11, 0.5],
  [6, 14, 2],
  [8, 12, 1],
  [9, 9, 1],
  [10, 12, 0.5],
  [10.5, 14, 0.5],
  [11, 16, 1],
  [12, 17, 1.5],
  [13.5, 16, 0.5],
  [14, 12, 2],
  [16, 19, 1],
  [17, 16, 0.5],
  [17.5, 19, 0.5],
  [18, 24, 2],
  [20, 23, 1],
  [21, 19, 1],
  [22, 21, 0.5],
  [22.5, 19, 0.5],
  [23, 14, 1],
  [24, 17, 1],
  [25, 21, 1],
  [26, 17, 0.5],
  [26.5, 16, 0.5],
  [27, 14, 1],
  [28, 11, 0.5],
  [28.5, 14, 0.5],
  [29, 19, 1],
  [30, 14, 0.5],
  [30.5, 11, 0.5],
  [31, 7, 1],
] as const

export const sounds: Record<string, () => Uint8Array> = {
  // A string of beads climbs a scale, so a clean line plays a phrase.
  ...Object.fromEntries(
    [0, 2, 4, 7, 9, 12, 14, 16].map((step, index) => [
      'bead-' + (index + 1),
      () =>
        wav(0.34, [
          { seconds: 0.3, from: note(step + 12), gain: 0.26, shine: 0.3 },
          { at: 0.045, seconds: 0.26, from: note(step + 19), gain: 0.16, shine: 0.2 },
        ]),
    ]),
  ),
  curl: () =>
    wav(0.22, [
      { seconds: 0.2, from: 900, to: 2600, gain: 0.6, attack: 0.03, hiss: true },
      { seconds: 0.18, from: 260, to: 520, gain: 0.2 },
    ]),
  wind: () =>
    wav(
      0.6,
      count(6, (index) => ({
        at: index * 0.09,
        seconds: 0.12,
        from: 240 + index * 60,
        to: 420 + index * 90,
        gain: 0.3,
        shine: 0.2,
      })),
    ),
  loose: () =>
    wav(0.6, [
      { seconds: 0.55, from: 3600, to: 700, gain: 0.95, hiss: true },
      { seconds: 0.3, from: 760, to: 190, gain: 0.35 },
    ]),
  jump: () =>
    wav(0.3, [
      { seconds: 0.26, from: 330, to: 880, gain: 0.32, attack: 0.008, fall: 1.4 },
      { seconds: 0.12, from: 2400, to: 3600, gain: 0.25, hiss: true },
    ]),
  dart: () =>
    wav(0.36, [
      { seconds: 0.3, from: 5200, to: 1500, gain: 0.8, hiss: true },
      { seconds: 0.2, from: 980, to: 1480, gain: 0.2, shine: 0.3 },
    ]),
  land: () =>
    wav(0.24, [
      { seconds: 0.16, from: 170, to: 70, gain: 0.7 },
      { seconds: 0.14, from: 1500, to: 500, gain: 0.45, hiss: true },
    ]),
  // Fired clay: a crack, then pieces that ring as they fall.
  smash: () =>
    wav(0.75, [
      { seconds: 0.12, from: 5000, to: 1500, gain: 1.1, hiss: true },
      { seconds: 0.18, from: 420, to: 130, gain: 0.5 },
      ...count(9, (index) => ({
        at: 0.04 + index * 0.055,
        seconds: 0.16,
        from: 1300 + ((index * 733) % 1700),
        gain: 0.2 - index * 0.014,
        shine: 0.7,
      })),
    ]),
  hurt: () =>
    wav(0.5, [
      { seconds: 0.4, from: 620, to: 180, gain: 0.4, shine: 0.3 },
      { seconds: 0.12, from: 1800, to: 700, gain: 0.7, hiss: true },
    ]),
  spill: () =>
    wav(
      0.9,
      count(13, (index) => ({
        at: index * 0.05,
        seconds: 0.2,
        from: note(28 - ((index * 5) % 17)),
        gain: 0.17,
        shine: 0.4,
      })),
    ),
  bellows: () =>
    wav(0.55, [
      { seconds: 0.5, from: 700, to: 3200, gain: 1, attack: 0.02, hiss: true },
      { seconds: 0.4, from: 150, to: 620, gain: 0.45, fall: 1.4 },
    ]),
  slick: () =>
    wav(0.5, [
      { seconds: 0.45, from: 500, to: 1900, gain: 0.24, shine: 0.4, fall: 1.3 },
      { seconds: 0.45, from: 1500, to: 5200, gain: 0.7, hiss: true },
    ]),
  bump: () =>
    wav(0.25, [
      { seconds: 0.2, from: 210, to: 90, gain: 0.8 },
      { seconds: 0.2, from: 900, gain: 0.2, shine: 0.8 },
    ]),
  lamp: () =>
    wav(
      1,
      [0, 7, 12, 16].map((step, index) => ({
        at: index * 0.08,
        seconds: 0.8,
        from: note(step),
        gain: 0.24,
        shine: 0.3,
      })),
    ),
  lost: () =>
    wav(
      1,
      [12, 9, 5, 0].map((step, index) => ({
        at: index * 0.14,
        seconds: 0.4,
        from: note(step),
        to: note(step - 1),
        gain: 0.3,
      })),
    ),
  kiln: () =>
    wav(3.4, [
      { seconds: 3, from: 260, to: 1500, gain: 1.1, attack: 0.9, hiss: true, fall: 1.2 },
      ...[0, 4, 7, 12, 16, 19, 24].map((step, index) => ({
        at: 0.7 + index * 0.1,
        seconds: 2.2,
        from: note(step),
        gain: 0.2,
        shine: 0.25,
      })),
    ]),
  // A steady wash and a steady purr, with no seam.
  rush: () =>
    loop(
      3,
      count(6, (index) => ({
        at: index * 0.5,
        seconds: 1.6,
        from: 1500 + ((index * 211) % 500),
        gain: 0.6,
        attack: 0.7,
        hiss: true,
        fall: 1.1,
      })),
    ),
  purr: () =>
    loop(
      1,
      count(20, (index) => ({
        at: index * 0.05,
        seconds: 0.07,
        from: 170 + (index % 2) * 22,
        to: 120,
        gain: 0.42,
        fall: 1,
      })),
    ),
  ridge: () =>
    loop(beat * 32, [
      ...bars.flatMap(([root, plucks], bar) => {
        const start = bar * 4
        return [
          count(8, (step) => ({
            at: (start + step * 0.5) * beat,
            seconds: 0.26,
            from: note(root - 24 + (step % 4 === 3 ? 7 : 0)),
            gain: 0.27,
            shine: 0.05,
          })),
          plucks.map((step, index) => ({
            at: (start + index * 0.5) * beat,
            seconds: 0.34,
            from: note(step),
            gain: 0.085,
            shine: 0.35,
          })),
          count(4, (step) => ({
            at: (start + step) * beat,
            seconds: 0.13,
            from: step % 2 ? 2600 : 120,
            to: step % 2 ? 1500 : 46,
            gain: step % 2 ? 0.34 : 0.5,
            hiss: step % 2 === 1,
          })),
          count(8, (step) => ({
            at: (start + step * 0.5 + 0.25) * beat,
            seconds: 0.05,
            from: 7000,
            gain: 0.13,
            hiss: true,
          })),
        ].flat()
      }),
      ...lead.flatMap(([at, step, long]) => [
        {
          at: at * beat,
          seconds: long * beat * 1.15,
          from: note(step),
          gain: 0.15,
          attack: 0.012,
          shine: 0.12,
          fall: 0.9,
        },
        { at: at * beat + 0.012, seconds: long * beat, from: note(step + 0.08), gain: 0.07, attack: 0.02, fall: 1 },
      ]),
    ]),
}
