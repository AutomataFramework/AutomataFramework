const text = (value: string) => [...new TextEncoder().encode(value)]
const word = (value: number) => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, value >>> 24]
const scalar = (value: number) => [...new Uint8Array(new Float32Array([value]).buffer)]

export function hdr(pixels = [255, 0, 0, 129, 0, 0, 255, 130]) {
  return new Uint8Array([...text('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 2\n'), ...pixels])
}

export function exr() {
  const attribute = (name: string, type: string, data: number[]) => [
    ...text(name),
    0,
    ...text(type),
    0,
    ...word(data.length),
    ...data,
  ]
  const channels = ['B', 'G', 'R'].flatMap((name) => text(name).concat(0, [2, 0, 1, 1].flatMap(word)))
  const bounds = [0, 0, 1, 0].flatMap(word)
  const header = [
    ...word(20000630),
    ...word(2),
    ...attribute('channels', 'chlist', [...channels, 0]),
    ...attribute('compression', 'compression', [0]),
    ...attribute('dataWindow', 'box2i', bounds),
    ...attribute('displayWindow', 'box2i', bounds),
    ...attribute('lineOrder', 'lineOrder', [0]),
    ...attribute('pixelAspectRatio', 'float', scalar(1)),
    ...attribute('screenWindowCenter', 'v2f', [...scalar(0), ...scalar(0)]),
    ...attribute('screenWindowWidth', 'float', scalar(1)),
    0,
  ]
  const scanline = [0.25, 0, 2, 4, 0, 0.5].flatMap(scalar)
  return new Uint8Array([
    ...header,
    ...word(header.length + 8),
    ...word(0),
    ...word(0),
    ...word(scanline.length),
    ...scanline,
  ])
}
