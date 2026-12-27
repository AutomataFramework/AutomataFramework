import { test, expect, afterAll } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { bakeModel } from '@automataframework/3d/bake'
import { bendyFull, bendyFull87, bendyHeavy, checked } from '../../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../../packages/3d/tests/lib/glb.ts'
import { jpeg } from '../../packages/world-builder/tests/fixture.ts'

const directory = mkdtempSync(join(tmpdir(), 'gate-'))
afterAll(() => rmSync(directory, { recursive: true, force: true }))
function standingFigure(input = bendyFull(), metres = 1.76) {
  // The original mesh spans 2.925 units with a half-scale armature.
  Object.assign(input.source.nodes[1]!, { scale: Array(3).fill((0.5 * metres) / 2.925) })
  return input
}

function gate(bytes: Buffer, bake: Buffer = bytes) {
  writeFileSync(join(directory, 'figure.glb'), bytes)
  const path = join(directory, 'figure.splat.glb')
  if (bake.length)
    writeFileSync(
      path,
      checked(
        bakeModel('figure.glb', bake, {
          seed: 1,
          count: 20000,
          density: { face: 4, hands: 3 },
          names: { names: 'humanoid' },
        }),
      ),
    )
  else rmSync(path, { force: true })
  const result = spawnSync('node', [resolve('scripts/check-base-figure-3d.ts'), 'figure.glb'], {
    cwd: directory,
    encoding: 'utf8',
  })
  expect(result.stdout).toBe('')
  expect(result.status).toBe(result.stderr ? 1 : 0)
  return result.stderr.trim().split('\n').filter(Boolean)
}

test('BASE-1 and BASE-3 accept baked bendyFull without writing and reject missing and stale bakes', () => {
  const input = standingFigure()
  const bytes = glb(input)
  expect(gate(bytes)).toEqual([])
  expect(readdirSync(directory).toSorted()).toEqual(['figure.glb', 'figure.splat.glb'])
  expect(gate(bytes, Buffer.alloc(0))).toEqual(['figure.splat.glb is not there.'])
  Object.assign(input.source.nodes[1]!, { name: 'New armature' })
  expect(gate(glb(input), bytes)).toEqual(['figure.splat.glb was baked from an older figure.glb or older settings.'])
}, 20000)

test('BASE-1 reports count and unused joints separately and resolves all landmarks', () => {
  expect(gate(glb(standingFigure(bendyFull87())))).toEqual([
    expect.stringContaining('87 joints'),
    expect.stringContaining('No point weighs root'),
  ])
  const input = standingFigure()
  Object.assign(
    input.source.nodes.find((node) => node.name === 'hand_r')!,
    { name: 'unknown' },
  )
  expect(gate(glb(input))).toEqual([expect.stringContaining('handRight')])
}, 15000)

test('BASE-1 checks metadata before the scene reader discards it', () => {
  const input = standingFigure()
  Object.assign(input.source.asset, { generator: 'Studio', copyright: 'Fixture' })
  Object.assign(input.source.nodes[1]!, { extras: {} })
  input.source.nodes.push({ name: 'unused', translation: [0, 0, 0] })
  input.source.images.push(input.source.images[0]!)
  input.source.bufferViews.push(input.source.bufferViews[0]!)
  const lines = gate(glb(input))
  expect(lines).toHaveLength(6)
  for (const field of ['generator', 'copyright', 'extras', 'unused nodes', 'unused images', 'unused buffer'])
    expect(lines.some((line) => line.includes(field))).toBe(true)
})

function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(name: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
function texture(size: number, distance: number) {
  const input = standingFigure()
  const view = input.source.bufferViews[input.source.images[0]!.bufferView]!

  const rows = Buffer.alloc((size + 1) * size, 128)
  for (let row = 0; row < size; row++) rows[row * (size + 1)] = 0
  rows[(size / 8) * (size + 1) + 1 + size / 8 + distance] = 0
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([word(size), word(size), Buffer.from([8, 0, 0, 0, 0])])),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  view.byteLength = png.length
  input.binary = Buffer.concat([
    input.binary.subarray(0, view.byteOffset),
    png,
    Buffer.alloc((4 - (png.length % 4)) % 4),
  ])
  input.source.buffers[0]!.byteLength = input.binary.length
  return glb(input)
}

test('BASE-1 checks both size limits and the eighth gutter texel', () => {
  expect(gate(glb(bendyHeavy())).some((line) => line.includes('4096'))).toBe(true)
  expect(gate(texture(512, 9))).toEqual([expect.stringContaining('512')])
  expect(gate(texture(1024, 8))).toEqual([expect.stringContaining('unpainted')])
  expect(gate(texture(1024, 9))).toEqual([])
}, 30000)

test('BASE-2 fills an unpainted eighth texel before the gate runs', () => {
  writeFileSync(join(directory, 'gap.glb'), texture(1024, 8))
  const result = spawnSync('node', [resolve('scripts/prepare-base-figure-3d.ts'), 'gap.glb', 'filled.glb'], {
    cwd: directory,
    encoding: 'utf8',
  })
  expect(result.status).toBe(0)
  expect(gate(readFileSync(join(directory, 'filled.glb')))).toEqual([])
}, 15000)

test('RST-6 rejects JPEG before checking a bake that cannot be made from it', () => {
  const input = standingFigure()
  const image = input.source.images[0]!
  const view = input.source.bufferViews[image.bufferView]!
  const bytes = jpeg('4:2:0')
  input.binary.set(bytes, view.byteOffset)
  view.byteLength = bytes.length
  image.mimeType = 'image/jpeg'
  expect(gate(glb(input), Buffer.alloc(0))).toEqual(['Save every figure texture as a PNG before checking it.'])
})

test('RST-6 measures skinned height on both sides of the allowed range', () => {
  for (const height of [1.2, 2.2]) expect(gate(glb(standingFigure(bendyFull(), height)))).toEqual([])
  for (const height of [0.9995, 2.21])
    expect(gate(glb(standingFigure(bendyFull(), height)))).toEqual([
      'The figure must stand between 1.2 and 2.2 metres in its rest pose.',
    ])
}, 20000)

test('RST-6 reports each mark or metadata field in one sentence', () => {
  for (const field of ['extras', 'generator', 'copyright']) {
    const input = standingFigure()
    Object.assign(input.source.asset, { [field]: field === 'extras' ? {} : 'Fixture' })
    expect(gate(glb(input))).toEqual(['The figure contains ' + field + ' metadata.'])
  }
  const input = standingFigure()
  Object.assign(input.source.materials[0]!, { name: 'Body_GENERATOR_01' })
  expect(gate(glb(input))).toEqual(['Replace the generator mark in a name with its role.'])
}, 30000)
