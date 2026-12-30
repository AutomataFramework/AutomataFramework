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

const floe: Tune = {
  pace: 126,
  chords: [
    [0, 4, 7],
    [-3, 0, 4],
    [-5, -1, 2],
    [-7, -3, 0],
  ],
  line: [12, null, 7, 9, null, 7, 4, null, 7, 12, null, 14, 11, null, 7, 11, null, 14, 9, null, 5, 9, 12, null],
  bass: 0.26,
  pad: 0.05,
}

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  'music-floe': () => music(floe),
  slide: () =>
    sound(0.45, [
      { seconds: 0.4, from: 700, to: 2600, gain: 0.5, attack: 0.03, hiss: true },
      { seconds: 0.16, from: 240, to: 520, gain: 0.22 },
    ]),
  shove: () =>
    sound(0.5, [
      { seconds: 0.4, from: 170, to: 70, gain: 0.8 },
      { seconds: 0.18, from: 420, to: 190, gain: 0.35, shape: 'triangle' },
      { seconds: 0.05, from: 2600, to: 700, gain: 0.6, hiss: true },
    ]),
  crack: () =>
    sound(0.3, [
      { seconds: 0.05, from: 3600, to: 1400, gain: 0.7, hiss: true },
      { at: 0.07, seconds: 0.05, from: 2800, to: 900, gain: 0.5, hiss: true },
      { at: 0.12, seconds: 0.14, from: 900, to: 420, gain: 0.16, shape: 'triangle' },
    ]),
  sink: () => sound(0.5, [{ seconds: 0.45, from: 900, to: 180, gain: 0.45, attack: 0.05, hiss: true }]),
  gulp: () => sound(0.4, [...chime([7, 12], 0.06, 0.28, 0.3), { seconds: 0.12, from: 200, to: 420, gain: 0.3 }]),
  splash: () =>
    sound(0.8, [
      { seconds: 0.7, from: 2600, to: 400, gain: 0.8, hiss: true },
      { at: 0.06, seconds: 0.2, from: 240, to: 620, gain: 0.26 },
    ]),
  go: () => sound(0.8, chime([0, 12], 0.08, 0.3)),
  crown: () => sound(2.4, chime([0, 4, 7, 12, 16, 19, 24], 0.12, 0.26, 1.2)),
}
