// `automata mcp` runs on Node and lives a long time: each read of the game takes the game's own files as they are now,
// and keeps its packages as one copy. The Bun route is covered by the play and check tests in `features/commands`.
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { freshAddress } from '../../src/lib/fresh-import.ts'

const freshImport = fileURLToPath(new URL('../../src/lib/fresh-import.ts', import.meta.url))

test('a relative import from a file read fresh takes the same read', () => {
  expect(freshAddress('./start.ts', 'file:///game/src/game.ts?read=3', 'file:///game/src/start.ts')).toBe(
    'file:///game/src/start.ts?read=3',
  )
})

test('a package, and an import from a file not read fresh, keep their plain address', () => {
  const core = 'file:///game/node_modules/@automataframework/core/dist/index.js'
  expect(freshAddress('@automataframework/core', 'file:///game/src/game.ts?read=3', core)).toBe(core)
  expect(freshAddress('./systems.js', core, core.replace('index', 'systems'))).toBe(core.replace('index', 'systems'))
  expect(freshAddress('node:fs', 'file:///game/src/game.ts?read=3', 'node:fs')).toBe('node:fs')
})

test('on Node: a changed file that the game imports is read fresh, its packages stay one copy, and only what the caller prints reaches standard output', () => {
  const game = mkdtempSync(join(tmpdir(), 'fresh-'))
  mkdirSync(join(game, 'src'))
  mkdirSync(join(game, 'node_modules', 'shared'), { recursive: true })
  writeFileSync(
    join(game, 'node_modules', 'shared', 'package.json'),
    '{ "name": "shared", "type": "module", "main": "index.js" }',
  )
  writeFileSync(join(game, 'node_modules', 'shared', 'index.js'), 'export const box = {}\n')
  writeFileSync(join(game, 'src', 'start.ts'), 'export const start = 20\n')
  writeFileSync(
    join(game, 'src', 'game.ts'),
    "import { start } from './start.ts'\nimport { box } from 'shared'\nexport const game = { start, box }\n",
  )
  const script = `
import { writeFileSync } from 'node:fs'
import { importFresh } from ${JSON.stringify(freshImport)}
const file = ${JSON.stringify(join(game, 'src', 'game.ts'))}
const first = (await importFresh(file)).game
writeFileSync(${JSON.stringify(join(game, 'src', 'start.ts'))}, 'export const start = 33\\n')
const second = (await importFresh(file)).game
console.log(JSON.stringify({ first: first.start, second: second.start, oneBox: first.box === second.box }))
`
  const said = execFileSync('node', ['--input-type=module', '-e', script], {
    cwd: game,
    encoding: 'utf8',
  })
  const lines = said.trim().split('\n')
  expect(lines.map((line) => JSON.parse(line))).toEqual([{ first: 20, second: 33, oneBox: true }])
})
