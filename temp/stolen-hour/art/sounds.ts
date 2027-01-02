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

const square: Tune = {
  pace: 92,
  chords: [
    [0, 3, 7],
    [-2, 3, 7],
    [-4, 0, 3],
    [-5, -1, 2],
  ],
  line: [12, null, 7, 10, null, 7, 8, 7, null, 3, null, null, 8, null, 12, 7, null, 3, 2, null, 5, 7, null, null],
  bass: 0.24,
  pad: 0.05,
}
const harbour: Tune = {
  pace: 78,
  chords: [
    [-5, -2, 2],
    [-9, -5, -2],
    [-7, -4, 0],
    [-5, -1, 2],
  ],
  line: [7, null, null, 2, null, 5, 3, null, null, null, 2, null, 0, null, 3, 8, null, 7, 5, null, null, 2, null, null],
  bass: 0.27,
  pad: 0.065,
}

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  'music-market': () => music(square),
  'music-docks': () => music(harbour),
  evening: () => {
    const track = new Float32Array(rate * 8)
    for (let at = 0; at < 8; at += 1)
      add(track, { at, seconds: 3, from: 420 + (at % 3) * 130, to: 700, gain: 0.16, attack: 1.2, hiss: true }, 1)
    for (const at of [0.6, 0.75, 3.1, 3.25, 3.4, 6.2]) add(track, { at, seconds: 0.1, from: 3900, gain: 0.02 }, 1)
    return wav(track)
  },
  waves: () => {
    const track = new Float32Array(rate * 9)
    for (const at of [0, 3, 6]) {
      add(track, { at, seconds: 4.2, from: 260, to: 1500, gain: 0.42, attack: 1.6, hiss: true }, 1)
      add(track, { at: at + 1.4, seconds: 0.5, from: 150, to: 90, gain: 0.1, attack: 0.05 }, 1)
    }
    return wav(track)
  },
  step: () => sound(0.09, [{ seconds: 0.07, from: 1500, to: 500, gain: 0.6, hiss: true }]),
  clue: () => sound(1.4, chime([7, 10, 14, 19], 0.09, 0.28)),
  lamp: () =>
    sound(1.1, [
      ...chime([12, 19], 0.08, 0.16),
      { seconds: 0.5, from: 300, to: 1900, gain: 0.35, attack: 0.15, hiss: true },
    ]),
  coin: () => sound(0.5, chime([19, 24], 0.06, 0.24, 0.4)),
  munch: () =>
    sound(
      0.5,
      [0, 0.14, 0.29].map((at) => ({ at, seconds: 0.09, from: 1700, to: 600, gain: 0.7, hiss: true })),
    ),
  equip: () =>
    sound(0.3, [
      { seconds: 0.1, from: 420, to: 300, gain: 0.35, shape: 'triangle' },
      { at: 0.07, seconds: 0.18, from: 640, to: 700, gain: 0.25, shine: 0.4 },
    ]),
  door: () =>
    sound(0.5, [
      { seconds: 0.3, from: 200, to: 110, gain: 0.5, shape: 'triangle' },
      { at: 0.05, seconds: 0.35, from: 900, to: 400, gain: 0.3, hiss: true },
    ]),
  chime: () =>
    sound(3.6, [
      { seconds: 3.4, from: 294, gain: 0.45, shine: 0.3 },
      { seconds: 2.6, from: 588, gain: 0.25 },
      ...chime([0, 7, 12, 15, 19, 24], 0.16, 0.2, 1.8),
    ]),
  wrong: () =>
    sound(1.2, [
      { seconds: 0.9, from: 196, to: 104, gain: 0.5, shape: 'triangle' },
      { at: 0.3, seconds: 0.8, from: 147, to: 78, gain: 0.5, shape: 'triangle' },
    ]),
}
