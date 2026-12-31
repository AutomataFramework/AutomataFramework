import { clamp } from '@automataframework/core'

export function wav(samples: Float32Array, rate: number) {
  const size = samples.length * 2
  const bytes = new Uint8Array(44 + size)
  const view = new DataView(bytes.buffer)
  const text = new TextEncoder()
  bytes.set(text.encode('RIFF'))
  view.setUint32(4, 36 + size, true)
  bytes.set(text.encode('WAVEfmt '), 8)
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  bytes.set(text.encode('data'), 36)
  view.setUint32(40, size, true)
  for (const [index, sample] of samples.entries())
    view.setInt16(44 + index * 2, clamp(Math.round(sample * 32768), -32768, 32767), true)
  return bytes
}
