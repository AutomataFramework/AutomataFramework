import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { shot } from '../../../src/play-commands/shot.ts'

test('shot accepts recording names and relative JSON paths without traversal', () => {
  for (const play of ['jump-1', 'playtests/evidence/Run_01.json'])
    expect(shot.input.safeParse({ play }).success).toBe(true)
  for (const play of [
    '../outside.json',
    'plays/../other.json',
    '/other.json',
    resolve('other.json').replaceAll('\\', '/'),
    'bad.js',
  ])
    expect(shot.input.safeParse({ play }).success).toBe(false)
})

test('invalid stations and files outside the game fail before a browser opens', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'stations-'))
  const cwd = join(root.path, 'game')
  mkdirSync(join(cwd, 'dist'), { recursive: true })
  writeFileSync(join(cwd, 'dist/index.html'), '')
  writeFileSync(join(root.path, 'outside.json'), '[{"station":"yard","tick":1}]')
  symlinkSync(root.path, join(cwd, 'outside'), 'junction')
  const view = { station: 'yard', tick: 1 }
  const invalid = [
    [view, view],
    [{ ...view, station: '../yard' }],
    [{ ...view, play: '../outside.json' }],
    ...[-1, 0.5, 36_001].map((tick) => [{ ...view, tick }]),
  ]
  for (const stations of ['../outside.json', 'outside/outside.json', ...invalid.map((list) => JSON.stringify(list))]) {
    // oxlint-disable-next-line no-await-in-loop -- each invalid input must fail without opening the game
    const result = await shot.run(shot.input.parse({ stations }), { cwd, env: {}, say() {} })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems[0]?.message).toContain('stations')
  }
})
