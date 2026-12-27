const zlibHeader = 0x7801

// The first length and distance represented by each fixed-block code.
const lengths = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
]
const distances = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577,
]

function adler32(bytes: Uint8Array) {
  let sum = 1,
    total = 0
  for (const value of bytes) {
    sum = (sum + value) % 65521
    total = (total + sum) % 65521
  }
  return ((total << 16) | sum) >>> 0
}

/** One zlib stream with a final fixed-Huffman block and a 32 KiB history. */
export function deflate(bytes: Uint8Array) {
  // At most nine bits per literal. A three-byte match can cost up to 25 bits.
  const output = Buffer.alloc(Math.ceil((bytes.length * 9) / 8) + 8)
  output.writeUInt16BE(zlibHeader)
  let offset = 2,
    pending = 0,
    count = 0
  function bits(value: number, size: number) {
    pending |= value << count
    count += size
    while (count >= 8) {
      output[offset++] = pending & 255
      pending >>>= 8
      count -= 8
    }
  }
  function code(value: number, size: number) {
    let reversed = 0
    for (let bit = 0; bit < size; bit++) reversed = reversed * 2 + ((value >> bit) & 1)
    bits(reversed, size)
  }
  function literal(value: number) {
    if (value < 144) code(48 + value, 8)
    else if (value < 256) code(400 + value - 144, 9)
    else if (value < 280) code(value - 256, 7)
    else code(192 + value - 280, 8)
  }
  function match(length: number, distance: number) {
    const size = lengths.findLastIndex((base) => base <= length)
    literal(257 + size)
    if (size >= 8 && size < 28) bits(length - lengths[size]!, (size >> 2) - 1)
    const back = distances.findLastIndex((base) => base <= distance)
    code(back, 5)
    if (back >= 4) bits(distance - distances[back]!, (back >> 1) - 1)
  }

  bits(3, 3)
  const latest = new Int32Array(65536).fill(-1)
  for (let index = 0; index < bytes.length;) {
    if (index + 2 < bytes.length) {
      const key = ((bytes[index]! * 251 + bytes[index + 1]!) * 251 + bytes[index + 2]!) & 65535
      const previous = latest[key]!
      latest[key] = index
      if (previous >= 0 && index - previous <= 32768) {
        const limit = Math.min(258, bytes.length - index)
        let length = 0
        while (length < limit && bytes[previous + length] === bytes[index + length]) length++
        if (length >= 3) {
          match(length, index - previous)
          index += length
          continue
        }
      }
    }
    literal(bytes[index++]!)
  }
  literal(256)
  if (count) output[offset++] = pending
  output.writeUInt32BE(adler32(bytes), offset)
  return output.subarray(0, offset + 4)
}
