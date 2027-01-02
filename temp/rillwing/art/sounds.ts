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

const chords = [
  [-24, -12, -5, 4, 7],
  [-29, -17, -5, 2, 7],
  [-27, -15, -3, 0, 9],
  [-31, -19, -7, 0, 5],
]
const tune = [7, 9, 12, 16, 14, 12, 9, 12, 7, 9, 14, 12, 9, 7, 4, 7]

export const sounds: Record<string, () => Uint8Array> = {
  // The five pieces of a string climb a scale, so a clean line plays a phrase.
  ...Object.fromEntries(
    [0, 4, 7, 9, 12].map((step, index) => [
      'down-' + (index + 1),
      () =>
        wav(index === 4 ? 1.1 : 0.6, [
          { seconds: 0.55, from: note(step + 12), gain: 0.28, shine: 0.25 },
          { seconds: 0.4, from: note(step + 24), gain: 0.08 },
          ...(index === 4 ? [{ at: 0.09, seconds: 0.95, from: note(19), gain: 0.22, shine: 0.3 }] : []),
        ]),
    ]),
  ),
  whoosh: () =>
    wav(1.1, [
      { seconds: 1.05, from: 700, to: 3400, gain: 1.1, attack: 0.16, hiss: true },
      { seconds: 0.7, from: 180, to: 420, gain: 0.12, attack: 0.1 },
    ]),
  thump: () =>
    wav(0.5, [
      { seconds: 0.3, from: 130, to: 48, gain: 0.95 },
      { seconds: 0.4, from: 1900, to: 320, gain: 0.8, hiss: true },
      { at: 0.08, seconds: 0.16, from: 900, to: 560, gain: 0.14 },
    ]),
  splash: () =>
    wav(0.7, [
      { seconds: 0.65, from: 3300, to: 900, gain: 0.7, attack: 0.02, hiss: true },
      { at: 0.05, seconds: 0.1, from: 500, to: 1100, gain: 0.1 },
    ]),
  // A roller's bright rolling call.
  call: () =>
    wav(
      1.2,
      count(7, (index) => ({
        at: index * 0.13,
        seconds: 0.13,
        from: 1500 + index * 60,
        to: 2300 + index * 90,
        gain: 0.16,
        attack: 0.02,
        fall: 1,
      })),
    ),
  wind: () =>
    loop(
      6,
      count(6, (index) => ({
        at: index,
        seconds: 3,
        from: 520 + ((index * 211) % 380),
        gain: 0.55,
        attack: 1.4,
        hiss: true,
        fall: 1.2,
      })),
    ),
  river: () =>
    loop(5, [
      ...count(10, (index) => ({
        at: index * 0.5,
        seconds: 1.6,
        from: 1500 + ((index * 577) % 1100),
        to: 1000,
        gain: 0.32,
        attack: 0.5,
        hiss: true,
        fall: 1.3,
      })),
      ...count(22, (index) => ({
        at: (index * 0.227) % 5,
        seconds: 0.09,
        from: 480 + ((index * 331) % 700),
        to: 1200,
        gain: 0.03,
      })),
    ]),
  // Four slow chords with a small harp tune over them.
  canyon: () =>
    loop(32, [
      ...chords.flatMap((chord, bar) =>
        chord.map((step, voice) => ({
          at: bar * 8,
          seconds: 11,
          from: note(step),
          gain: 0.15 - voice * 0.017,
          attack: 2.6,
          fall: 1.4,
        })),
      ),
      ...tune.map((step, index) => ({
        at: index * 2 + (index % 3 === 1 ? 0.5 : 0),
        seconds: 2.8,
        from: note(step),
        gain: 0.1,
        shine: 0.16,
      })),
      ...tune.map((step, index) => ({
        at: index * 2 + 1,
        seconds: 1.8,
        from: note(step - 12),
        gain: 0.05,
        shine: 0.1,
      })),
    ]),
}
