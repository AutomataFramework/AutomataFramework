import { crc32, deflateSync } from 'node:zlib'

const size = 8
function chunk(type: string, body: Uint8Array) {
  const data = Buffer.concat([Buffer.from(type, 'latin1'), body])
  const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(body.length)
  check.writeUInt32BE(crc32(data))
  return Buffer.concat([length, data, check])
}

/** A soft white dot, which every particle colours for itself. */
export function mote(): Uint8Array {
  const rows = Array.from({ length: size }, (_, y) =>
    Buffer.from([
      0,
      ...Array.from({ length: size }, (_unused, x) => {
        const inside = Math.sqrt((x - 3.5) ** 2 + (y - 3.5) ** 2) < 3.6
        return [255, 255, 255, inside ? 255 : 0]
      }).flat(),
    ]),
  )
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', new Uint8Array()),
  ])
}
