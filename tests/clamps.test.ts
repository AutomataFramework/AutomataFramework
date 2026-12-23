// Step 10a, criteria 14 to 16 (DRY: one clamp, one step rate, one length). A hand-written clamp is a `Math.min` holding a
// `Math.max`, or the other way round; core's `clamp` says it once. The game's 60 steps a second is `ticksPerSecond`
// (with `ticksFromSeconds` and `secondsFromTicks`), written once in core's `timers/timers.ts`. A length is core's
// `length2D` or `distance2D`, a square root, never `Math.hypot`, whose last digit may differ between browser engines.
// This reads every package's `src`, the starter's and the test game's, and names each line that writes one by hand.
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = join(import.meta.dir, '..')

/** The folders a game or the framework runs from. */
const folders = [
  ...readdirSync(join(root, 'packages')).flatMap((name) => {
    if (name !== 'examples-3d') return [join('packages', name, 'src')]
    return readdirSync(join(root, 'packages', name), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !['node_modules', 'dist'].includes(entry.name))
      .map((entry) => join('packages', name, entry.name, 'src'))
  }),
  'packages/create-automata/template/src',
  'packages/create-automata/template-3d/src',
  'packages/shell/tests/fixtures/test-game/src',
]

/** Where each kind may be written: the helper's own file. */
const home: Record<Kind, string> = {
  clamp: 'packages/core/src/features/maths/numbers.ts',
  'step rate': 'packages/core/src/features/timers/timers.ts',
  'Math.hypot': 'packages/core/src/features/maths/vector-2d.ts',
}

/** Lines that look like one but are not, by file and a piece of the line, each with its reason. */
const notOne: { file: string; holds: string; why: string }[] = [
  {
    file: 'packages/shell/src/features/theme/corner.ts',
    holds: 'Math.max(0, Math.min(size + grow,',
    why: 'the least of three, kept at 0 or more: not one value held between two ends',
  },
  {
    file: 'packages/shell/src/features/card-place/place.ts',
    holds: 'Math.max(0, Math.min(bottom, picture.bottom) - Math.max(top, picture.top))',
    why: 'how much two spans overlap, 0 when they do not',
  },
  {
    file: 'packages/shell/src/features/card-place/place.ts',
    holds: 'Math.max(0, box.bottom - Math.min(...inBox',
    why: "the card's lift above the highest pad, 0 when none is in the box",
  },
  {
    file: 'packages/shell/src/features/fit/fit.ts',
    holds: 'Math.max(1, Math.min(safe.top + safe.height, room) - safe.top)',
    why: 'the safe box cut at the room above the thumbs, then at least 1 px tall',
  },
  { file: 'packages/shell/src/features/page/version.ts', holds: '10 * 60 * 1000', why: 'seconds in a minute' },
  { file: 'packages/shell/src/features/settings/settings.ts', holds: 'music: 60,', why: "the music's first volume" },
  {
    file: 'packages/shell/tests/fixtures/test-game/src/game.ts',
    holds: '170 + number * 60',
    why: "a player's place in pixels",
  },
]

type Kind = 'clamp' | 'step rate' | 'Math.hypot'

/** The kinds `line` writes by hand, but a clamp: that one may be wrapped over lines, so `clampLines` reads whole files. */
export function written(line: string): Kind[] {
  const kinds: Kind[] = []
  if (/1000 \/ 60\b|= 60\b|[/*] 60\b|\b60 \*|:\s*60\b/.test(line)) kinds.push('step rate')
  if (/Math\.hypot\(/.test(line)) kinds.push('Math.hypot')
  return kinds
}

/**
 * The lines, counted from 1, where a clamp starts in `text`: a `Math.min` whose own brackets hold a `Math.max`, or the
 * other way round, however many lines the formatter wraps it over.
 */
export function clampLines(text: string): number[] {
  const starts = new Set<number>()
  for (const call of text.matchAll(/Math\.(min|max)\(/g)) {
    const other = call[1] === 'min' ? 'Math.max(' : 'Math.min('
    let depth = 0
    let end = call.index + call[0].length - 1
    for (; end < text.length; end += 1) {
      if (text[end] === '(') depth += 1
      else if (text[end] === ')' && (depth -= 1) === 0) break
    }
    if (text.slice(call.index, end).includes(other)) starts.add(text.slice(0, call.index).split('\n').length)
  }
  return [...starts]
}

function files(folder: string): string[] {
  return readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ts|svelte)$/.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
}

/** A comment line: one that starts `//`, or a line of a block comment. */
const comment = (line: string): boolean => /^(\/\/|\/?\*)/.test(line.trimStart())

/** Every line that writes one by hand, as "file:line: kind: text". */
function found(): string[] {
  const lines: string[] = []
  for (const file of folders.flatMap(files)) {
    const text = readFileSync(join(root, file), 'utf8')
    const clamps = new Set(clampLines(text))
    text.split('\n').forEach((line, index) => {
      const kinds: Kind[] = [...(clamps.has(index + 1) ? ['clamp' as const] : []), ...written(line)]
      for (const kind of kinds) {
        if (home[kind] === file || comment(line)) continue
        if (notOne.some((one) => one.file === file && line.includes(one.holds))) continue
        lines.push(`${file}:${index + 1}: ${kind}: ${line.trim()}`)
      }
    })
  }
  return lines
}

test('the finder knows a clamp, a step rate and Math.hypot when it sees one, and leaves plain sums alone', () => {
  expect(clampLines('const x = Math.min(10, Math.max(0, value))')).toEqual([1])
  expect(clampLines('at.x = Math.max(Math.min(at.x, right), 0)')).toEqual([1])
  expect(
    clampLines(
      'const a = 1\nconst b = (value: number, least: number): number =>\n  Math.min(\n    1,\n    Math.max(least, value),\n  )',
    ),
  ).toEqual([3])
  expect(clampLines('const least = Math.min(a, Math.min(b, c))')).toEqual([])
  expect(clampLines('const a = Math.min(x, y)\nconst b = Math.max(0, size - 600)')).toEqual([])
  expect(written('const stepMs = 1000 / 60')).toEqual(['step rate'])
  expect(written('const perSecond = 60')).toEqual(['step rate'])
  expect(written('const at = tick / 60')).toEqual(['step rate'])
  expect(written('ticksLeft: level.seconds * 60,')).toEqual(['step rate'])
  expect(written('output.addVideoTrack(video, { frameRate: 60 })')).toEqual(['step rate'])
  expect(written('const length = Math.hypot(x, y)')).toEqual(['Math.hypot'])
  expect(written('const most = Math.max(0, size - 600)')).toEqual([])
  expect(written('const late = 600')).toEqual([])
})

test('14 to 16: no clamp, 60-a-second number or Math.hypot is written by hand outside its helper', () => {
  expect(found()).toEqual([])
})

test('every line on the written list is still there to need it', () => {
  const unused = notOne.filter(({ file, holds }) => !readFileSync(join(root, file), 'utf8').includes(holds))
  expect(unused.map(({ file, holds }) => `${file}: ${holds}`)).toEqual([])
})
