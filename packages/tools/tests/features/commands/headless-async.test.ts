import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Play, replayPlay } from '@automataframework/core'
import { loadCode } from '../../../src/game-runner/load.ts'
import { cli } from '../../lib/tools.ts'

const gameFile = import.meta.resolve('../../fixtures/runner/physics-3d/src/game.ts')
const fixture = fileURLToPath(new URL('../', gameFile))

function project(source?: string) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'headless-'))
  cpSync(fixture, folder.path, { recursive: true })
  renameSync(join(folder.path, 'public/manifest.json'), join(folder.path, 'public/automata.json'))
  if (source) writeFileSync(join(folder.path, 'src/game.ts'), source)
  return folder
}

test('Node plays, records and replays a falling ball with look3D settings and no screen', async () => {
  using folder = project()
  const cwd = folder.path
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of ['core', 'physics']) {
    symlinkSync(join(import.meta.dirname, '../../../..', name), join(modules, name), 'junction')
  }
  const command = (...args: string[]) =>
    execFileSync('node', [join(import.meta.dirname, '../../../dist/bin.js'), ...args], { cwd, encoding: 'utf8' })
  const inputs = '[[30, {}]]'
  const played = command('play', '--inputs', inputs)
  expect(played).toContain('tick 30.')
  expect(JSON.parse(played.trim().split('\n').at(-1)!).height).toBeLessThan(2)
  expect(command('record', '--inputs', inputs, '--name', 'fall')).toContain('plays/fall.json')
  expect(command('replay')).toContain('All 1 plays end the same')

  const play: Play = JSON.parse(readFileSync(join(cwd, 'plays/fall.json'), 'utf8'))
  const loaded = await loadCode(cwd)
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  using host = loaded.value.host
  expect(loaded.value.manifest.look3D).toBe('vintage')
  expect(loaded.value.probe).toBeUndefined()
  const first = replayPlay(loaded.value.game, play, host)
  const second = replayPlay(loaded.value.game, play, host)
  expect(first.hash).toBe(play.end.hash)
  expect(second.hash).toBe(first.hash)
}, 30_000)

const game = '{ init: () => ({ ready: true }), update: state => state }'
test.each([
  `export const game = Promise.resolve(${game})`,
  `export function createGame() { return ${game} }`,
  `export async function createGame() { return ${game} }`,
  `export const game = ${game}; export function createGame() { throw Error('unused') }`,
])('play accepts %s', async (source) => {
  using folder = project(source)
  expect(await cli(folder.path, ['play', '--ticks', '1'])).toEqual({
    code: 0,
    said: 'It is still going at tick 1.\n{"ready":true}',
  })
})

test.each(['', 'async '])('%screateGame failures name the file and show only the first line', async (prefix) => {
  using folder = project(`export ${prefix}function createGame() { throw Error('No world.\\nDetails') }`)
  expect(await cli(folder.path, ['play'])).toEqual({
    code: 1,
    said: 'src/game.ts, line 1: The game code stopped before it could start: No world. Fix that, then try again.',
  })
})

test.each(['export const nothing = 1', 'export const createGame = 1'])(
  '%s explains both ways to share a game',
  async (source) => {
    using folder = project(source)
    const result = await cli(folder.path, ['play'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('export const game =')
    expect(result.said).toContain('export async function createGame()')
  },
)

test('the runner loads a probe separately and ignores imports in comments and strings', async () => {
  using folder = project(`// import './playtest'\nexport const game = ${game}`)
  writeFileSync(join(folder.path, 'src/main.ts'), `const example = "import './playtest.ts'"`)
  writeFileSync(join(folder.path, 'src/playtest.ts'), 'export const probe = { name: "height" }')
  const loaded = await loadCode(folder.path)
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  loaded.value.host.destroy()
  expect(loaded.value.probe).toEqual({ name: 'height' })
})

test('a broken probe reports src/playtest.ts', async () => {
  using folder = project(`export const game = ${game}`)
  writeFileSync(join(folder.path, 'src/playtest.ts'), "throw Error('Broken probe.')")
  const result = await cli(folder.path, ['play'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(
    'src/playtest.ts, line 1: The playtest probe stopped before it could start: Broken probe.',
  )
})

test.each([
  ['main.ts', "import './playtest'"],
  ['game.ts', 'import { probe } from "./playtest.ts"'],
  ['main.ts', "export { probe } from './playtest.js'"],
  ['game.ts', "const later = () => import('./playtest')"],
])('%s refuses %s before evaluating the probe', async (file, statement) => {
  using folder = project(`export const game = ${game}`)
  writeFileSync(join(folder.path, 'src/playtest.ts'), "throw Error('Probe ran')")
  writeFileSync(join(folder.path, 'src', file), `\n${statement}`)
  const result = await cli(folder.path, ['play'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(`src/${file}, line 2:`)
  expect(result.said).toContain('ship the probe in the game bundle')
  expect(result.said).toContain('src/main.ts or src/game.ts')
})
