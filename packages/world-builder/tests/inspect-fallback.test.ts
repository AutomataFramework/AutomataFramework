import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commands } from '../src/index.ts'

test('only an absent inspection hook delegates to shot, after closing the inspection page', async () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'inspect-'))
  mkdirSync(join(game.path, 'dist/yard'), { recursive: true })
  writeFileSync(join(game.path, 'dist/yard/index.html'), '')
  const input = { route: '/yard/', output: 'proof' }
  const inspect = commands.find(({ name }) => name === 'inspect')!
  let stations: unknown = []
  let closed = false
  const io = {
    cwd: game.path,
    say() {},
    browser: async () => ({
      async goto() {
        closed = false
      },
      async evaluate<Value>() {
        return stations as Value
      },
      async close() {
        closed = true
      },
    }),
  }
  const calls: unknown[] = []
  const failure = { ok: false as const, problems: [{ file: '', line: 0, message: 'Broken scene', fix: '' }] }
  const command = (name: string) => async (options: unknown) => {
    calls.push({ name, options, closed })
    return failure
  }
  const bound = { ...io, command }
  const invalid = await inspect.run(input as never, bound)
  expect(invalid.ok).toBe(false)
  expect(calls).toEqual([])
  stations = undefined
  const unavailable = await inspect.run(input as never, io)
  expect(unavailable).toEqual(invalid)
  if (!unavailable.ok)
    expect(unavailable.problems[0]?.message).toBe(
      'Provide inspection stations and looks with simple names in the built game.',
    )
  expect(await inspect.run(input as never, bound)).toEqual(failure)
  expect(calls).toEqual([
    { name: 'shot', options: { ...input, stations: 'auto', sizes: 'computer,phone' }, closed: true },
  ])
})
