// Criterion 26: every MCP tool is also a plain command, and each is covered by a test.
import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadCommands, main } from '../../../src/commands/registry.ts'
import { runCommand } from '../../../src/commands/builtins.ts'
import { toolNames } from '../../lib/tools.ts'

const commands = await loadCommands(process.cwd())
const tests = join(import.meta.dir, '..', '..')
const allTests = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? allTests(join(dir, entry.name)) : [readFileSync(join(dir, entry.name), 'utf8')],
  )

test('the commands and their MCP tools are the ones in the plan, in its order', () => {
  expect(commands.map((c) => [c.name, c.tool])).toEqual([
    ['bake', 'bake_figures'],
    ['map bake', 'map_bake'],
    ['check', 'check_game'],
    ['play', 'play_game'],
    ['shot', 'take_screenshot'],
    ['record', 'record_play'],
    ['replay', 'replay_plays'],
    ['content', 'list_content'],
    ['edit', 'edit_content'],
    ['press', 'press_action'],
    ['create', 'create_content'],
    ['delete', 'delete_content'],
    ['new', 'scaffold_code'],
    ['rename', 'rename_content'],
    ['smooth', 'check_smoothness'],
    ['export', 'export_game'],
    ['docs', 'search_docs'],
    ['link', 'make_link'],
    ['team', 'show_team'],
    ['playtest risk', 'playtest_risk'],
    ['playtest fairness', 'playtest_fairness'],
    ['playtest entropy', 'playtest_entropy'],
    ['playtest build', 'playtest_build'],
    ['playtest humans', 'playtest_humans'],
  ])
})

test("the MCP server's tool list is the command list", async () => {
  expect((await toolNames()).toSorted()).toEqual(commands.map((c) => c.tool).toSorted())
})

test('every command has a command-line test and an MCP test', () => {
  const text = allTests(tests).join('\n')
  const missing = commands.flatMap((c) =>
    [`${c.name}: command line`, `${c.name}: MCP`].filter((title) => !text.includes(`'${title}`)),
  )
  expect(missing).toEqual([])
})

// Stage 1a criterion 14: the command line is built from the registry, so its help is the registry.
const said = async (args: string[]): Promise<{ code: number; lines: string }> => {
  const lines: string[] = []
  const code = await main(args, { cwd: process.cwd(), env: {}, say: (line) => lines.push(line) })
  return { code, lines: lines.join('\n') }
}

test('bound built-ins keep their npm help and check takes no positional arguments', async () => {
  expect((await said(['press'])).lines).toContain('Try: npm run press -- --help')
  expect((await said(['check', 'extra'])).lines).toContain('too many arguments')
  const check = commands.find((one) => one.name === 'check')!
  const result = await runCommand(check, { graph: 1 }, { cwd: process.cwd(), env: {}, say: () => {} })
  expect(result).toMatchObject({ ok: false, problems: [{ fix: 'Try: npm run check' }] })
})

test('automata --help lists every command in the registry with its summary', async () => {
  const help = await said(['--help'])
  expect(help.code).toBe(0)
  for (const c of commands) expect(help.lines).toContain(c.summary)
  expect((await said([])).lines).toBe(help.lines)
})

test("each command's --help names its flags, and a command that is not there is named in plain words", async () => {
  const play = await said(['play', '--help'])
  expect(play.code).toBe(0)
  expect(play.lines).toContain('--ticks')
  expect(play.lines).toContain('How many ticks to play.')
  const wrong = await said(['jump'])
  expect(wrong.code).toBe(1)
  expect(wrong.lines).toContain('There is no command called "jump".')
  expect(wrong.lines).toContain('check')
})

test('a problem is red on a terminal that shows colour, and plain everywhere else', async () => {
  const empty = mkdtempSync(join(tmpdir(), 'no-game-'))
  const lines = (colour: boolean): Promise<string[]> => {
    const all: string[] = []
    return main(['content'], { cwd: empty, env: {}, say: (line) => all.push(line), colour }).then(() => all)
  }
  const [red, plain] = [await lines(true), await lines(false)]
  expect(red.length).toBeGreaterThan(0)
  expect(red.every((line) => line.startsWith('\u001B[31m'))).toBe(true)
  expect(plain.some((line) => line.includes('\u001B['))).toBe(false)
})

import { sizes } from '../../../src/game-browser/open.ts'
import { shot } from '../../../src/play-commands/shot.ts'
test('shot preserves the three original profiles and accepts full HD and a 390 point phone', () => {
  expect(Object.keys(sizes).toSorted()).toEqual(['computer', 'computer-1920', 'phone', 'phone-390', 'tablet'])
  for (const size of Object.keys(sizes) as (keyof typeof sizes)[]) expect(shot.input.parse({ size }).size).toBe(size)
  expect(sizes['phone-390']).toEqual({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  expect(sizes['computer-1920']).toEqual({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  })
})
