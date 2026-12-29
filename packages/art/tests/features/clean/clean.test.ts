import { checkPixelArt, cleanPixelArt, glbPictures, type Picture } from '../../../src/pixel-cleanup/index.ts'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { main } from '../../../src/bin.ts'
import { decodePng, encodePng } from '../../../src/lib/png.ts'
import assert from 'node:assert/strict'
import { COLOURS, blownUp } from './blown-up.ts'
import { clean } from '../../../src/make/clean/clean.ts'

test('The cleaner shrinks a noisy 8x picture back to its real pixels', async () => {
  const { png, cells } = blownUp()
  const out = await clean(png)
  assert.deepEqual(out.scale, 8)
  assert.deepEqual([out.width, out.height], [16, 16])
  // Each pixel is its cell's colour, give or take the noise.
  const wrong = cells.filter((c, i) => {
    const want = COLOURS[c] ?? [0, 0, 0]
    return [0, 1, 2].some((k) => Math.abs((out.rgba[i * 4 + k] ?? 0) - (want[k] ?? 0)) > 3)
  })
  assert.deepEqual(wrong, [])
})

function draw(size: number, colour: (x: number, y: number) => number): Picture {
  const rgba = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const rgb = colour(x, y)
      rgba.set([rgb >> 16, rgb >> 8, rgb, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, rgba }
}

const gridColour = (x: number, y: number) => [0x203040, 0xe04050, 0xf0d080, 0x40a060][(x * 7 + y + ((x * y) % 3)) % 4]!
test('fractional cells at 10.24 pixels retain every colour without drift', async () => {
  const input = draw(512, (x, y) => gridColour(Math.floor((x + 0.5) / 10.24), Math.floor((y + 0.5) / 10.24)))
  for (const result of await Promise.all([
    cleanPixelArt(input, { maxColours: 4 }),
    cleanPixelArt(input, { maxColours: 4, cell: 10.24 }),
  ])) {
    assert.deepEqual(result.report.cell, { width: 10.24, height: 10.24 })
    assert.deepEqual(result.picture, draw(50, gridColour))
  }
})

test('2,000 colours are refused and quantized deterministically, even above the old bypass limit', async () => {
  const raw = draw(50, (x, y) => ((y * 50 + x) % 2000) * 7919)
  const request = { cell: 1, maxColours: 16 }
  assert.ok(checkPixelArt(raw, request)[0]?.message.includes('2000'))
  const result = await cleanPixelArt(raw, request)
  assert.deepEqual(result.report.uniqueColours, 16)
  assert.deepEqual(checkPixelArt(result.picture, request), [])
  assert.deepEqual(await cleanPixelArt(raw, request), result)
  const larger = await cleanPixelArt(raw, { ...request, maxColours: 1024 })
  assert.ok(larger.report.uniqueColours <= 1024)
})

test('cell: 1 leaves colour, palette and alpha checks active', async () => {
  const raw = draw(4, (x) => (x === 0 ? 0xfe0010 : 0x0008ff))
  raw.rgba[3] = 127
  const request = { cell: 1, maxColours: 1, palette: ['#0000FF'] }
  assert.deepEqual(
    checkPixelArt(raw, request).map((problem) => problem.rule),
    ['colours', 'palette', 'alpha'],
  )
  const result = await cleanPixelArt(raw, request)
  assert.deepEqual(result.report, {
    width: 4,
    height: 4,
    cell: { width: 1, height: 1 },
    uniqueColours: 1,
    palette: ['#0000ff'],
    partlyClearPixels: 0,
  })
  assert.deepEqual(result.picture.rgba.slice(0, 8), Uint8Array.of(0, 0, 0, 0, 0, 0, 255, 255))
  assert.deepEqual(checkPixelArt(result.picture, request), [])
  assert.deepEqual(raw.rgba[3], 127)
})

test('rule 4 needs repeated aligned changes unless the raw cell is known', () => {
  const tile = draw(16, (x) => (x < 8 ? 0x885500 : 0x00aa44))
  const blocks = (size: number) =>
    draw(16 * size, (x, y) =>
      COLOURS[blownCells[Math.floor(y / size) * 16 + Math.floor(x / size)]!]!.reduce((rgb, c) => rgb * 256 + c, 0),
    )
  const blownCells = blownUp().cells
  const request = { maxColours: 4 }
  for (const input of [tile, draw(32, () => 42), draw(32, (x) => (x === 10 ? 255 : 0)), blocks(2)])
    assert.deepEqual(checkPixelArt(input, request), [])
  assert.deepEqual(
    checkPixelArt(
      draw(16, () => 1),
      { ...request, cell: 8 },
    ),
    [],
  )
  assert.deepEqual(checkPixelArt(tile, { ...request, cell: 1 }), [])
  const problem = checkPixelArt(tile, { ...request, cell: 8 })[0]!
  assert.ok(problem.message.includes('cell: 1'))
  assert.ok(problem.fix.includes('cell: 1'))
  const enlarged = blocks(8)
  for (const settings of [request, { ...request, cell: 8 }])
    assert.deepEqual(
      checkPixelArt(enlarged, settings).map((p) => p.rule),
      ['cell'],
    )
  enlarged.rgba[0] = 99
  assert.deepEqual(checkPixelArt(enlarged, { maxColours: 5, cell: 8 }), [])
})

test('A-32 truncated model headers report the expected format', () => {
  for (const length of [0, 12, 19])
    assert.throws(() => glbPictures(new Uint8Array(length)), new Error('Use a binary glTF 2 model.'))
})

test('the public pixels entry bundles for a browser without Node modules', async () => {
  const code = await bundle('@automataframework/art/pixels')
  assert.ok(code.includes('cleanPixelArt'))
  assert.ok(!code.includes('node:'))
})

test('uneven cells follow drawn edges across a drifting grid', async () => {
  const bands = Array.from({ length: 16 }, (_, index) => Array<number>(index % 4 < 2 ? 18 : 14).fill(index)).flat()
  const input = draw(256, (x, y) => gridColour(bands[x]!, bands[y]!))
  const result = await cleanPixelArt(input, { maxColours: 4, cell: 16 })
  assert.deepEqual(result.picture, draw(16, gridColour))
})

test('a free one-colour palette uses the Oklab centroid and a fixed palette keeps exact entries', async () => {
  const input = draw(2, (x) => (x ? 0xffffff : 0))
  const free = await cleanPixelArt(input, { cell: 1, maxColours: 1 })
  assert.deepEqual(free.report.palette, ['#636363'])
  const fixed = await cleanPixelArt(input, { cell: 1, maxColours: 2, palette: ['#fdfdfd', '#050505'] })
  assert.deepEqual(fixed.report.palette, ['#050505', '#fdfdfd'])
})

test('local cleanup writes cell 1 only for a shrunk tile that still looks enlarged', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tile-'))
  try {
    const file = join(folder, 'tile.png')
    const sidecar = join(folder, 'tile.art.json')
    const raw = draw(128, (x) => (x < 64 ? 0x885500 : 0x00aa44))
    writeFileSync(file, encodePng(128, 128, raw.rgba))
    writeFileSync(sidecar, JSON.stringify({ maxColours: 2, cell: 8 }))
    assert.equal(await main(['clean', file], {}, () => {}), 0)
    const finished = decodePng(readFileSync(file))
    assert.deepEqual(
      finished,
      draw(16, (x) => (x < 8 ? 0x885500 : 0x00aa44)),
    )
    assert.equal(JSON.parse(readFileSync(sidecar, 'utf8')).cell, 1)
    assert.equal(await main(['clean', file], {}, () => {}), 0)
    assert.deepEqual(decodePng(readFileSync(file)), finished)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
