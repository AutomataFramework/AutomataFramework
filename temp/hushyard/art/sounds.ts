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

/** One note of the chord, breathing at its own pace so that five of them never beat in step. */
function hum(step: number, breath: number) {
  const seconds = breath * 4
  return loop(
    seconds,
    Array.from({ length: 4 }, (_, index) => [
      {
        at: index * breath,
        seconds: breath * 2.6,
        from: note(step),
        gain: 0.2,
        attack: breath * 0.6,
      },
      {
        at: index * breath,
        seconds: breath * 2.2,
        from: note(step + 12),
        gain: 0.06,
        attack: breath * 0.8,
      },
      {
        at: (index + 0.5) * breath,
        seconds: 0.9,
        from: note(step + 24),
        gain: 0.05,
        shine: 0.3,
      },
    ]).flat(),
  )
}

/** Stone dragged over stone, one heave for each corner it rocks onto. */
const grind = (low: number, heave: number) =>
  loop(
    heave * 4,
    Array.from({ length: 4 }, (_, index) => [
      {
        at: index * heave,
        seconds: heave * 0.9,
        from: 620,
        to: 240,
        gain: 0.9,
        attack: heave * 0.25,
        hiss: true,
      },
      {
        at: index * heave + heave * 0.62,
        seconds: 0.3,
        from: low,
        to: low * 0.7,
        gain: 0.8,
      },
    ]).flat(),
  )

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  'song-1': () => hum(0, 1.3),
  'song-2': () => hum(4, 1.5),
  'song-3': () => hum(7, 1.7),
  'song-4': () => hum(11, 1.4),
  'song-5': () => hum(14, 1.6),
  'listener-1': () => grind(82, 0.62),
  'listener-2': () => grind(62, 0.74),
  fountain: () =>
    loop(4, [
      ...Array.from({ length: 16 }, (_, index) => ({
        at: index * 0.25,
        seconds: 0.8,
        from: 1500 + ((index * 577) % 900),
        to: 1100,
        gain: 0.3,
        attack: 0.2,
        hiss: true,
      })),
      ...Array.from({ length: 13 }, (_, index) => ({
        at: (index * 0.307) % 4,
        seconds: 0.12,
        from: 700 + ((index * 331) % 800),
        to: 1500,
        gain: 0.05,
      })),
    ]),
  night: () =>
    loop(16, [
      ...[0, 4, 8, 12].map((at, index) => ({
        at,
        seconds: 9,
        from: note([-24, -20, -17, -22][index]!),
        gain: 0.13,
        attack: 3,
        shape: 'triangle' as const,
      })),
      ...[0, 8].map((at) => ({
        at,
        seconds: 12,
        from: 300,
        to: 520,
        gain: 0.12,
        attack: 4,
        hiss: true,
      })),
      ...[1.2, 1.35, 1.5, 9.4, 9.55, 9.7].map((at) => ({
        at,
        seconds: 0.09,
        from: 4300,
        gain: 0.018,
        attack: 0.02,
      })),
    ]),
  'step-stone': () =>
    sound(0.16, [
      { seconds: 0.07, from: 2300, to: 700, gain: 0.7, hiss: true },
      { seconds: 0.1, from: 170, to: 90, gain: 0.4 },
    ]),
  'step-wood': () =>
    sound(0.24, [
      { seconds: 0.13, from: 190, to: 120, gain: 0.8, shape: 'triangle' },
      { seconds: 0.05, from: 1400, to: 500, gain: 0.5, hiss: true },
      {
        at: 0.03,
        seconds: 0.18,
        from: 520,
        to: 610,
        gain: 0.08,
        shape: 'triangle',
      },
    ]),
  clack: () =>
    sound(0.2, [
      { seconds: 0.05, from: 1900, to: 1500, gain: 0.6, shine: 0.7 },
      { seconds: 0.04, from: 4200, to: 1800, gain: 0.8, hiss: true },
      { at: 0.03, seconds: 0.12, from: 640, to: 420, gain: 0.25 },
    ]),
  take: () => sound(1.6, chime([0, 7, 12, 16, 19], 0.08, 0.26, 1.2)),
  notice: () =>
    sound(0.7, [
      {
        seconds: 0.6,
        from: 110,
        to: 165,
        gain: 0.6,
        attack: 0.1,
        shape: 'triangle',
      },
      {
        seconds: 0.5,
        from: 400,
        to: 900,
        gain: 0.35,
        attack: 0.15,
        hiss: true,
      },
    ]),
  alarm: () =>
    sound(1.1, [
      {
        seconds: 1,
        from: 98,
        to: 233,
        gain: 0.7,
        attack: 0.05,
        shape: 'triangle',
      },
      {
        seconds: 1,
        from: 104,
        to: 247,
        gain: 0.5,
        attack: 0.05,
        shape: 'triangle',
      },
      { seconds: 0.8, from: 700, to: 2200, gain: 0.4, attack: 0.1, hiss: true },
    ]),
  wake: () =>
    sound(1.8, [
      { seconds: 1.6, from: 300, to: 120, gain: 1, attack: 0.3, hiss: true },
      { seconds: 1.5, from: 55, to: 73, gain: 0.7, attack: 0.4 },
      { at: 0.7, seconds: 0.2, from: 2000, to: 600, gain: 0.5, hiss: true },
    ]),
  gate: () =>
    sound(2, [
      ...Array.from({ length: 9 }, (_, index) => ({
        at: index * 0.17,
        seconds: 0.2,
        from: 420 - index * 12,
        to: 300,
        gain: 0.34,
        shine: 0.8,
      })),
      { seconds: 1.7, from: 500, to: 900, gain: 0.6, attack: 0.1, hiss: true },
      { at: 1.6, seconds: 0.35, from: 95, to: 60, gain: 0.9 },
    ]),
  caught: () =>
    sound(1.3, [
      { seconds: 0.3, from: 130, to: 45, gain: 1 },
      { seconds: 0.12, from: 3200, to: 500, gain: 0.9, hiss: true },
      {
        at: 0.1,
        seconds: 1.1,
        from: 220,
        to: 58,
        gain: 0.5,
        shape: 'triangle',
      },
    ]),
}
