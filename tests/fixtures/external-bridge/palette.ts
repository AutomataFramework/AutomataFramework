import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstUid, palette, writeContent, writePngChunks } from '@automataframework/core'
import type { BuildStep } from '@automataframework/tools'

const outputs = ['public/sample-colours.json', 'public/sample-atlas.png']
const colours = Array.from(
  { length: 8 },
  (_, index) => '#' + [4, 2, 1].map((bit) => (index & bit ? 'ff' : '00')).join(''),
)

// A single stored block keeps the PNG independent of the host compressor.
function stored(bytes: Uint8Array) {
  const length = bytes.length
  const stream = new Uint8Array(length + 11)
  stream.set([120, 1, 1, length, length >> 8, ~length, ~length >> 8])
  stream.set(bytes, 7)
  let low = 1,
    high = 0
  for (const byte of bytes) {
    low = (low + byte) % 65521
    high = (high + low) % 65521
  }
  new DataView(stream.buffer).setUint32(length + 7, high * 65536 + low)
  return stream
}

function atlas() {
  const side = 32
  const rows = new Uint8Array(side * (1 + side * 4))
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const tile = (x >> 4) + 2 * (y >> 4)
      const light = ((x >> 2) ^ (y >> 2)) & 1
      const rgb = parseInt(colours[tile + 4 * light]!.slice(1), 16)
      rows.set([rgb >> 16, rgb >> 8, rgb, 255], y * (1 + side * 4) + 1 + x * 4)
    }
  return writePngChunks([
    { type: 'IHDR', data: Uint8Array.of(0, 0, 0, side, 0, 0, 0, side, 8, 6, 0, 0, 0) },
    { type: 'IDAT', data: stored(rows) },
    { type: 'IEND', data: new Uint8Array() },
  ])
}

export const pictures: BuildStep = {
  name: 'sample-pictures',
  watch: ['palette.ts'],
  outputs,
  async run(_, { folder }) {
    const id = 'sample-colours'
    const data = { kind: 'palette', format: 1, id, uid: firstUid('palette', id), colours }
    mkdirSync(join(folder, 'public'), { recursive: true })
    writeFileSync(join(folder, outputs[0]!), writeContent(palette, data))
    writeFileSync(join(folder, outputs[1]!), atlas())
    return { ok: true, files: outputs }
  },
}
