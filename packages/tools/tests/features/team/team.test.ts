import { afterEach, beforeEach, expect, test } from 'bun:test'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { readTeam, teamFile, teamSchema, type TeamPlan } from '../../../src/team/settings.ts'
import { cli, client } from '../../lib/tools.ts'

const solo = 'One agent plays every role. Start the critic and the reviewer fresh each time.'
const plan: TeamPlan = {
  mode: 'team',
  parallel: 2,
  roles: {
    designer: { agent: 'story-writer' },
    critic: { agent: 'sharp-eye', command: ['sharp-eye', '--brief', '{brief}'] },
    builder: { agent: 'fast-builder' },
    reviewer: { agent: 'second-opinion' },
  },
}
const settings = { format: 1, ...plan }
const lines = [
  'A team builds this game. Up to 2 builders work at once.',
  'lead: this agent',
  'designer: story-writer',
  'critic: sharp-eye, run ["sharp-eye","--brief","{brief}"]',
  'builder: fast-builder',
  'reviewer: second-opinion',
].join('\n')

let root: string
let game: string
let file: string
let env: { HOME: string }

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'team-'))
  game = join(root, 'game')
  mkdirSync(game)
  env = { HOME: join(root, 'home') }
  file = join(env.HOME, '.config', 'automata', 'team.json')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

function write(value: unknown) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(value), { mode: 0o600 })
}

test('team: command line defaults to one agent without creating a folder', async () => {
  expect(readTeam(env)).toEqual({ ok: true, value: { mode: 'solo' } })
  expect(await cli(game, ['team'], env)).toEqual({ code: 0, said: solo })
  expect(existsSync(env.HOME)).toBe(false)
})

test('team: command line shows all five roles and preserves command arguments', async () => {
  write(settings)
  expect(readTeam(env)).toEqual({ ok: true, value: plan })
  expect(await cli(game, ['team'], env)).toEqual({ code: 0, said: lines })
})

test('team: omitted roles stay with this agent and both judges start fresh', async () => {
  write({ format: 1, mode: 'team', roles: { lead: { agent: '  captain  ' } } })
  expect(await cli(game, ['team'], env)).toEqual({
    code: 0,
    said: [
      'A team builds this game. Up to 2 builders work at once.',
      'lead: captain',
      'designer: this agent',
      'critic: this agent, started fresh',
      'builder: this agent',
      'reviewer: this agent, started fresh',
    ].join('\n'),
  })
})

test.skipIf(process.platform === 'win32')('team: refuses a shared file before parsing its contents', async () => {
  write(settings)
  chmodSync(file, 0o644)
  expect(await cli(game, ['team'], env)).toEqual({ code: 1, said: 'team.json, line 1: Run chmod 600 on team.json.' })
})

for (const [name, invalid] of Object.entries({
  'unknown field': { ...settings, other: true },
  'wrong format': { ...settings, format: 2 },
  'unknown role alongside valid roles': { ...settings, roles: { ...settings.roles, tester: { agent: 'tester' } } },
  'solo with roles': { format: 1, mode: 'solo', roles: settings.roles },
  'missing roles': { format: 1, mode: 'team' },
  'empty roles': { ...settings, roles: {} },
  'too many builders': { ...settings, parallel: 9 },
  'empty command': { ...settings, roles: { lead: { agent: 'captain', command: [] } } },
})) {
  test('team: rejects ' + name, async () => {
    write(invalid)
    expect(readTeam(env)).toMatchObject({ ok: false, problems: [{ file: 'team.json', line: 1 }] })
    const result = await cli(game, ['team'], env)
    expect(result.code).toBe(1)
    expect(result.said).toStartWith('team.json, line 1: ')
    expect(result.said).not.toContain(root)
  })
}

test('team: a lone unknown role also leaves the team empty', async () => {
  write({ ...settings, roles: { tester: { agent: 'tester' } } })
  expect(readTeam(env)).toMatchObject({
    ok: false,
    problems: [
      { file: 'team.json', line: 1, message: 'Unknown field in team.json.', fix: 'Check roles.' },
      { file: 'team.json', line: 1, fix: 'Check roles.' },
    ],
  })
  const result = await cli(game, ['team'], env)
  expect(result.code).toBe(1)
  expect(result.said).toStartWith('team.json, line 1: ')
  expect(result.said).not.toContain(root)
})

test('team: ignores role and command files in the game', async () => {
  for (const name of ['team.json', 'automata.team.json'])
    writeFileSync(join(game, name), JSON.stringify(settings), { mode: 0o600 })
  expect(await cli(game, ['team'], env)).toEqual({ code: 0, said: solo })
})

test('team: MCP returns the command line text and the same plan', async () => {
  write(settings)
  const connection = await client(game, env)
  try {
    const response = await connection.callTool({ name: 'show_team', arguments: {} })
    expect(response.isError).toBe(false)
    expect(response.content).toEqual([
      { type: 'text', text: (await cli(game, ['team'], env)).said },
      { type: 'text', text: JSON.stringify(plan, null, 2) },
    ])
  } finally {
    await connection.close()
  }
})

test('team: no home means solo and problems never show the settings folder', async () => {
  write({ ...settings, [root]: 'private' })
  expect(await cli(game, ['team'], {})).toEqual({ code: 0, said: solo })
  const invalid = await cli(game, ['team'], env)
  expect(invalid.code).toBe(1)
  expect(invalid.said).not.toContain(root)
  writeFileSync(file, 'bad JSON ' + root)
  expect(await cli(game, ['team'], env)).toEqual({ code: 1, said: 'team.json, line 1: team.json is not JSON.' })
})

test('team: uses the personal config folder before the home and profile folders', () => {
  expect(teamFile({ ...env, XDG_CONFIG_HOME: root })).toBe(join(root, 'automata', 'team.json'))
  expect(teamFile({ ...env, USERPROFILE: root })).toBe(file)
  expect(teamFile({ USERPROFILE: env.HOME })).toBe(file)
  expect(teamFile({ XDG_CONFIG_HOME: '.' })).toBeUndefined()
  write(teamSchema.parse({ format: 1, mode: 'solo' }))
  expect(readTeam(env)).toEqual({ ok: true, value: { mode: 'solo' } })
})
