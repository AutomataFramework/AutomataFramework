import type { AudioSamples } from '../codecs/wav.ts'

// BS.1770 pre-filter and RLB high-pass, bilinear transformed at the output rate.
function stage(rate: number, shelf: boolean) {
  const tangent = Math.tan((Math.PI * (shelf ? 1681.974450955533 : 38.13547087602444)) / rate)
  const damping = tangent / (shelf ? 0.7071752369554196 : 0.5003270373238773)
  const square = tangent * tangent
  const divisor = 1 + damping + square
  const high = 10 ** (3.999843853973347 / 20)
  const middle = high ** 0.4996667741545416 * damping
  const first = shelf ? (high + middle + square) / divisor : 1
  const second = shelf ? (2 * (square - high)) / divisor : -2
  const third = shelf ? (high - middle + square) / divisor : 1
  const feedback = (2 * (square - 1)) / divisor
  const last = (1 - damping + square) / divisor
  let previous = 0,
    older = 0
  return (sample: number) => {
    const output = first * sample + previous
    previous = second * sample - feedback * output + older
    older = third * sample - last * output
    return output
  }
}
const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length
function integrated({ channels, sampleRate }: AudioSamples) {
  const hop = sampleRate / 10
  const powers = new Float64Array(Math.max(4, Math.floor(channels[0]!.length / hop)))
  for (const samples of channels) {
    const shelf = stage(sampleRate, true),
      highPass = stage(sampleRate, false)
    for (let index = 0; index < powers.length; index++) {
      let sum = 0
      for (let frame = index * hop; frame < (index + 1) * hop; frame++) {
        const value = highPass(shelf(samples[frame] ?? 0))
        sum += value * value
      }
      powers[index] = powers[index]! + sum / (4 * hop)
    }
  }
  const blocks = []
  for (let index = 3; index < powers.length; index++)
    blocks.push(powers[index]! + powers[index - 1]! + powers[index - 2]! + powers[index - 3]!)
  const audible = blocks.filter((value) => value > 10 ** ((-70 + 0.691) / 10))
  if (!audible.length) throw Error('Use an audible sound above the loudness gate.')
  const relative = mean(audible) / 10
  return -0.691 + 10 * Math.log10(mean(audible.filter((value) => value > relative)))
}

// Interpolate the three intermediate phases with a symmetric Hann-windowed sinc.
const phases = [0.25, 0.5, 0.75].map((phase) => {
  const weights = Array.from({ length: 24 }, (_, tap) => {
    const angle = Math.PI * (tap - 11 - phase)
    return (Math.sin(angle) / angle) * (1 + Math.cos(angle / 12))
  })
  const sum = weights.reduce((total, value) => total + value)
  return weights.map((value) => value / sum)
})
function peak(samples: Float32Array) {
  const padded = new Float32Array(samples.length + 46)
  padded.set(samples, 23)
  let maximum = 0
  for (let frame = 0; frame < samples.length + 23; frame++) {
    maximum = Math.max(maximum, Math.abs(padded[frame + 11]!))
    for (const weights of phases) {
      let value = 0
      for (let tap = 0; tap < weights.length; tap++) value += weights[tap]! * padded[frame + tap]!
      maximum = Math.max(maximum, Math.abs(value))
    }
  }
  return maximum
}
function measure(audio: AudioSamples) {
  return { lufs: integrated(audio), truePeak: 20 * Math.log10(Math.max(...audio.channels.map(peak))) }
}
export function normalize(audio: AudioSamples, target: number) {
  const before = measure(audio)
  // Reserve enough headroom for interpolation of the final PCM rounding errors.
  const gain = 10 ** (Math.min(target - before.lufs, -1.001 - before.truePeak) / 20)
  const channels = audio.channels.map((samples) => samples.map((value) => Math.round(value * gain * 32768) / 32768))
  const output = { ...audio, channels }
  return { output, before, after: measure(output) }
}
