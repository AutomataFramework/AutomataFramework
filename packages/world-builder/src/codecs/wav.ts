export type AudioSamples = { sampleRate: number; channels: Float32Array[] }
/**
 * Decode a mono or stereo PCM or float WAV into one sample array per channel.
 * @param bytes - Complete WAV file.
 */
export function readWav(bytes: Uint8Array): AudioSamples {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  const tag = (offset: number) => buffer.toString('latin1', offset, offset + 4)
  const invalid = Error('Use a complete mono or stereo PCM or float WAV.')
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || buffer.readUInt32LE(4) + 8 !== buffer.length) throw invalid
  let format = 0,
    start = 0,
    length = 0
  for (let offset = 12; offset < buffer.length;) {
    if (offset + 8 > buffer.length) throw invalid
    const size = buffer.readUInt32LE(offset + 4)
    const body = offset + 8
    if (tag(offset) === 'fmt ') {
      if (format || size < 16) throw invalid
      format = body
    }
    if (tag(offset) === 'data') {
      if (start) throw invalid
      start = body
      length = size
    }
    offset = body + size + (size % 2)
    if (offset > buffer.length) throw invalid
  }
  if (!format || !length) throw invalid
  const encoding = buffer.readUInt16LE(format)
  const count = buffer.readUInt16LE(format + 2)
  const sampleRate = buffer.readUInt32LE(format + 4)
  const width = buffer.readUInt16LE(format + 14) / 8
  const stride = count * width
  if (
    ![1, 2].includes(count) ||
    !sampleRate ||
    !((encoding === 1 && [1, 2, 3, 4].includes(width)) || (encoding === 3 && width === 4)) ||
    buffer.readUInt16LE(format + 12) !== stride ||
    length % stride
  )
    throw invalid
  const channels = Array.from({ length: count }, (_, side) => {
    const samples = new Float32Array(length / stride)
    for (let index = 0; index < samples.length; index++) {
      const offset = start + index * stride + side * width
      const sample =
        encoding === 3
          ? buffer.readFloatLE(offset)
          : width === 1
            ? (buffer[offset]! - 128) / 128
            : buffer.readIntLE(offset, width) / 2 ** (width * 8 - 1)
      if (!Number.isFinite(sample)) throw invalid
      samples[index] = sample
    }
    return samples
  })
  return { sampleRate, channels }
}

export function writeWav({ sampleRate, channels }: AudioSamples) {
  const stride = channels.length * 2
  const length = channels[0]!.length * stride
  const output = Buffer.alloc(44 + length)
  output.write('RIFF')
  output.writeUInt32LE(length + 36, 4)
  output.write('WAVEfmt ', 8)
  output.writeUInt32LE(16, 16)
  output.writeUInt16LE(1, 20)
  output.writeUInt16LE(channels.length, 22)
  output.writeUInt32LE(sampleRate, 24)
  output.writeUInt32LE(sampleRate * stride, 28)
  output.writeUInt16LE(stride, 32)
  output.writeUInt16LE(16, 34)
  output.write('data', 36)
  output.writeUInt32LE(length, 40)
  channels.forEach((samples, side) => {
    for (let index = 0; index < samples.length; index++) {
      const sample = samples[index]!
      if (!Number.isFinite(sample) || Math.abs(sample) > 1) throw Error('Normalize samples before PCM encoding.')
      output.writeInt16LE(Math.min(32767, Math.round(sample * 32768)), 44 + index * stride + 2 * side)
    }
  })
  return output
}
