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
  steps.map((step, index) => ({
    at: index * gap,
    seconds,
    from: note(step),
    gain,
    shine: 0.3,
  }))

/** A loop with no seam. Each voice goes round the end of the track. */
function loop(seconds: number, voices: readonly Voice[]) {
  const track = new Float32Array(Math.round(seconds * rate))
  for (const voice of voices) add(track, voice, 1)
  return wav(track)
}

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  step: () =>
    sound(0.16, [
      { seconds: 0.06, from: 2100, to: 600, gain: 0.6, hiss: true },
      { seconds: 0.1, from: 150, to: 80, gain: 0.45 },
    ]),
  take: () =>
    sound(0.5, [
      { seconds: 0.05, from: 2600, to: 1600, gain: 0.4, hiss: true },
      { seconds: 0.4, from: note(19), gain: 0.16, shine: 0.8 },
      { at: 0.05, seconds: 0.4, from: note(26), gain: 0.1, shine: 0.6 },
    ]),
  set: () =>
    sound(0.5, [
      { seconds: 0.12, from: 240, to: 110, gain: 0.7 },
      { seconds: 0.05, from: 2200, to: 900, gain: 0.5, hiss: true },
      { at: 0.01, seconds: 0.42, from: note(14), gain: 0.14, shine: 0.9 },
    ]),
  turn: () =>
    sound(0.22, [
      { seconds: 0.04, from: 3200, to: 1800, gain: 0.45, hiss: true },
      { seconds: 0.06, from: 1250, gain: 0.25, shine: 0.7 },
      { at: 0.07, seconds: 0.06, from: 1480, gain: 0.2, shine: 0.7 },
    ]),
  heave: () =>
    sound(0.6, [
      { seconds: 0.5, from: 500, to: 260, gain: 0.8, attack: 0.08, hiss: true },
      { seconds: 0.3, from: 90, to: 70, gain: 0.5, attack: 0.05 },
    ]),
  thud: () =>
    sound(0.7, [
      { seconds: 0.4, from: 95, to: 42, gain: 1 },
      { seconds: 0.16, from: 900, to: 260, gain: 0.8, hiss: true },
      { at: 0.09, seconds: 0.3, from: 420, to: 200, gain: 0.3, hiss: true },
    ]),
  refuse: () =>
    sound(0.24, [
      { seconds: 0.1, from: 170, to: 130, gain: 0.5, shape: 'triangle' },
      {
        at: 0.1,
        seconds: 0.12,
        from: 140,
        to: 105,
        gain: 0.5,
        shape: 'triangle',
      },
    ]),
  charge: () =>
    sound(1.4, [
      {
        seconds: 1.3,
        from: note(0),
        to: note(12),
        gain: 0.3,
        attack: 0.3,
        shine: 0.25,
      },
      {
        at: 0.15,
        seconds: 1.2,
        from: note(7),
        to: note(19),
        gain: 0.18,
        attack: 0.4,
      },
    ]),
  door: () =>
    sound(3, [
      { seconds: 2.7, from: 420, to: 230, gain: 1, attack: 0.25, hiss: true },
      { seconds: 2.6, from: 48, to: 58, gain: 0.7, attack: 0.3 },
      { at: 2.45, seconds: 0.45, from: 90, to: 45, gain: 0.9 },
      ...chime([0, 7, 12, 16], 0.12, 0.16, 1.6),
    ]),
  bars: () =>
    sound(1, [
      ...Array.from({ length: 7 }, (_, index) => ({
        at: index * 0.11,
        seconds: 0.16,
        from: 520 + index * 24,
        to: 400,
        gain: 0.24,
        shine: 0.9,
      })),
      {
        seconds: 0.8,
        from: 700,
        to: 1000,
        gain: 0.35,
        attack: 0.05,
        hiss: true,
      },
    ]),
  'plate-down': () =>
    sound(0.5, [
      { seconds: 0.3, from: 120, to: 62, gain: 0.8 },
      { seconds: 0.25, from: 700, to: 300, gain: 0.5, hiss: true },
      { at: 0.16, seconds: 0.06, from: 900, gain: 0.3, shine: 0.6 },
    ]),
  'plate-up': () =>
    sound(0.4, [
      { seconds: 0.25, from: 70, to: 120, gain: 0.5, attack: 0.05 },
      {
        seconds: 0.2,
        from: 300,
        to: 700,
        gain: 0.35,
        attack: 0.05,
        hiss: true,
      },
    ]),
  roll: () =>
    loop(1.2, [
      ...[0, 0.6].map((at) => ({
        at,
        seconds: 0.9,
        from: 380,
        to: 340,
        gain: 0.5,
        attack: 0.3,
        hiss: true,
      })),
      ...[0, 0.3, 0.6, 0.9].map((at) => ({
        at,
        seconds: 0.09,
        from: 210,
        to: 150,
        gain: 0.35,
      })),
    ]),
  noon: () =>
    sound(8, [
      {
        seconds: 7.5,
        from: note(-24),
        gain: 0.4,
        attack: 1.2,
        shape: 'triangle',
      },
      { seconds: 7, from: note(-12), gain: 0.25, attack: 1.8 },
      {
        at: 1.6,
        seconds: 3,
        from: 300,
        to: 900,
        gain: 0.5,
        attack: 1.2,
        hiss: true,
      },
      ...chime([0, 4, 7, 11, 12, 16, 19, 23, 24], 0.38, 0.15, 3),
      ...[4, 4.02, 4.05].map((at, index) => ({
        at,
        seconds: 3.8,
        from: note([0, 7, 16][index]!),
        gain: 0.2,
        attack: 0.4,
      })),
    ]),
}
