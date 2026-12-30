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

const note = (steps: number) => 293.66 * 2 ** (steps / 12)
const bells = (steps: readonly number[], gap: number, gain: number): Voice[] =>
  steps.map((step, index) => ({ at: index * gap, seconds: 0.7, from: note(step), gain, shine: 0.35 }))

/** Eight slow bars in D: warm chords, a plucked line and a heartbeat under them. */
function music() {
  const beat = 60 / 84
  const track = new Float32Array(Math.round(beat * 32 * rate))
  const chords = [
    [-24, -12, -5, -2, 3],
    [-28, -9, -5, 0, 3],
    [-21, -9, -2, 3, 7],
    [-26, -10, -5, -2, 5],
  ]
  const line = [0, 3, 7, 10, 12, 10, 7, 3, 5, 7, 12, 15, 12, 7, 10, 5]
  for (let bar = 0; bar < 8; bar += 1) {
    const chord = chords[Math.floor(bar / 2)]!
    if (bar % 2 === 0)
      for (const [index, step] of chord.entries())
        add(
          track,
          {
            at: bar * 4 * beat,
            seconds: beat * 10,
            from: note(step),
            gain: index ? 0.09 : 0.2,
            attack: 1.4,
            shape: 'triangle',
          },
          1,
        )
    for (let half = 0; half < 8; half += 1) {
      if ((half * 5 + bar * 3) % 8 > 4) continue
      const step = line[(half * 3 + bar * 5) % line.length]!
      add(track, { at: (bar * 4 + half / 2) * beat, seconds: 1.3, from: note(step + 12), gain: 0.1, shine: 0.3 }, 1)
    }
    for (const pulse of [0, 2.5])
      add(track, { at: (bar * 4 + pulse) * beat, seconds: 0.35, from: 92, to: 44, gain: 0.32 }, 1)
  }
  return wav(track)
}

/** Every sound the game lists in public/automata.json, by file name. */
export const sounds: Record<string, () => Uint8Array> = {
  music,
  'catch-few': () =>
    sound(0.9, [...bells([12, 15], 0.06, 0.4), { seconds: 0.18, from: 900, to: 300, gain: 0.25, hiss: true }]),
  'catch-some': () =>
    sound(1.2, [...bells([7, 12, 15, 19], 0.055, 0.38), { seconds: 0.3, from: 130, to: 60, gain: 0.5 }]),
  'catch-many': () =>
    sound(1.6, [...bells([0, 7, 12, 15, 19, 24, 27], 0.055, 0.36), { seconds: 0.6, from: 150, to: 42, gain: 0.8 }]),
  empty: () => sound(0.25, [{ seconds: 0.22, from: 700, to: 1800, gain: 0.3, attack: 0.05, hiss: true }]),
  burned: () =>
    sound(0.8, [
      { seconds: 0.7, from: 3000, to: 300, gain: 0.6, hiss: true },
      { seconds: 0.5, from: 330, to: 110, gain: 0.3, shape: 'triangle' },
    ]),
  firefly: () => sound(1, bells([19, 24, 31], 0.07, 0.3)),
  bitten: () =>
    sound(0.7, [
      { seconds: 0.5, from: 170, to: 48, gain: 0.9 },
      { seconds: 0.4, from: 233, to: 196, gain: 0.3, shape: 'triangle' },
      { seconds: 0.12, from: 1500, to: 300, gain: 0.5, hiss: true },
    ]),
  snapped: () =>
    sound(0.6, [
      { seconds: 0.45, from: 620, to: 120, gain: 0.45, shape: 'triangle' },
      { seconds: 0.1, from: 3500, to: 900, gain: 0.7, hiss: true },
    ]),
  cut: () =>
    sound(0.3, [
      { seconds: 0.09, from: 4000, to: 2000, gain: 0.6, hiss: true },
      { at: 0.04, seconds: 0.2, from: 880, to: 440, gain: 0.3 },
    ]),
  dash: () => sound(0.35, [{ seconds: 0.3, from: 500, to: 2600, gain: 0.55, attack: 0.03, hiss: true }]),
  dawn: () =>
    sound(3, [
      ...bells([0, 4, 7, 12, 16, 19, 24], 0.11, 0.3),
      ...[-12, 0, 4, 7].map((step): Voice => ({
        seconds: 3,
        from: note(step),
        gain: 0.14,
        attack: 0.5,
        shape: 'triangle',
      })),
    ]),
  dark: () =>
    sound(2, [
      { seconds: 1.8, from: 220, to: 36, gain: 0.7, shape: 'triangle' },
      { seconds: 1.2, from: 1200, to: 80, gain: 0.5, hiss: true },
    ]),
}
