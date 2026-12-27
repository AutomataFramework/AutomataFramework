import { inverse } from './transform.ts'

const jpegStartOfImage = 0xffd8
const samplePrecisionBits = 8

const zigzag = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47,
  55, 62, 63,
]

function refuse(reason = 'damaged'): never {
  throw new Error(`This JPEG is ${reason}, so save it as an 8-bit baseline RGB JPEG or a PNG.`)
}

type Component = {
  id: number
  horizontal: number
  vertical: number
  quantizer: number
  stride: number
  samples: Uint8ClampedArray
  previous: number
  decoded: boolean
}

/**
 * Decodes JPEG image data.
 * @param bytes - Encoded JPEG bytes.
 */
export function decodeJpeg(bytes: Uint8Array) {
  let offset = 0
  const byte = () => bytes[offset++] ?? refuse()
  const word = () => byte() * 256 + byte()
  function marker() {
    if (byte() !== 255) refuse()
    while (bytes[offset] === 255) offset++
    return byte()
  }
  if (word() !== jpegStartOfImage) refuse()
  const tables = new Map<number, Map<number, number>>()
  const quantizers = new Map<number, Uint8Array>()
  const components: Component[] = []
  let width = 0,
    height = 0,
    across = 1,
    down = 1,
    interval = 0
  let transform: number | undefined

  function frame() {
    height = word()
    width = word()
    const count = byte()
    if (count === 4) refuse(transform === 2 ? 'YCCK' : 'CMYK')
    if (count !== 1 && count !== 3) refuse('in an unsupported colour format')
    if (!width || !height || components.length) refuse()
    if (width * height > 2 ** 26) throw new Error('Resize the JPEG to at most 67,108,864 pixels before importing it.')
    for (let index = 0; index < count; index++) {
      const id = byte(),
        sampling = byte(),
        quantizer = byte()
      if (components.some((component) => component.id === id)) refuse()
      if (!(sampling >> 4) || !(sampling & 15) || sampling >> 4 > 4 || (sampling & 15) > 4) refuse()
      const horizontal = count === 1 ? 1 : sampling >> 4,
        vertical = count === 1 ? 1 : sampling & 15
      if (index === 0 && count === 3) {
        if (![0x11, 0x21, 0x22].includes(sampling)) refuse('sampled in an unsupported way')
        across = horizontal
        down = vertical
      } else if (count === 3 && sampling !== 0x11) refuse('sampled in an unsupported way')
      const stride = Math.ceil(width / (8 * across)) * horizontal * 8
      const samples = new Uint8ClampedArray(stride * Math.ceil(height / (8 * down)) * vertical * 8)
      components.push({ id, horizontal, vertical, quantizer, stride, samples, previous: 0, decoded: false })
    }
  }

  function huffman(cursor: number, end: number) {
    if (cursor + 17 > end) refuse()
    const key = bytes[cursor++]!
    if (![0, 1, 16, 17].includes(key)) refuse()
    const counts = bytes.subarray(cursor, cursor + 16)
    cursor += 16
    const table = new Map<number, number>()
    // A leading one distinguishes codes of different lengths, including all-zero prefixes.
    let code = 1
    let limit = 4
    for (const count of counts) {
      code *= 2
      if (code + count >= limit || cursor + count > end) refuse()
      limit *= 2
      for (let index = 0; index < count; index++) table.set(code++, bytes[cursor++]!)
    }
    tables.set(key, table)
    return cursor
  }

  function scan() {
    let remaining = 0,
      current = 0
    function bit() {
      if (!remaining) {
        current = byte()
        if (current === 255 && byte() !== 0) refuse()
        remaining = 8
      }
      return (current >> --remaining) & 1
    }
    function symbol(table: Map<number, number>) {
      let code = 1
      for (let length = 1; length <= 16; length++) {
        code = code * 2 + bit()
        const value = table.get(code)
        if (value !== undefined) return value
      }
      return refuse()
    }
    function amplitude(size: number) {
      if (!size) return 0
      let value = 0
      for (let index = 0; index < size; index++) value = 2 * value + bit()
      return value < 2 ** (size - 1) ? value + 1 - 2 ** size : value
    }
    const count = byte()
    if (!count || count > components.length) refuse()
    const channels = Array.from({ length: count }, () => {
      const id = byte(),
        selector = byte()
      const component = components.find((value) => value.id === id)
      if (!component || component.decoded) refuse()
      component.decoded = true
      const dc = tables.get(selector >> 4),
        ac = tables.get(16 + (selector & 15))
      const scale = quantizers.get(component.quantizer)
      if (!dc || !ac || !scale) refuse()
      return { component, dc, ac, scale }
    })
    if (byte() !== 0 || byte() !== 63 || byte() !== 0) refuse()
    const first = channels[0]!.component
    const columns = Math.ceil((width * (count === 1 ? first.horizontal : 1)) / (8 * across))
    const rows = Math.ceil((height * (count === 1 ? first.vertical : 1)) / (8 * down))
    const block = new Float64Array(64),
      scratch = new Float64Array(64)
    let restart = 0
    for (let unit = 0; unit < columns * rows; unit++) {
      if (interval && unit && unit % interval === 0) {
        if (marker() !== 0xd0 + (restart++ % 8)) refuse()
        remaining = 0
        for (const channel of channels) channel.component.previous = 0
      }
      for (const { component, dc, ac, scale } of channels) {
        const wide = count === 1 ? 1 : component.horizontal,
          high = count === 1 ? 1 : component.vertical
        for (let index = 0; index < wide * high; index++) {
          block.fill(0)
          const size = symbol(dc)
          if (size > 11) refuse()
          component.previous += amplitude(size)
          block[0] = component.previous * scale[0]!
          for (let position = 1; position < 64;) {
            const token = symbol(ac)
            if (!token) break
            const bits = token & 15
            position += token >> 4
            if (position >= 64 || bits > 10 || (!bits && token !== 240)) refuse()
            block[zigzag[position]!] = amplitude(bits) * scale[position]!
            position++
          }
          const x = (unit % columns) * wide + (index % wide)
          const y = Math.floor(unit / columns) * high + Math.floor(index / wide)
          inverse(block, scratch, component.samples, 8 * (y * component.stride + x), component.stride)
        }
      }
    }
  }

  for (;;) {
    const tag = marker()
    if (tag === 0xd9) break
    if (tag === 0xc2) refuse('progressive')
    if (tag === 0xcc || (tag >= 0xc9 && tag <= 0xcf)) refuse('arithmetic-coded')
    const length = word() - 2
    const end = offset + length
    if (length < 0 || end > bytes.length) refuse()
    if (tag === 0xc0 || tag === 0xc1) {
      const precision = byte()
      if (precision !== samplePrecisionBits) refuse(`${precision}-bit`)
      if (tag !== 0xc0) refuse('extended sequential')
      frame()
    } else if (tag === 0xdb) {
      while (offset < end) {
        const key = byte()
        if (key > 3 || offset + 64 > end || bytes.subarray(offset, offset + 64).includes(0)) refuse()
        quantizers.set(key, bytes.subarray(offset, offset + 64))
        offset += 64
      }
    } else if (tag === 0xc4) {
      while (offset < end) offset = huffman(offset, end)
    } else if (tag === 0xdd) interval = word()
    else if (tag === 0xda) {
      if (length !== 4 + 2 * bytes[offset]!) refuse()
      scan()
      continue
    } else {
      if (
        tag === 0xee &&
        length === 12 &&
        [65, 100, 111, 98, 101].every((value, index) => bytes[offset + index] === value)
      )
        transform = bytes[end - 1]
      offset = end
    }
    if (offset !== end) refuse()
  }
  if (!components.length || components.some((component) => !component.decoded)) refuse()
  const [first, second, third] = components
  const rgb =
    components.length === 3 &&
    (transform === 0 || String.fromCharCode(...components.map((component) => component.id)) === 'RGB')
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const target = 4 * (y * width + x)
      const luma = first!.samples[y * first!.stride + x]!
      const chroma = Math.floor(y / down) * (second?.stride ?? 0) + Math.floor(x / across)
      const blue = (second?.samples[chroma] ?? 128) - 128
      const red = (third?.samples[chroma] ?? 128) - 128
      pixels[target] = rgb ? luma : luma + Math.round((91881 * red) / 65536)
      pixels[target + 1] = rgb ? blue + 128 : luma + Math.round((-22554 * blue - 46802 * red) / 65536)
      pixels[target + 2] = rgb ? red + 128 : luma + Math.round((116130 * blue) / 65536)
      pixels[target + 3] = 255
    }
  return { width, height, pixels: new Uint8Array(pixels.buffer) }
}
