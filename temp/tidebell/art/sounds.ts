// Every sound is a sum of simple voices, written as a mono WAV.
const rate = 22050
const wave = {
  sine: (phase: number) => Math.sin(phase * Math.PI * 2),
  triangle: (phase: number) => Math.abs(((phase + 0.25) % 1) * 4 - 2) - 1,
}

type Voice = {
  at?: number
  seconds: number
  from: number
  to?: number
  gain: number
  attack?: number
  shape?: keyof typeof wave
  /** How much louder the octave above is than nothing: a glassy edge. */
  shine?: number
  hiss?: boolean
}

/** Adds one voice, going round the end of the track so that a loop has no seam. */
function add(track: Float32Array, voice: Voice, turn = 0) {
  const { at = 0, seconds, from, to = from, gain, attack = 0.004, shape = 'sine', shine = 0, hiss = false } = voice
  const length = Math.round(seconds * rate)
  let phase = 0
  let seed = 7 + Math.round(from)
  let last = 0
  for (let index = 0; index < length; index += 1) {
    const share = index / length
    phase += (from * (to / from) ** share) / rate
    const fade = Math.min(1, index / rate / attack) * (1 - share) ** 2.2
    let value = wave[shape](phase % 1) + shine * wave.sine((phase * 2.76) % 1) * (1 - share) ** 3
    if (hiss) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      last += (seed / 2147483648 - last) * Math.min(1, (from * (to / from) ** share) / 4000)
      value = last * 2
    }
    const place = Math.round(at * rate) + index
    if (turn) track[place % track.length]! += value * fade * gain
    else if (place < track.length) track[place]! += value * fade * gain
  }
}

function wav(track: Float32Array): Uint8Array {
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

function sound(seconds: number, voices: readonly Voice[]) {
  const track = new Float32Array(Math.round(seconds * rate))
  for (const voice of voices) add(track, voice)
  return wav(track)
}

/** Steps above D. */
const note = (steps: number) => 293.66 * 2 ** (steps / 12)
const chime = (steps: readonly number[], gap: number, gain: number, seconds = 0.7): Voice[] =>
  steps.map((step, index) => ({ at: index * gap, seconds, from: note(step), gain, shine: 0.3 }))

type Tune = {
  pace: number
  chords: readonly (readonly number[])[]
  line: readonly (number | null)[]
  bass: number
  pad: number
}

/** Eight bars: a slow swell under each chord, a rolling bass like a boat at its rope, and a tune on glass. */
function music({ pace, chords, line, bass, pad }: Tune) {
  const beat = 60 / pace
  const track = new Float32Array(Math.round(beat * 24 * rate))
  for (let bar = 0; bar < 8; bar += 1) {
    const at = bar * 3 * beat
    const chord = chords[bar % chords.length]!
    for (const step of chord)
      add(track, { at, seconds: beat * 4.4, from: note(step - 12), gain: pad, attack: 0.7, shape: 'triangle' }, 1)
    for (const [index, pick] of [0, 2, 1].entries())
      add(
        track,
        { at: at + index * beat, seconds: beat * 1.3, from: note(chord[pick]! - 24), gain: bass, attack: 0.02 },
        1,
      )
    for (let half = 0; half < 6; half += 1) {
      const step = line[(bar * 6 + half) % line.length]
      if (step === null || step === undefined) continue
      add(track, { at: at + (half * beat) / 2, seconds: 1.1, from: note(step + 12), gain: 0.085, shine: 0.25 }, 1)
    }
    // Surf, once every other bar.
    if (bar % 2 === 0)
      add(track, { at, seconds: beat * 5, from: 500, to: 1500, gain: 0.05, attack: 1.4, hiss: true }, 1)
  }
  return wav(track)
}

const day: Tune = {
  pace: 104,
  chords: [
    [0, 4, 7],
    [-3, 0, 4],
    [-7, -3, 0],
    [-5, -1, 2],
  ],
  line: [7, null, 9, 12, null, 9, 7, null, 4, 7, null, null, 5, null, 9, 12, null, 14, 11, null, 7, 9, 7, null],
  bass: 0.24,
  pad: 0.055,
}
const deep: Tune = {
  pace: 84,
  chords: [
    [0, 3, 7],
    [-4, 0, 3],
    [-7, -4, 0],
    [-5, -2, 2],
  ],
  line: [
    7,
    null,
    null,
    10,
    null,
    7,
    8,
    null,
    7,
    3,
    null,
    null,
    5,
    null,
    null,
    8,
    null,
    5,
    2,
    null,
    null,
    null,
    7,
    null,
  ],
  bass: 0.28,
  pad: 0.07,
}

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  'music-day': () => music(day),
  'music-deep': () => music(deep),
  bell: () =>
    sound(2.2, [
      { seconds: 2.1, from: 196, gain: 0.5 },
      { seconds: 1.7, from: 392.6, gain: 0.26 },
      { seconds: 1.2, from: 470, gain: 0.2 },
      { seconds: 0.8, from: 588, gain: 0.16, shine: 0.4 },
      { seconds: 0.05, from: 3000, to: 800, gain: 0.4, hiss: true },
      { at: 0.05, seconds: 1.5, from: 260, to: 1300, gain: 0.45, attack: 0.5, hiss: true },
    ]),
  settle: () => sound(0.8, [{ seconds: 0.7, from: 900, to: 260, gain: 0.45, attack: 0.08, hiss: true }]),
  splash: () =>
    sound(0.5, [
      { seconds: 0.42, from: 2600, to: 500, gain: 0.7, hiss: true },
      { at: 0.05, seconds: 0.14, from: 260, to: 620, gain: 0.22 },
    ]),
  leap: () =>
    sound(0.35, [
      { seconds: 0.3, from: 900, to: 2800, gain: 0.5, hiss: true },
      { seconds: 0.16, from: 300, to: 640, gain: 0.26 },
    ]),
  stroke: () => sound(0.3, [{ seconds: 0.26, from: 420, to: 900, gain: 0.6, attack: 0.04, hiss: true }]),
  bounce: () =>
    sound(0.6, [
      { seconds: 0.5, from: 150, to: 330, gain: 0.7 },
      { seconds: 0.3, from: 300, to: 760, gain: 0.3, shape: 'triangle' },
      { seconds: 0.05, from: 1600, to: 500, gain: 0.5, hiss: true },
    ]),
  sting: () =>
    sound(0.5, [
      { seconds: 0.35, from: 520, to: 110, gain: 0.5, shape: 'triangle' },
      { seconds: 0.12, from: 4000, to: 1200, gain: 0.6, hiss: true },
    ]),
  'pearl-sound': () => sound(0.8, chime([12, 19], 0.07, 0.3)),
  'page-sound': () => sound(1.4, chime([7, 11, 14, 19], 0.09, 0.28)),
  'lamp-sound': () =>
    sound(1.4, [
      ...chime([0, 7, 12], 0.09, 0.28),
      { seconds: 0.5, from: 300, to: 1600, gain: 0.3, attack: 0.2, hiss: true },
    ]),
  'gate-sound': () =>
    sound(0.45, [
      { seconds: 0.2, from: 210, to: 120, gain: 0.5, shape: 'triangle' },
      { at: 0.14, seconds: 0.2, from: 330, to: 300, gain: 0.3, shine: 0.6 },
    ]),
  'exit-sound': () => sound(1.6, chime([0, 4, 7, 12, 16], 0.085, 0.27)),
  'home-sound': () =>
    sound(3.4, [
      { seconds: 3.2, from: 147, gain: 0.5 },
      { seconds: 2.6, from: 294.5, gain: 0.3 },
      ...chime([0, 4, 7, 12, 16, 19, 24], 0.14, 0.24, 1.6),
    ]),
  jump: () => sound(0.2, [{ seconds: 0.17, from: 260, to: 560, gain: 0.4, shape: 'triangle' }]),
  land: () =>
    sound(0.2, [
      { seconds: 0.14, from: 150, to: 70, gain: 0.6 },
      { seconds: 0.06, from: 1200, to: 400, gain: 0.3, hiss: true },
    ]),
}
