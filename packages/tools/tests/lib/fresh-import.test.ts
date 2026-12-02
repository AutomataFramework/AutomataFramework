// `automata mcp` runs on Node and lives a long time: each read of the game takes the game's own files as they are now,
// and keeps its packages as one copy. The Bun route is covered by the play and check tests in `features/commands`.
import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { forgetsOnBun, freshAddress } from '../../src/lib/fresh-import.ts'

const freshImport = fileURLToPath(new URL('../../src/lib/fresh-import.ts', import.meta.url))

test('a relative import from a file read fresh takes the same read', () => {
  expect(freshAddress('./start.ts', 'file:///game/src/game.ts?read=3', 'file:///game/src/start.ts', '/game')).toBe(
    'file:///game/src/start.ts?read=3',
  )
})

test('a package, and an import from a file not read fresh, keep their plain address', () => {
  const core = 'file:///game/node_modules/@automataframework/core/dist/index.js'
  expect(freshAddress('@automataframework/core', 'file:///game/src/game.ts?read=3', core, '/game')).toBe(core)
  expect(freshAddress('./systems.js', core, core.replace('index', 'systems'), '/game')).toBe(
    core.replace('index', 'systems'),
  )
  expect(freshAddress('node:fs', 'file:///game/src/game.ts?read=3', 'node:fs', '/game')).toBe('node:fs')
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

test('only the game folder, outside its node_modules, is read fresh', () => {
  const parent = 'file:///game/src/game.ts?read=3'
  // A file a game reaches by a relative path into its own packages, or outside its folder, keeps one copy.
  const byPath = 'file:///game/node_modules/@automataframework/core/dist/index.js'
  expect(freshAddress('../node_modules/@automataframework/core/dist/index.js', parent, byPath, '/game')).toBe(byPath)
  expect(freshAddress('../../tools/src/index.ts', parent, 'file:///tools/src/index.ts', '/game')).toBe(
    'file:///tools/src/index.ts',
  )
  // A folder named like the game's, beside it, is not the game.
  expect(freshAddress('../../game-two/a.ts', parent, 'file:///game-two/a.ts', '/game')).toBe('file:///game-two/a.ts')
  expect(freshAddress('./start.ts', parent, 'file:///game/src/start.ts', '/game')).toBe(
    'file:///game/src/start.ts?read=3',
  )
})

test('on Bun: only the game own files leave the cache, never its packages or the tools own files', () => {
  const tools = '/repo/packages/tools'
  expect(forgetsOnBun('/game/src/game.ts', '/game', tools)).toBe(true)
  expect(forgetsOnBun('/game/node_modules/koota/dist/index.js', '/game', tools)).toBe(false)
  expect(forgetsOnBun('/game-two/src/game.ts', '/game', tools)).toBe(false)
  // A game folder that holds the tools (the tools run from the folder above) keeps the tools as one copy.
  expect(forgetsOnBun('/repo/packages/tools/src/lib/fresh-import.ts', '/repo', tools)).toBe(false)
  expect(forgetsOnBun('/repo/src/game.ts', '/repo', tools)).toBe(true)
})

test('on Node: a game reached through a linked folder (as a Mac temporary folder is) is read fresh too', () => {
  const real = mkdtempSync(join(tmpdir(), 'fresh-real-'))
  const linked = join(mkdtempSync(join(tmpdir(), 'fresh-link-')), 'game')
  symlinkSync(real, linked)
  mkdirSync(join(real, 'src'))
  writeFileSync(join(real, 'src', 'start.ts'), 'export const start = 20\n')
  writeFileSync(join(real, 'src', 'game.ts'), "import { start } from './start.ts'\nexport const game = { start }\n")
  const script = `
import { writeFileSync } from 'node:fs'
import { importFresh } from ${JSON.stringify(freshImport)}
const file = ${JSON.stringify(join(linked, 'src', 'game.ts'))}
const first = (await importFresh(file)).game
writeFileSync(${JSON.stringify(join(linked, 'src', 'start.ts'))}, 'export const start = 33\\n')
const second = (await importFresh(file)).game
console.log(JSON.stringify({ first: first.start, second: second.start }))
`
  const said = execFileSync('node', ['--input-type=module', '-e', script], { cwd: linked, encoding: 'utf8' })
  expect(JSON.parse(said.trim())).toEqual({ first: 20, second: 33 })
})
