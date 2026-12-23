import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadPalette, readPalette, resurrect64, toPalette } from '../../../src/index.ts'

// A small seeded random source (mulberry32), so every run tries the same 200 pictures.
function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hex = (r: number, g: number, b: number) => [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')

test('resurrect64 is one frozen preset of 64 different colours', () => {
  expect(readPalette('resurrect64')).toBe(resurrect64)
  expect(loadPalette('resurrect64')).toBe(resurrect64)
  expect(Object.isFrozen(resurrect64)).toBe(true)
  expect(resurrect64).toHaveLength(64)
  expect(new Set(resurrect64).size).toBe(64)
  for (const colour of resurrect64) expect(colour).toMatch(/^#[0-9a-f]{6}$/)
})

test('readers preserve the order of custom colours with or without a hash', () => {
  const colours = ['#A0B1C2', '0033ff']
  for (const input of [colours, { colours }]) {
    expect(readPalette(input)).toEqual(['#a0b1c2', '#0033ff'])
    expect(readPalette(JSON.stringify(input))).toEqual(['#a0b1c2', '#0033ff'])
    expect(loadPalette(input)).toEqual(['#a0b1c2', '#0033ff'])
  }
  expect(colours).toEqual(['#A0B1C2', '0033ff'])
  const picture = { width: 2, height: 1, rgba: Uint8Array.of(160, 177, 193, 255, 0, 51, 254, 128) }
  expect(toPalette(picture, colours).rgba).toEqual(Uint8Array.of(160, 177, 194, 255, 0, 51, 255, 255))
})

test('empty palettes and malformed colours fail before conversion', () => {
  for (const input of [null, {}, { colours: [] }, [123456], ['#fff'], ['abcdef00'], ['#12345g'], ['##112233']])
    expect(() => readPalette(input)).toThrow()
  const picture = { width: 1, height: 1, rgba: new Uint8Array(4) }
  expect(() => toPalette(picture, [])).toThrow('nonempty')
  expect(() => toPalette(picture, ['blue'])).toThrow('#rrggbb')
})

test('loadPalette reads local JSON lists and objects and rejects escapes and symbolic links', () => {
  const root = mkdtempSync(join(tmpdir(), 'palettes-'))
  try {
    const directory = join(root, 'brief')
    mkdirSync(join(directory, 'inks'), { recursive: true })
    const colours = ['#ABCDEF', '000000']
    for (const value of [colours, { colours }]) {
      writeFileSync(join(directory, 'inks/ink.json'), JSON.stringify(value))
      expect(loadPalette('inks/ink.json', directory)).toEqual(['#abcdef', '#000000'])
    }
    const outside = join(root, 'outside.json')
    writeFileSync(outside, JSON.stringify(colours))
    symlinkSync(join(directory, 'inks'), join(directory, 'linked'), 'junction')
    for (const path of [outside, '../outside.json', '..\\outside.json', 'inks/../../outside.json', 'linked/ink.json'])
      expect(() => loadPalette(path, directory)).toThrow('local palette JSON')
    writeFileSync(join(directory, 'ink.txt'), JSON.stringify(colours))
    expect(() => loadPalette('ink.txt', directory)).toThrow('local palette JSON')
    writeFileSync(join(directory, 'bad.json'), '{"colours":["red"]}')
    expect(() => loadPalette('bad.json', directory)).toThrow('#rrggbb')
    writeFileSync(join(directory, 'bad.json'), '[')
    expect(() => loadPalette('bad.json', directory)).toThrow(SyntaxError)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('property: over 200 seeded pictures, the palette step leaves only Resurrect 64 colours, fully solid or fully clear', () => {
  const palette = new Set(resurrect64)
  const next = random(20261127)
  for (let n = 0; n < 200; n++) {
    const width = 1 + Math.floor(next() * 40)
    const height = 1 + Math.floor(next() * 40)
    const rgba = Uint8Array.from({ length: width * height * 4 }, () => Math.floor(next() * 256))
    const out = toPalette({ width, height, rgba }, resurrect64)
    expect([out.width, out.height]).toEqual([width, height])
    for (let i = 0; i < out.rgba.length; i += 4) {
      const [r = 0, g = 0, b = 0, a = 0] = out.rgba.subarray(i, i + 4)
      if (a === 0) expect([r, g, b]).toEqual([0, 0, 0])
      else {
        expect(a).toBe(255)
        expect(palette.has('#' + hex(r, g, b))).toBe(true)
      }
      // Solid stays solid and clear stays clear.
      expect(a === 255).toBe((rgba[i + 3] ?? 0) >= 128)
    }
  }
})

test('a colour already in the palette keeps its exact value', () => {
  const rgba = Uint8Array.from(resurrect64.flatMap((colour) => Array.from(Buffer.from(colour.slice(1) + 'ff', 'hex'))))
  expect(toPalette({ width: resurrect64.length, height: 1, rgba }, resurrect64).rgba).toEqual(rgba)
})
