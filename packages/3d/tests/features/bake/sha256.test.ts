import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 as nodeCrc32 } from 'node:zlib'
import { seededRandom } from '@automataframework/core'
import { bakeDigest, joinBytes, readRgba } from '../../../src/bake.ts'
import { image } from '../../lib/glb.ts'
import { crc32 } from '../../../src/bake/read.ts'

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')

test('bake digests match Node for every base figure model and UTF-8 text', () => {
  const models = join(import.meta.dirname, '../../../../base-figures/models')
  const files = readdirSync(models, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const bytes = readFileSync(join(file.parentPath, file.name))
    expect(bakeDigest(bytes), file.name).toBe(sha256(bytes))
  }
  const text = 'caf\u00e9 \u{1f332}'
  expect(bakeDigest(text)).toBe(sha256(text))
})

test('SHA-256 and PNG CRC-32 match Node for 1,000 seeded inputs from 0 to 4,096 bytes', () => {
  const random = seededRandom(42)
  for (let sample = 0; sample < 1000; sample++) {
    const length = Math.floor((sample * 4096) / 999)
    const bytes = new Uint8Array(length)
    for (let index = 0; index < length; index++) bytes[index] = random() * 256
    expect(bakeDigest(bytes), String(length)).toBe(sha256(bytes))
    expect(crc32(bytes), String(length)).toBe(nodeCrc32(bytes))
  }
})

test('joining bytes copies only the selected ranges in order', () => {
  const bytes = new Uint8Array([1, 2, 3])
  const result = joinBytes([bytes.subarray(1), bytes.subarray(0, 1)])
  bytes.fill(0)
  expect(result).toEqual(new Uint8Array([2, 3, 1]))
  expect(joinBytes([])).toEqual(new Uint8Array())
})

test('PNG decoding rejects a bad zlib checksum even when the chunk CRC is correct', () => {
  const png = Buffer.from(image)
  const start = png.indexOf('IDAT')
  const end = start + 4 + png.readUInt32BE(start - 4)
  png[end - 1] = png[end - 1]! ^ 1
  png.writeUInt32BE(nodeCrc32(png.subarray(start, end)), end)
  expect(() => readRgba(png)).toThrow('is not a valid PNG')
})
