// Every sound is worked out from numbers and written as a mono WAV, the same bytes each time.
const rate = 22050
const turn = Math.PI * 2
type Track = Float32Array
const saw = (phase: number, bright: number) => {
  let sum = 0
  for (let part = 1; part <= bright; part += 1) sum += Math.sin(phase * turn * part) / part
  return sum * 0.6
}
/** Even noise from a small counter, so each run gives the same file. */
function hisses(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return state / 2147483648
  }
}
type Voice = {
  at?: number
  long: number
  from: number
  to?: number
  gain: number
  attack?: number
  bright?: number
  hiss?: boolean
  shake?: number
}
/** Adds one voice. In a loop it goes round the end, so there is no seam. */
function add(
  track: Track,
  { at = 0, long, from, to = from, gain, attack = 0.004, bright = 1, hiss = false, shake = 0 }: Voice,
  round = false,
) {
  const count = Math.round(long * rate)
  const noise = hisses(Math.round(from) + 7)
  let phase = 0,
    low = 0,
    lower = 0
  for (let index = 0; index < count; index += 1) {
    const share = index / count
    const pitch = from * (to / from) ** share * (1 + shake * Math.sin((index / rate) * 34))
    phase += pitch / rate
    const fade = Math.min(1, index / rate / attack) * (1 - share) ** 2
    let value
    if (hiss) {
      const open = Math.min(0.95, (pitch * turn) / rate)
      low += (noise() - low) * open
      lower += (low - lower) * open
      value = lower * 2.2
    } else value = saw(phase, bright)
    const place = Math.round(at * rate) + index
    if (round) track[place % track.length]! += value * fade * gain
    else if (place < track.length) track[place]! += value * fade * gain
  }
}
function wav(track: Track): Uint8Array {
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
  for (const [index, value] of track.entries()) file.writeInt16LE(Math.round(Math.tanh(value) * 29000), 44 + index * 2)
  return file
}
function mix(seconds: number, voices: readonly Voice[], round = false) {
  const track = new Float32Array(Math.round(seconds * rate))
  for (const voice of voices) add(track, voice, round)
  return wav(track)
}
/** An engine at rest: uneven firing over a low hum, with whole turns in one second so that it loops. */
function engine(low: number, rough: number) {
  const track = new Float32Array(rate)
  const noise = hisses(low)
  let breath = 0
  for (let index = 0; index < rate; index += 1) {
    const time = index / rate
    const fire = Math.exp(-((time * low) % 1) * 5) * (0.8 + 0.2 * Math.sin(turn * low * 0.25 * time))
    breath += (noise() - breath) * 0.12
    const edge = Math.min(1, index / 300, (rate - index) / 300)
    track[index] =
      saw(time * low, 7) * 0.32 + (fire - 0.3) * Math.sin(turn * low * 2 * time) * 0.5 + breath * rough * fire * edge
  }
  return wav(track)
}
const note = (steps: number) => 220 * 2 ** (steps / 12)
/** The coupe's radio: eight bars of slow evening chords over a walking bass. */
function radio() {
  const beat = 60 / 96
  const bars = [
    [0, 3, 7, 10],
    [5, 8, 12, 15],
    [-4, 0, 3, 7],
    [-2, 2, 5, 8],
  ] as const
  const voices: Voice[] = []
  for (let bar = 0; bar < 8; bar += 1) {
    const chord = bars[bar % 4]!
    const start = bar * 4 * beat
    for (const step of chord)
      voices.push(
        { at: start, long: beat * 4.4, from: note(step), gain: 0.055, attack: 0.25, bright: 4 },
        { at: start + 0.01, long: beat * 4.4, from: note(step) * 1.006, gain: 0.05, attack: 0.3, bright: 4 },
      )
    for (const [at, step, long] of [
      [0, 0, 0.9],
      [1.5, 0, 0.45],
      [2, 7, 0.8],
      [3, 12, 0.4],
      [3.5, 7, 0.4],
    ] as const)
      voices.push({
        at: start + at * beat,
        long: long * beat * 1.3,
        from: note(chord[0] + step - 24),
        gain: 0.36,
        bright: 3,
        attack: 0.008,
      })
    for (const at of [0, 2.5]) voices.push({ at: start + at * beat, long: 0.24, from: 128, to: 42, gain: 0.85 })
    for (const at of [1, 3])
      voices.push(
        { at: start + at * beat, long: 0.19, from: 3400, to: 1500, gain: 0.34, hiss: true },
        { at: start + at * beat, long: 0.09, from: 210, to: 150, gain: 0.3 },
      )
    for (let half = 0; half < 8; half += 1)
      voices.push({ at: start + (half * beat) / 2, long: half % 2 ? 0.07 : 0.035, from: 8200, gain: 0.13, hiss: true })
    const tune = [
      [0.5, 12, 1],
      [1.5, 15, 0.5],
      [2, 19, 1.2],
      [3.5, 17, 0.5],
    ] as const
    if (bar % 2)
      for (const [at, step, long] of tune)
        voices.push({
          at: start + at * beat,
          long: long * beat * 1.8,
          from: note(step + (bar > 3 ? chord[0] : 0)),
          gain: 0.085,
          bright: 2,
          attack: 0.03,
          shake: 0.004,
        })
  }
  return mix(32 * beat, voices, true)
}
const chime = (steps: readonly number[], gap: number, gain: number, long = 0.8): Voice[] =>
  steps.map((step, index) => ({ at: index * gap, long, from: note(step + 12), gain, bright: 3 }))

export const sounds: Record<string, () => Uint8Array> = {
  'engine-coupe': () => engine(64, 0.5),
  'engine-parked': () => engine(58, 0.4),
  'engine-chaser': () => engine(47, 0.8),
  'engine-stroller': () => engine(55, 0.4),
  radio,
  surf: () =>
    mix(
      12,
      [
        ...[0, 3.7, 7.6].map((at, index) => ({
          at,
          long: 6.5,
          from: 380 + index * 60,
          to: 1500,
          gain: 0.42,
          attack: 2.4,
          hiss: true,
        })),
        ...[0, 6].map((at) => ({ at, long: 9, from: 150, gain: 0.5, attack: 4, hiss: true })),
        // Gulls, far off.
        ...[1.4, 1.75, 2.1, 8.2, 8.5].map((at, index) => ({
          at,
          long: 0.32,
          from: 1500 - index * 40,
          to: 1020,
          gain: 0.03,
          attack: 0.06,
          bright: 3,
          shake: 0.03,
        })),
      ],
      true,
    ),
  door: () =>
    mix(0.35, [
      { long: 0.09, from: 900, to: 300, gain: 1, hiss: true },
      { long: 0.22, from: 120, to: 62, gain: 0.9 },
      { at: 0.05, long: 0.06, from: 2600, to: 1200, gain: 0.5, hiss: true },
    ]),
  start: () =>
    mix(1.1, [
      ...[0, 0.13, 0.26].map((at) => ({ at, long: 0.12, from: 190, to: 150, gain: 0.4, bright: 6 })),
      { at: 0.4, long: 0.7, from: 70, to: 118, gain: 0.7, attack: 0.05, bright: 7 },
      { at: 0.4, long: 0.5, from: 900, to: 300, gain: 0.5, attack: 0.04, hiss: true },
    ]),
  step: () =>
    mix(0.14, [
      { long: 0.05, from: 2100, to: 700, gain: 0.8, hiss: true },
      { long: 0.09, from: 150, to: 80, gain: 0.35 },
    ]),
  skid: () =>
    mix(0.42, [
      { long: 0.4, from: 760, to: 640, gain: 0.16, attack: 0.05, bright: 5, shake: 0.03 },
      { long: 0.4, from: 1130, to: 980, gain: 0.1, attack: 0.06, bright: 3, shake: 0.04 },
      { long: 0.42, from: 2600, to: 1700, gain: 0.35, attack: 0.05, hiss: true },
    ]),
  bump: () =>
    mix(0.3, [
      { long: 0.18, from: 130, to: 55, gain: 1 },
      { long: 0.12, from: 1300, to: 400, gain: 0.8, hiss: true },
    ]),
  crash: () =>
    mix(0.95, [
      { long: 0.32, from: 105, to: 38, gain: 1.2 },
      { long: 0.45, from: 3200, to: 500, gain: 1.2, hiss: true },
      ...[0.05, 0.13, 0.22, 0.36].map((at, index) => ({
        at,
        long: 0.35,
        from: 1900 + index * 730,
        to: 1500 + index * 600,
        gain: 0.09,
        bright: 2,
      })),
    ]),
  yelp: () =>
    mix(0.3, [
      { long: 0.27, from: 420, to: 700, gain: 0.35, attack: 0.03, bright: 6 },
      { long: 0.12, from: 2400, to: 1300, gain: 0.2, attack: 0.02, hiss: true },
    ]),
  clear: () => mix(1.3, chime([0, 7, 12], 0.1, 0.2)),
  lost: () =>
    mix(1.7, [
      ...chime([3, 0, -4, -9], 0.2, 0.2, 0.9),
      { at: 0.6, long: 1, from: 82, to: 55, gain: 0.5, attack: 0.05, bright: 4 },
    ]),
  paid: () =>
    mix(1.9, [
      ...chime([0, 4, 7, 12, 16], 0.09, 0.18, 1.2),
      { long: 0.05, from: 3900, to: 3000, gain: 0.5, hiss: true },
      { at: 0.12, long: 0.9, from: 2350, gain: 0.12, bright: 2 },
    ]),
}
