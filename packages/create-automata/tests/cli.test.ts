// Stage 1a criterion 14: with no name, `create-automata` asks for one on a terminal, and with no terminal (CI) it
// fails at once in plain words instead of waiting for an answer that never comes.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Choice, main } from '../src/bin.ts'

const fresh = (): string => mkdtempSync(join(tmpdir(), 'create-cli-'))
type Shown = { question: string; options: Choice[] }
const io = (cwd: string, terminal: boolean, answer?: string, picked: string | null = '2d') => {
  const lines: string[] = []
  const asked: string[] = []
  const shown: Shown[] = []
  return {
    lines,
    asked,
    shown,
    io: {
      cwd,
      terminal,
      ask: async (question: string) => (asked.push(question), answer),
      choose: async (question: string, options: Choice[]) => (shown.push({ question, options }), picked ?? undefined),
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

// FI-2 (full integration spec, "Then, in order", 1): one plain question, "2D or 3D?". 2D makes the game; 3D is shown
// as coming soon until the 3D package lands, and cannot be picked.
test('on a terminal it asks "2D or 3D?" after the name, with 3D shown as coming soon and not pickable', async () => {
  const cwd = fresh()
  const run = io(cwd, true, 'space-game')
  expect(await main([], run.io)).toBe(0)
  expect(run.shown).toEqual([
    {
      question: '2D or 3D?',
      options: [
        { value: '2d', label: '2D', hint: 'flat, like a cartoon' },
        { value: '3d', label: '3D (coming soon)', disabled: true },
      ],
    },
  ])
  expect(existsSync(join(cwd, 'space-game', 'src', 'game.ts'))).toBe(true)
  expect(run.lines.join('\n')).toContain('Made space-game, a 2D game.')
})

test('with a name on a terminal it still asks 2D or 3D, and not the name', async () => {
  const run = io(fresh(), true)
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.asked).toEqual([])
  expect(run.shown.map((shown) => shown.question)).toEqual(['2D or 3D?'])
})

test('saying nothing to 2D or 3D makes nothing', async () => {
  const cwd = fresh()
  const run = io(cwd, true, undefined, null)
  expect(await main(['my-game'], run.io)).toBe(1)
  expect(existsSync(join(cwd, 'my-game'))).toBe(false)
  expect(run.lines.join('\n')).toContain('No game made.')
})

test('3D, asked for by --3d or picked somehow, makes nothing and says it is coming soon', async () => {
  for (const [args, picked] of [
    [['my-game', '--3d'], '2d'],
    [['my-game'], '3d'],
  ] as const) {
    const cwd = fresh()
    const run = io(cwd, true, undefined, picked)
    // oxlint-disable-next-line no-await-in-loop -- one run after another, each in its own folder
    expect(await main([...args], run.io)).toBe(1)
    expect(existsSync(join(cwd, 'my-game'))).toBe(false)
    expect(run.lines.join('\n')).toBe('3D is coming soon. For now, make a 2D game: npm create automata my-game')
  }
})

test('with no terminal it makes a 2D game and asks nothing; --2d says the same with no question', async () => {
  for (const [args, terminal] of [
    [['my-game'], false],
    [['--2d', 'my-game'], true],
  ] as const) {
    const cwd = fresh()
    const run = io(cwd, terminal)
    // oxlint-disable-next-line no-await-in-loop -- one run after another, each in its own folder
    expect(await main([...args], run.io)).toBe(0)
    expect(run.shown).toEqual([])
    expect(readFileSync(join(cwd, 'my-game', 'src', 'game.ts'), 'utf8')).toContain('@automataframework/2d')
  }
})

test('a flag it does not know gets a plain sentence', async () => {
  const run = io(fresh(), false)
  expect(await main(['my-game', '--4d'], run.io)).toBe(1)
  expect(run.lines.join('\n')).toBe('I do not know --4d. Try: npm create automata my-game')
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
