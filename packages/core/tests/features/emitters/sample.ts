import { contentValue, emitter, particlesAt2D, particlesAt3D } from '../../../src/index.ts'

export function sample(source: string) {
  const ticks = [4, 9, 11, 29, 96, 29, 11, 11, 1_000_000, 9]
  const file = contentValue(emitter, { ...JSON.parse(source), repeat: 0.25 })
  const frames = ticks.map((tick) => {
    const time = { startTick: 9, tick, tickProgress: 0.375 }
    return [particlesAt2D(file, time), particlesAt3D(file, time)]
  })
  // Compare the bits, including the sign of zero which JSON would otherwise discard.
  const number = new Float64Array(1)
  const bits = new BigUint64Array(number.buffer)
  return JSON.stringify(frames, (_, value) => {
    if (typeof value !== 'number') return value
    number[0] = value
    return bits[0]!.toString(16)
  })
}
