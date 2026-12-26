// Stage 1a criterion 14: with no name, `create-automata` asks for one on a terminal, and with no terminal (CI) it
// fails at once in plain words instead of waiting for an answer that never comes.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { automataBase } from '../../base-figures/src/index.ts'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { install3D } from '../../tools/tests/lib/install-3d.ts'
import { cli } from '../../tools/tests/lib/tools.ts'
import { type Choice, main } from '../src/bin.ts'
import { copyFigures } from '../template-3d/figure.js'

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

test('on a terminal it offers both 2D and 3D after the name', async () => {
  const cwd = fresh()
  const run = io(cwd, true, 'space-game')
  expect(await main([], run.io)).toBe(0)
  expect(run.shown).toEqual([
    {
      question: '2D or 3D?',
      options: [
        { value: '2d', label: '2D', hint: 'flat, like a cartoon' },
        { value: '3d', label: '3D', hint: 'with depth, like a diorama' },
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

test('a supplied base template alone selects its figure and model', () => {
  const folder = fresh()
  const base = automataBase[1]
  const content = [{ kind: 'baseFigureTemplate3D', id: base.id, path: 'base-figures/' + base.template }]
  writeFileSync(join(folder, 'automata.json'), JSON.stringify({ content }))
  copyFigures(folder, automataBase, (path: string) => join(import.meta.dir, '../../base-figures', path))
  for (const path of [base.template, base.content.path, base.asset.path])
    expect(existsSync(join(folder, 'base-figures', path))).toBe(true)
})

test('3D-47 the flag skips the question and the terminal accepts 3D', async () => {
  for (const args of [['my-game', '--3d'], ['my-game']]) {
    const cwd = fresh()
    const run = io(cwd, true, undefined, args.length === 1 ? '3d' : '2d')
    // oxlint-disable-next-line no-await-in-loop -- check each generated game
    expect(await main(args, run.io)).toBe(0)
    expect(run.shown).toHaveLength(args.length === 1 ? 1 : 0)
    expect(run.lines[0]).toContain('Made my-game, a 3D game.')
    const folder = join(cwd, 'my-game')
    const entry = readFileSync(join(folder, 'src/game.ts'), 'utf8')
    expect(entry).toContain("module3D({ scene: 'room', looks: [vintageLook(), modernLook()] })")
    expect(entry).toContain('@automataframework/3d/vintage')
    expect(entry).toContain('@automataframework/3d/modern')
    const { dependencies } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
    const controls = JSON.parse(readFileSync(join(folder, 'public/config/controls.json'), 'utf8'))
    expect(controls.actions.map(({ id }: { id: string }) => id)).toEqual([
      'move',
      'look',
      'look-drag',
      'look-mouse',
      'recenter',
      'switch-look',
    ])
    for (const folderName of ['.agents', '.claude']) {
      expect(readFileSync(join(folder, folderName, 'skills/build-a-piece/SKILL.md'), 'utf8')).toContain(
        'name: build-a-piece',
      )
    }
    for (const name of ['3d', 'base-figures', 'world-builder'])
      expect(dependencies['@automataframework/' + name]).toBe(dependencies['@automataframework/core'])
    // oxlint-disable-next-line no-await-in-loop -- prepare each generated game as installation does
    await install3D(folder)
    // oxlint-disable-next-line no-await-in-loop -- check each generated game
    const checked = await cli(folder, ['check'])
    expect(checked.code, checked.said).toBe(0)
    const other = automataBase[1]
    const copies = join(folder, 'public/base-figures')
    expect(existsSync(join(copies, other.template))).toBe(false)
    const manifest = join(folder, 'public/automata.json')
    const game = JSON.parse(readFileSync(manifest, 'utf8'))
    game.content.push({ kind: 'appearance3D', id: 'guest', path: 'content/guest.json' })
    writeFileSync(manifest, JSON.stringify(game))
    writeFileSync(join(folder, 'public/content/guest.json'), JSON.stringify({ base: other.id }))
    const copied = spawnSync('node', ['figure.js'], { cwd: folder })
    expect(copied.status, copied.stderr.toString()).toBe(0)
    for (const path of [other.template, other.asset.path, other.content.path])
      expect(readFileSync(join(copies, path))).toEqual(readFileSync(join(import.meta.dir, '../../base-figures', path)))
  }
}, 120000)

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
