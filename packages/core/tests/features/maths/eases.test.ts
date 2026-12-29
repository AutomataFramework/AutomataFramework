import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clampLines } from '../../../../../tests/lib/clamp-lines.ts'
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
const forbidden = /Math\.(sin|cos|tan|asin|acos|atan|atan2|pow|exp|log|hypot|random)\b|\*\*|\b(Date|performance)\b/

const withoutComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

function cameraForbidden(code: string) {
  return [...(code.match(/\b60\b/g) ?? []), ...clampLines(code).map((line) => 'clamp on line ' + line)]
}

const source = join(import.meta.dir, '../../../src')

test('no helper uses a trig, power, log or hypot call, `**`, Math.random or a clock', () => {
  const helpers = ['numbers', 'dynamics', 'camera-shake', '../../cloth/src/strands'].flatMap((folder) =>
    readdirSync(join(source, folder)).map((file) => folder + '/' + file),
  )
  const camera = '../../2d/src/camera'
  const files = readdirSync(join(source, camera), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => camera + '/' + file)
  expect(files.length).toBeGreaterThan(0)
  const found = [...helpers, 'feedback-requests/hints.ts', ...files].flatMap((file) => {
    const code = withoutComments(readFileSync(join(source, file), 'utf8'))
    const matches: string[] = code.match(new RegExp(forbidden, 'g')) ?? []
    if (files.includes(file) || file.startsWith('../../cloth/src/strands/')) matches.push(...cameraForbidden(code))
    return matches.map((match) => [file, match])
  })
  expect(found).toEqual([])
})

test('the guard does catch what it looks for, outside comments only', () => {
  expect(forbidden.test(withoutComments('/** A doc. */ const x = 1 // never Math.hypot'))).toBe(false)
  for (const planted of ['Math.sin(a)', 'Math.hypot(x, y)', 'x ** 2', 'Math.random()', 'Date.now()', 'Math.pow(a, 3)'])
    expect([planted, forbidden.test(planted)]).toEqual([planted, true])
  for (const planted of [
    'ticks / 60',
    'Math.min(Math.max(x, a), b)',
    'Math.max(Math.min(x, b), a)',
    'Math.min(b, Math.max(x, a))',
    'Math.min(limit(x), Math.max(a, b))',
    'Math.max (limit(x), Math.min (a, b))',
  ])
    expect(cameraForbidden(planted)).toHaveLength(1)
  expect(cameraForbidden('Math.min(limit(x), y) + Math.max(a, b)')).toEqual([])
  expect(forbidden.test('Math.sqrt(x * x + y * y)')).toBe(false)
})
