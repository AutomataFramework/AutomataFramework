import { crc32, deflateSync } from 'node:zlib'

const chunk = (name: string, data: Uint8Array) => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  out.set(body, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
/** A white picture whose clearness is worked out from the place, from -1 to 1 each way. */
function mask(wide: number, tall: number, strength: (across: number, along: number) => number): Uint8Array {
  const rows = Buffer.alloc((wide * 4 + 1) * tall)
  for (let y = 0; y < tall; y += 1)
    for (let x = 0; x < wide; x += 1) {
      const share = strength(((x + 0.5) / wide) * 2 - 1, ((y + 0.5) / tall) * 2 - 1)
      rows.set([255, 255, 255, Math.round(255 * Math.max(0, Math.min(1, share)))], y * (wide * 4 + 1) + 1 + x * 4)
    }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(wide, 0)
  head.writeUInt32BE(tall, 4)
  head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ])
}
export const pictures: Record<string, () => Uint8Array> = {
  soft: () =>
    mask(128, 128, (x, y) => {
      const far = Math.min(1, Math.hypot(x, y))
      return (1 - far) ** 2 * (1 + 2 * far)
    }),
  streak: () =>
    mask(32, 128, (x, y) => (1 - x ** 4) * Math.min(1, (1 - Math.abs(y)) * 2.2) * (0.8 + 0.2 * Math.cos(x * 9))),
  drop: () => mask(128, 128, (x, y) => (0.92 - Math.hypot(x, y)) * 5),
}
