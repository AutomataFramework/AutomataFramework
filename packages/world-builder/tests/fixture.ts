export const modes = ['grey', '4:4:4', '4:2:2', '4:2:0'] as const
type Mode = (typeof modes)[number]
export type Unsupported = 'progressive' | '12-bit' | 'arithmetic-coded' | 'CMYK' | 'YCCK'

/** Ten units in two rows, cropped at both edges, with independently varying DC and AC coefficients. */
export function jpeg(mode: Mode, restart = 0, unsupported?: Unsupported) {
  const bytes = [255, 216]
  function segment(tag: number, data: number[]) {
    const length = data.length + 2
    bytes.push(255, tag, length >> 8, length & 255, ...data)
  }
  const horizontal = mode === '4:2:2' || mode === '4:2:0' ? 2 : 1
  const vertical = mode === '4:2:0' ? 2 : 1
  const channels = mode === 'grey' ? 1 : unsupported === 'CMYK' || unsupported === 'YCCK' ? 4 : 3
  const ids = Array.from({ length: channels }, (_, index) => index + 1)
  if (channels === 4) segment(238, [65, 100, 111, 98, 101, 0, 100, 0, 0, 0, 0, unsupported === 'YCCK' ? 2 : 0])
  segment(219, [0, 8, 4, 2, ...Array(61).fill(1)])
  const frame =
    unsupported === 'progressive'
      ? 194
      : unsupported === 'arithmetic-coded'
        ? 201
        : unsupported === '12-bit'
          ? 193
          : 192
  segment(frame, [
    unsupported === '12-bit' ? 12 : 8,
    0,
    16 * vertical - 3,
    0,
    40 * horizontal - 1,
    channels,
    ...ids.flatMap((id) => [id, id === 1 ? horizontal * 16 + vertical : 17, 0]),
  ])
  // Four-bit DC categories 0..8 and two-bit AC codes for end-of-block and sizes 2 and 3.
  const categories = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const dcTable = [0, 0, 0, 0, categories.length, ...Array(12).fill(0), ...categories]
  const acTable = [16, 0, 3, ...Array(14).fill(0), 0, 2, 3]
  segment(196, [...dcTable, ...acTable])
  if (restart) segment(221, [0, restart])
  segment(218, [channels, ...ids.flatMap((id) => [id, 0]), 0, 63, 0])
  let bits = ''
  const previous = [0, 0, 0, 0]
  function flush() {
    for (let index = 0; index < bits.length; index += 8) {
      const value = parseInt(bits.slice(index, index + 8).padEnd(8, '1'), 2)
      bytes.push(value)
      if (value === 255) bytes.push(0)
    }
    bits = ''
  }
  for (let unit = 0; unit < 10; unit++) {
    if (restart && unit && unit % restart === 0) {
      flush()
      bytes.push(255, 208 + ((unit / restart - 1) % 8))
      previous.fill(0)
    }
    for (const id of ids) {
      const blocks = id === 1 ? horizontal * vertical : 1
      for (let block = 0; block < blocks; block++) {
        const dc = ((unit * 9 + id * 17 + block * 7) % 61) - 30
        const delta = dc - previous[id - 1]!
        previous[id - 1] = dc
        const size = delta ? Math.abs(delta).toString(2).length : 0
        bits += size.toString(2).padStart(4, '0')
        if (size) bits += (delta < 0 ? delta + 2 ** size - 1 : delta).toString(2).padStart(size, '0')
        bits += '01111001000' // +3 horizontal, -5 vertical, end of block
      }
    }
  }
  flush()
  return Uint8Array.from([...bytes, 255, 217])
}

/** A greyscale scan using the same tables, with caller-supplied entropy bytes. */
export function greyScan(width: number, height: number, entropy: Uint8Array) {
  const bytes = Buffer.from(jpeg('grey'))
  const frame = bytes.indexOf(Buffer.from([255, 192]))
  bytes.writeUInt16BE(height, frame + 5)
  bytes.writeUInt16BE(width, frame + 7)
  const scan = bytes.indexOf(Buffer.from([255, 218]))
  return Buffer.concat([bytes.subarray(0, scan + 2 + bytes.readUInt16BE(scan + 2)), entropy, Buffer.from([255, 217])])
}
