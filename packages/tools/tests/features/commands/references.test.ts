import { expect, test } from 'bun:test'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstUid, loadGame, type Manifest, type ReferenceGraph, type AtomicOp } from '@automataframework/core'
import { gate } from '../../../src/export/check.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

function fixture() {
  const cwd = templateGame()
  const path = (file: string) => join(cwd, 'public', file)
  const read = (file: string) => readFileSync(path(file), 'utf8')
  const write = (file: string, value: unknown) => writeFileSync(path(file), JSON.stringify(value, null, 2) + '\n')
  const manifest = () => JSON.parse(read('automata.json')) as Manifest
  const run = (...args: string[]) => asWritten(cwd, args)
  return { cwd, path, read, write, manifest, run }
}
const menu = 'screens/menu.json'
const flow = 'screens/flow.json'

test('rename: command line checks every listed starter kind and protects source code', async () => {
  const { cwd, read, run, manifest } = fixture()
  const source = join(cwd, 'src/things.ts')
  const before = readFileSync(source, 'utf8')
  const stopped = await run('rename', 'scene2D', 'yard', 'park')
  expect(stopped.code).toBe(1)
  expect(stopped.said).toContain('src/things.ts, line')
  expect(stopped.said).toContain('--code-reviewed')
  expect(stopped.said).toContain("part: 'game', from: 1")
  const done = new Set<string>()
  for (const { kind, id, uid } of manifest().content) {
    if (done.has(kind)) continue
    done.add(kind)
    const to = id + '-new'
    // oxlint-disable-next-line no-await-in-loop -- each rename builds on the last one
    const renamed = await run('rename', kind, id, to, '--code-reviewed')
    expect(renamed.code, renamed.said).toBe(0)
    const row = manifest().content.find((entry) => entry.id === to)!
    expect(row.uid).toBe(uid)
    expect(JSON.parse(read(row.path))).toMatchObject({ id: to, uid })
    // oxlint-disable-next-line no-await-in-loop -- check the game before its next rename
    const checked = await run('check')
    expect(checked.code, checked.said).toBe(0)
  }
  expect(readFileSync(source, 'utf8')).toBe(before)
}, 30000)

test('rename: MCP returns undo and check_game returns the same graph as the command line', async () => {
  const { cwd, run, read } = fixture()
  const graph: ReferenceGraph = JSON.parse((await run('check', '--graph')).said)
  expect(JSON.parse((await mcp(cwd, 'check_game', { graph: true })).said)).toEqual(graph)
  expect(graph.edges).toContainEqual({
    kind: 'screen',
    id: 'menu',
    found: true,
    file: flow,
    path: ['screens', 'menu', 'screen'],
  })
  const result = await mcp(cwd, 'rename_content', { kind: 'screen', from: 'menu', to: 'home' })
  expect(result.error, result.said).toBe(false)
  expect(JSON.parse(read(flow)).screens.menu.screen).toBe('home')
  const { undo } = JSON.parse(result.said.slice(result.said.indexOf('\n{')))
  expect((await run('edit', '--ops', JSON.stringify(undo))).code).toBe(0)
  expect(JSON.parse(read(flow)).screens.menu.screen).toBe('menu')
})

test('check and loadGame name the same missing screen and fix once', async () => {
  const { cwd, run, read, write } = fixture()
  const value = JSON.parse(read(flow))
  value.screens.menu.screen = 'absent'
  write(flow, value)
  const { kinds } = await gate(cwd)
  const result = await loadGame(async (file) => read(file), undefined, { kinds })
  if (result.ok) throw Error('Missing screen accepted')
  expect(result.problems).toHaveLength(1)
  const { file, line, message, fix } = result.problems[0]!
  expect(await run('check')).toEqual({ code: 1, said: `public/${file}, line ${line}: ${message} ${fix}` })
})

const copy = 'another/menu.json'
function damage(game: ReturnType<typeof fixture>, caseName: string) {
  const { read, path, write, manifest } = game
  const file = JSON.parse(read(menu))
  mkdirSync(path('another'))
  switch (caseName) {
    case 'move':
      renameSync(path(menu), path('another/elsewhere.json'))
      break
    case 'id':
      write(menu, { ...file, id: 'home' })
      break
    case 'uid':
      write(menu, { ...file, uid: firstUid('screen', 'other') })
      break
    case 'missing':
      delete file.uid
      write(menu, file)
      break
    case 'copy':
      copyFileSync(path(menu), path(copy))
      break
    case 'merge': {
      const top = manifest()
      top.content.push({ ...top.content.find((row) => row.id === 'menu')!, path: copy })
      write('automata.json', top)
      copyFileSync(path(menu), path(copy))
      break
    }
  }
}

for (const name of ['move', 'id', 'uid', 'missing', 'copy', 'merge']) {
  test(
    'check --write repairs one undoable change and then writes nothing for ' + name,
    async () => {
      const game = fixture()
      const { cwd, path, read, run, manifest } = game
      damage(game, name)
      const before = JSON.parse(read('automata.json'))
      const initial = await run('check')
      expect(initial.code, initial.said).toBe(1)
      if (name === 'copy' || name === 'merge') expect(initial.said).toContain('uid-twice')
      if (name === 'missing') expect(initial.said).toContain('Missing uid')
      if (name === 'uid') expect(initial.said).toContain('uid-changed')
      const repaired = await mcp(cwd, 'check_game', { write: true })
      expect(repaired.error, repaired.said).toBe(false)
      const { undo } = JSON.parse(repaired.said.slice(repaired.said.indexOf('\n{'))) as { undo: AtomicOp[] }
      expect(undo.length).toBeGreaterThan(0)
      expect((await run('check')).code).toBe(0)
      expect(await run('check', '--write')).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
      const row = manifest().content.find((entry) => entry.id === (name === 'id' ? 'home' : 'menu'))!
      expect(JSON.parse(read(row.path)).uid).toBe(row.uid)
      expect(JSON.parse(read(flow)).screens.menu.screen).toBe(row.id)
      if (name === 'move') expect(row.path).toBe('another/elsewhere.json')
      if (name === 'copy') expect(existsSync(path('another/menu-2.json'))).toBe(true)
      if (name === 'merge') {
        const other = fixture()
        damage(other, name)
        expect((await other.run('check', '--write')).code).toBe(0)
        for (const file of ['automata.json', copy, 'screens/menu-2.json']) expect(other.read(file)).toBe(read(file))
      }
      const reverted = await run('edit', '--ops', JSON.stringify(undo))
      expect(reverted.code, reverted.said).toBe(0)
      expect(manifest()).toEqual(before)
      expect((await run('check')).code).toBe(1)
    },
    30000,
  )
}
