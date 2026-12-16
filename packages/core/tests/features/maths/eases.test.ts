import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type EaseName, ease, eases, lerp, tween } from '../../../src/index.ts'

const names = Object.keys(eases) as EaseName[]

test('every ease: exactly 0 at 0 and exactly 1 at 1, and a share outside 0 to 1 is clamped first', () => {
  expect(names.toSorted() as string[]).toEqual(
    ['inCubic', 'inOutCubic', 'inOutQuad', 'inQuad', 'linear', 'outBack', 'outCubic', 'outQuad'].toSorted(),
  )
  for (const name of names) {
    expect([name, ease(name, 0)]).toEqual([name, 0])
    expect([name, ease(name, 1)]).toEqual([name, 1])
    expect([name, ease(name, -3)]).toEqual([name, 0])
    expect([name, ease(name, 7)]).toEqual([name, 1])
  }
})

test('the curves bend as their names say', () => {
  expect(ease('linear', 0.25)).toBe(0.25)
  expect(ease('inQuad', 0.5)).toBe(0.25)
  expect(ease('outQuad', 0.5)).toBe(0.75)
  expect(ease('inOutQuad', 0.5)).toBe(0.5)
  expect(ease('inCubic', 0.5)).toBe(0.125)
  expect(ease('outCubic', 0.5)).toBe(0.875)
  expect(ease('inOutCubic', 0.5)).toBe(0.5)
  // outBack goes past the end before it settles.
  expect(ease('outBack', 0.8)).toBeGreaterThan(1)
})

test('tween is lerp of the eased share, linear when no ease is named', () => {
  for (const name of names)
    for (const share of [-1, 0, 0.1, 0.33, 0.5, 0.9, 1, 2])
      expect([name, share, tween(-4, 12, share, name)]).toEqual([name, share, lerp(-4, 12, ease(name, share))])
  expect(tween(0, 10, 0.3)).toBe(lerp(0, 10, 0.3))
})

// A trig, power or log call may differ in its last digit between browser engines, which would split a replay.
const helperFolders = ['maths', 'timers', 'state-machine', 'hints']
const forbidden = /Math\.(sin|cos|tan|pow|exp|log|hypot|random)\b|\*\*|Date\.now|performance\.now|new Date/

const withoutComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

const features = join(import.meta.dir, '../../../src/features')
function sources(folder: string): string[] {
  const dir = join(features, folder)
  return readdirSync(dir).map((name) => join(dir, name))
}

test('no helper uses a trig, power, log or hypot call, `**`, Math.random or a clock', () => {
  // The dice live beside `random` in `game/random.ts`.
  const found = [...helperFolders.flatMap(sources), join(features, 'game/random.ts')].flatMap((file) =>
    [...withoutComments(readFileSync(file, 'utf8')).matchAll(new RegExp(forbidden, 'g'))].map((m) => [file, m[0]]),
  )
  expect(found).toEqual([])
})

test('the guard does catch what it looks for, outside comments only', () => {
  expect(forbidden.test(withoutComments('/** A doc. */ const x = 1 // never Math.hypot'))).toBe(false)
  for (const planted of ['Math.sin(a)', 'Math.hypot(x, y)', 'x ** 2', 'Math.random()', 'Date.now()', 'Math.pow(a, 3)'])
    expect([planted, forbidden.test(planted)]).toEqual([planted, true])
  expect(forbidden.test('Math.sqrt(x * x + y * y)')).toBe(false)
})
