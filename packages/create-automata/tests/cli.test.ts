// Stage 1a criterion 14: with no name, `create-automata` asks for one on a terminal, and with no terminal (CI) it
// fails at once in plain words instead of waiting for an answer that never comes.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { main } from '../src/bin.ts'

const fresh = (): string => mkdtempSync(join(tmpdir(), 'create-cli-'))
const io = (cwd: string, terminal: boolean, answer?: string) => {
  const lines: string[] = []
  const asked: string[] = []
  return {
    lines,
    asked,
    io: {
      cwd,
      terminal,
      ask: async (question: string) => (asked.push(question), answer),
      say: (line: string) => lines.push(line),
    },
  }
}

test('with a name it makes the game and says how to play it', async () => {
  const cwd = fresh()
  const run = io(cwd, false)
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(existsSync(join(cwd, 'my-game', 'package.json'))).toBe(true)
  expect(run.lines.join('\n')).toContain('npm run dev')
})

test('with no name on a terminal it asks for one, then makes that game', async () => {
  const cwd = fresh()
  const run = io(cwd, true, 'space-game')
  expect(await main([], run.io)).toBe(0)
  expect(run.asked).toEqual(['What is your game called?'])
  expect(existsSync(join(cwd, 'space-game', 'package.json'))).toBe(true)
})

test('with no name on a terminal, saying nothing makes nothing', async () => {
  const cwd = fresh()
  const run = io(cwd, true, undefined)
  expect(await main([], run.io)).toBe(1)
  expect(run.lines.join('\n')).toContain('No game made.')
})

test('with no name and no terminal it fails at once in plain words, and asks nothing', async () => {
  const run = io(fresh(), false)
  expect(await main([], run.io)).toBe(1)
  expect(run.asked).toEqual([])
  expect(run.lines.join('\n')).toBe(
    'What is your game called? Put its name after the command: npm create automata my-game',
  )
})

test('the real command with no name and no terminal ends at once instead of waiting', () => {
  const started = Date.now()
  const done = spawnSync('bun', [join(import.meta.dir, '../src/bin.ts')], {
    cwd: fresh(),
    input: '',
    encoding: 'utf8',
    timeout: 10_000,
  })
  expect(done.status).toBe(1)
  expect(done.stdout).toContain('npm create automata my-game')
  expect(Date.now() - started).toBeLessThan(10_000)
})
