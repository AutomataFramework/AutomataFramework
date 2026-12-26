import type { AudioSamples } from '../codecs/wav.ts'

function trim({ channels, sampleRate }: AudioSamples) {
  let start = 0,
    end = channels[0]!.length
  const quiet = (index: number) => channels.every((samples) => Math.abs(samples[index]!) < 0.001)
  while (start < end && quiet(start)) start++
  while (end > start && quiet(end - 1)) end--
  if (start === end) throw Error('Use a recording with sound above -60 dBFS.')
  const margin = Math.round(sampleRate * 0.005)
  const fade = Math.round(sampleRate * 0.002)
  return channels.map((samples) => {
    const cut = samples.slice(Math.max(0, start - margin), end + margin)
    return cut.map((sample, index) => sample * Math.min(1, index / fade, (cut.length - 1 - index) / fade))
  })
}
function mix(channels: Float32Array[], stereo: boolean) {
  const left = channels[0]!,
    right = channels[1]
  if (stereo) return [left, right ?? left]
  if (!right) return [left]
  let product = 0,
    leftPower = 0,
    rightPower = 0
  const mono = left.map((value, index) => {
    const other = right[index]!
    product += value * other
    leftPower += value * value
    rightPower += other * other
    return (value + other) / 2
  })
  if (product < -0.5 * Math.sqrt(leftPower * rightPower))
    throw Error('Stereo channels cancel in mono, so correct their phase or supply mono.')
  return [mono]
}
function resample(samples: Float32Array, rate: number, target: number, loop: boolean) {
  if (rate === target) return samples.slice()
  const cutoff = Math.min(1, target / rate)
  const radius = Math.ceil(20 / cutoff)
  const kernels = new Map<number, Float64Array>()
  const result = new Float32Array(Math.round((samples.length * target) / rate))
  for (let index = 0; index < result.length; index++) {
    const center = Math.floor((index * rate) / target)
    const phase = (index * rate) % target
    let weights = kernels.get(phase)
    if (!weights) {
      weights = new Float64Array(2 * radius)
      let total = 0
      for (let tap = 0; tap < weights.length; tap++) {
        const angle = Math.PI * (tap - radius + 1 - phase / target)
        const sinc = angle === 0 ? 1 : Math.sin(angle * cutoff) / (angle * cutoff)
        weights[tap] = sinc * (1 + Math.cos(angle / radius))
        total += weights[tap]!
      }
      weights = weights.map((weight) => weight / total)
      if (kernels.size < 1024) kernels.set(phase, weights)
    }
    let sum = 0
    for (let tap = 0; tap < weights.length; tap++) {
      const frame = center + tap - radius + 1
      const source = loop ? ((frame % samples.length) + samples.length) % samples.length : frame
      sum += weights[tap]! * (samples[source] ?? 0)
    }
    result[index] = sum
  }
  return result
}
function crossfade(samples: Float32Array, count: number) {
  if (count < 2 || count * 2 > samples.length)
    throw Error('Choose a crossfade of at least two frames and at most half the loop.')
  // Mirror the head into the tail so the join shares a sample without shortening the loop.
  for (let index = 0; index < count; index++) {
    const angle = ((Math.PI / 2) * index) / (count - 1)
    const frame = samples.length - count + index
    samples[frame] = samples[frame]! * Math.cos(angle) + samples[count - 1 - index]! * Math.sin(angle)
  }
}
export function shape(audio: AudioSamples, sampleRate: number, stereo: boolean, loop: boolean, fade?: number) {
  const length = audio.channels[0]?.length
  if (
    !length ||
    audio.channels.length > 2 ||
    !Number.isInteger(audio.sampleRate) ||
    audio.sampleRate < 1000 ||
    audio.sampleRate > 768000 ||
    audio.channels.some((samples) => samples.length !== length || !samples.every(Number.isFinite))
  )
    throw Error('Use a valid mono or stereo recording.')
  if (fade !== undefined && !loop) throw Error('Use --loop with --crossfade.')
  const channels = mix(loop ? audio.channels : trim(audio), stereo).map((samples) => {
    const output = resample(samples, audio.sampleRate, sampleRate, loop)
    if (fade !== undefined) crossfade(output, Math.round((fade * sampleRate) / 1000))
    return output
  })
  return { sampleRate, channels }
}
