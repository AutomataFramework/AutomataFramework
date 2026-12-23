import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { readRgba3D } from '@automataframework/3d/bake'
import { resurrect64 as artPalette } from '@automataframework/art'
import { resurrect64 as pixelPalette } from '@automataframework/art/pixels'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readdirSync, readFileSync, globSync } from 'node:fs'
import { join } from 'node:path'
import {
  writePng,
  prepareAsset3D,
  convertPicture3D,
  nearestColour3D,
  readPalette3D,
  resurrect64,
} from '../src/index.ts'
test('RST-109 one Resurrect 64 table and line-specific palette errors', () => {
  const root = join(import.meta.dirname, '../../..')
  const files = globSync('**/*.{ts,tsx,js,mjs,cjs,svelte}', {
    cwd: root,
    exclude: ['**/node_modules/**', '**/dist/**', '**/compiled/**', '**/test-results/**', 'packages/sample-3d/**'],
  })
  const tables = files.filter((file) => {
    const text = readFileSync(join(root, file), 'utf8').toLowerCase()
    return resurrect64.every((hex) => text.includes(hex.slice(1)))
  })
  assert.deepEqual(tables, [join('packages/art/src/palette/resurrect64.ts')])
  assert.equal(resurrect64, artPalette)
  assert.equal(resurrect64, pixelPalette)
  assert.equal(new Set(resurrect64).size, 64)
  assert.deepEqual(readPalette3D('resurrect64'), { ok: true, value: resurrect64 })
  const colours = ['#ffffff', '#aa00ff']
  for (const value of [colours, { colours }])
    for (const input of [value, JSON.stringify(value)])
      assert.deepEqual(readPalette3D(input), { ok: true, value: colours })
  const many = Array.from({ length: 257 }, (_, index) => '#' + index.toString(16).padStart(6, '0'))
  for (const [input, line] of [
    ['{\n"colours": []}', 2],
    ['[\n"#fff"]', 2],
    ['["#aabbcc",\n"#AABBCC"]', 2],
    [JSON.stringify(many, null, 2), 258],
  ] as const) {
    const result = readPalette3D(input, 'ink.json')
    assert.ok(!result.ok)
    assert.equal(result.problems[0]!.line, line)
    assert.equal(result.problems[0]!.file, 'ink.json')
  }
})
test('RST-109 Oklab distance, first tie, ordered dither and alpha', () => {
  const palette = ['#000000', '#ffffff']
  assert.equal(nearestColour3D(palette, '#707070'), '#ffffff')
  assert.equal(nearestColour3D(['#ABCDEF', '#abcdef'], '#abcdef'), '#ABCDEF')
  const pixels = new Uint8Array(8 * 8 * 4).fill(99)
  const input = { width: 8, height: 8, pixels }
  const copy = convertPicture3D(input, palette)
  const flat = convertPicture3D(input, palette, { dither: false })
  for (let i = 0; i < 64; i++) {
    assert.equal(copy.pixels[i * 4], ((i % 8) + Math.floor(i / 8)) % 2 ? 255 : 0)
    assert.equal(copy.pixels[i * 4 + 3], 99)
    assert.equal(flat.pixels[i * 4], flat.pixels[0])
  }
  assert.ok(pixels.every((value) => value === 99))
})

test('RST-77 asset preparation keeps the Vintage copy separate from deterministic palette copies', async () => {
  const settings = { class: 'albedo', id: 'tile' }
  const pixels = Uint8Array.from({ length: 32 * 32 * 4 }, (_, i) => [125, 90, 55, 255][i % 4]!)
  const plain = writePng({ width: 32, height: 32, pixels })
  const cwd = mkdtempSync(join(tmpdir(), 'palette-'))
  try {
    mkdirSync(join(cwd, 'intake'))
    writeFileSync(join(cwd, 'intake/tile.png'), plain)
    const five = ['#110011', '#7d5a37', '#775133', '#876544', '#ffffff']
    writeFileSync(join(cwd, 'five.json'), JSON.stringify({ colours: five }))
    const path = (kind: string) => join(cwd, 'public/textures/tile/tile.' + kind + '.png')
    async function check(palette: string | undefined, vintage: boolean) {
      const options = {
        ...settings,
        vintage,
        palette,
        file: 'intake/tile.png',
        origin: 'made by hand',
        clearance: '2026-12-20 I may ship it.',
      }
      const run = async () => {
        await prepareAsset3D(cwd, options)
        return readdirSync(join(cwd, 'public/textures/tile'))
          .filter((name) => name.endsWith('.png'))
          .toSorted()
          .map((name) => readFileSync(join(cwd, 'public/textures/tile', name)))
      }
      assert.deepEqual(await run(), await run())
      const names = readdirSync(join(cwd, 'public/textures/tile'))
      assert.equal(names.includes('tile.vintage.png'), vintage)
      assert.equal(names.includes('tile.palette.png'), !!palette)
      if (vintage) assert.deepEqual(readRgba3D(readFileSync(path('vintage'))).pixels, readRgba3D(plain).pixels)
      if (!palette) return
      const { pixels: converted } = readRgba3D(readFileSync(path('palette')))
      const colours = new Set<string>()
      for (let i = 0; i < converted.length; i += 4)
        colours.add('#' + Buffer.from(converted.subarray(i, i + 3)).toString('hex'))
      assert.ok(colours.size > 1)
      for (const hex of colours) assert.ok((palette === 'resurrect64' ? resurrect64 : five).includes(hex))
    }
    await check(undefined, true)
    await check('resurrect64', false)
    await check('resurrect64', true)
    await check('five.json', false)
    await check('five.json', true)
    await check(undefined, true)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
