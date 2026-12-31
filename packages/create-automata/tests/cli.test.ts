// Stage 1a criterion 14: with no name, `create-automata` asks for one on a terminal, and with no terminal (CI) it
// fails at once in plain words instead of waiting for an answer that never comes.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { automataBase } from '../../base-figures/src/index.ts'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { install3D } from '../../tools/tests/lib/install-3d.ts'
import { cli } from '../../tools/tests/lib/tools.ts'
import { type Choice, main } from '../src/bin.ts'
import { copyFigures } from '../template-3d/figure.js'

const fresh = (): string => mkdtempSync(join(tmpdir(), 'create-cli-'))
type Shown = { question: string; options: Choice[] }
type Setup = { mode: 'solo' | 'team' | null; answers?: (string | undefined)[] }
const io = (cwd: string, terminal: boolean, answer?: string, picked: string | null = '2d', setup?: Setup) => {
  const env = { XDG_CONFIG_HOME: join(cwd, 'config') }
  const file = join(env.XDG_CONFIG_HOME, 'automata', 'team.json')
  if (!setup) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, '{"format":1,"mode":"solo"}')
  }
  const lines: string[] = []
  const asked: string[] = []
  const shown: Shown[] = []
  return {
    file,
    lines,
    asked,
    shown,
    io: {
      cwd,
      env,
      terminal,
      ask: async (question: string) => {
        asked.push(question)
        return setup ? setup.answers?.shift() : answer
      },
      choose: async (question: string, options: Choice[]) => {
        shown.push({ question, options })
        return (question === 'Who builds this game?' ? setup?.mode : picked) ?? undefined
      },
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

const firstRun = (setup: Setup, terminal = true) => io(fresh(), terminal, undefined, '2d', setup)

test('T8: a first game asks who builds it and saves one agent privately', async () => {
  const run = firstRun({ mode: 'solo' })
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.shown.map(({ question }) => question)).toEqual(['2D or 3D?', 'Who builds this game?'])
  expect(run.shown[1]?.options).toEqual([
    { value: 'solo', label: 'One agent', hint: 'no setup' },
    { value: 'team', label: 'A team of agents', hint: 'one agent for each role' },
  ])
  expect(run.asked).toEqual([])
  expect(JSON.parse(readFileSync(run.file, 'utf8'))).toEqual({ format: 1, mode: 'solo' })
  if (process.platform !== 'win32') {
    expect(statSync(run.file).mode & 0o777).toBe(0o600)
    expect(statSync(dirname(run.file)).mode & 0o777).toBe(0o700)
  }
  expect(run.lines[0]).toStartWith('Made my-game')
  expect(run.lines[1]).toBe('Saved who builds your games in team.json. In the game, npm run team shows it.')
})

test('T9: a team saves only named roles and four empty answers mean one agent', async () => {
  const run = firstRun({ mode: 'team', answers: ['  writer  ', ' ', 'a'.repeat(81), ''] })
  expect(await main(['my-game', '--2d'], run.io)).toBe(0)
  expect(run.asked).toEqual(
    ['designer', 'critic', 'builder', 'reviewer'].map(
      (role) => `Which agent is the ${role}? Leave it empty for the one you are talking to.`,
    ),
  )
  expect(JSON.parse(readFileSync(run.file, 'utf8'))).toEqual({
    format: 1,
    mode: 'team',
    parallel: 2,
    roles: { designer: { agent: 'writer' }, builder: { agent: 'a'.repeat(80) } },
  })
  const empty = firstRun({ mode: 'team', answers: ['', '', '', ''] })
  expect(await main(['my-game'], empty.io)).toBe(0)
  expect(JSON.parse(readFileSync(empty.file, 'utf8'))).toEqual({ format: 1, mode: 'solo' })
})

test('T10: a saved team skips setup and stays byte for byte the same', async () => {
  const run = io(fresh(), true)
  const original = readFileSync(run.file)
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.shown.map(({ question }) => question)).toEqual(['2D or 3D?'])
  expect(readFileSync(run.file)).toEqual(original)
})

test('T11: a pipe makes a game without questions or a config folder', async () => {
  const run = firstRun({ mode: 'solo' }, false)
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.asked).toEqual([])
  expect(run.shown).toEqual([])
  expect(existsSync(run.io.env.XDG_CONFIG_HOME)).toBe(false)
  const done = spawnSync('bun', [join(import.meta.dir, '../src/bin.ts'), 'another-game'], {
    cwd: run.io.cwd,
    env: { ...process.env, ...run.io.env },
    input: '',
    encoding: 'utf8',
    timeout: 10_000,
  })
  expect(done.status, done.stderr).toBe(0)
  expect(done.stdout).toContain('Made another-game')
  expect(existsSync(run.io.env.XDG_CONFIG_HOME)).toBe(false)
}, 15_000)

test('T12: --no-team skips only the team question', async () => {
  const run = firstRun({ mode: 'solo' })
  expect(await main(['--no-team', 'my-game'], run.io)).toBe(0)
  expect(run.shown.map(({ question }) => question)).toEqual(['2D or 3D?'])
  expect(existsSync(run.io.env.XDG_CONFIG_HOME)).toBe(false)
})

test('T13: cancelling setup makes the game and leaves the question for next time', async () => {
  const run = firstRun({ mode: null })
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.shown.at(-1)?.question).toBe('Who builds this game?')
  expect(existsSync(join(run.io.cwd, 'my-game', 'package.json'))).toBe(true)
  expect(existsSync(run.file)).toBe(false)
  expect(run.lines).toHaveLength(1)
})

test('T13: pressing Escape after naming one role makes the game without saving a partial team', async () => {
  const run = firstRun({ mode: 'team', answers: ['writer', undefined] })
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(run.asked).toHaveLength(2)
  expect(existsSync(join(run.io.cwd, 'my-game', 'package.json'))).toBe(true)
  expect(existsSync(run.file)).toBe(false)
})

test('T14: a failed save leaves a working game', async () => {
  const run = firstRun({ mode: 'solo' })
  writeFileSync(run.io.env.XDG_CONFIG_HOME, 'occupied')
  expect(await main(['my-game'], run.io)).toBe(0)
  expect(existsSync(join(run.io.cwd, 'my-game', 'package.json'))).toBe(true)
  expect(run.lines[0]).toStartWith('Made my-game')
  expect(run.lines[1]).toBe('I could not save team.json. The game works with one agent.')
})

test('a failed game creation never saves the team', async () => {
  const run = firstRun({ mode: 'solo' })
  expect(await main(['123'], run.io)).toBe(1)
  expect(existsSync(run.io.env.XDG_CONFIG_HOME)).toBe(false)
})

test('a terminal without an absolute config path skips setup', async () => {
  const run = firstRun({ mode: 'solo' })
  expect(await main(['my-game', '--2d'], { ...run.io, env: {} })).toBe(0)
  expect(run.shown).toEqual([])
  expect(run.lines).toHaveLength(1)
})
