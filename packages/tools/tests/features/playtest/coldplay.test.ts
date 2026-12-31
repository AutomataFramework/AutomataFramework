import { expect, spyOn, test } from 'bun:test'
import * as childProcess from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { findings, reflection, type Answer } from '../../../src/playtest/coldplay/report.ts'
import { cli, mcp, templateGame, toolNames } from '../../lib/tools.ts'

const answer: Answer = {
  ask: 'checkpoint',
  goal: 'Collect the coin',
  fault: 'none',
  feeling: 'curious',
  next: 'Go left',
  frame: '0001.png',
  seconds: 20,
  tick: 1200,
}
const path = 'playtests/coldplay/example/play.json'

test('cold play requires an early goal and flags confusion at two checkpoints', () => {
  const confused = { ...answer, feeling: 'confused' as const }
  const late = { ...answer, seconds: 40, goal: '' }
  expect(findings([{ ...answer, goal: '  ' }], false, path)).toMatchObject([{ id: 'goal-unclear', level: 'fail' }])
  expect(findings([confused, late, { ...confused, seconds: 60 }], false, path)).toMatchObject([{ id: 'goal-unclear' }])
  expect(findings([confused, late, { ...confused, ask: 'failure' }], false, path)).toEqual([])
})

test('cold play counts only failures and lists each blamed tick above half', () => {
  const failure: Answer = { ...answer, ask: 'failure', fault: 'the game', tick: 11 }
  const mine: Answer = { ...failure, fault: 'mine' }
  expect(findings([failure, mine], false, path)).toEqual([])
  expect(findings([failure, answer, mine, { ...failure, tick: 27 }], false, path)).toMatchObject([
    {
      id: 'blamed-the-game',
      level: 'warn',
      fix: `automata playtest fairness --play ${path} --tick 11\nautomata playtest fairness --play ${path} --tick 27`,
    },
  ])
})

test('cold play checks consecutive bored checkpoints and the wall time deadline separately', () => {
  const bored: Answer = { ...answer, feeling: 'bored' }
  expect(findings([bored, answer, bored], false, path)).toEqual([])
  expect(findings([bored, { ...answer, ask: 'failure' }, bored], true, path)).toMatchObject([
    { id: 'boredom', level: 'warn' },
    { id: 'never-started', level: 'fail' },
  ])
})

test('playtest coldplay: command line rejects malformed answers and ambiguous device inputs', async () => {
  const cwd = templateGame()
  const run = (...args: string[]) => cli(cwd, ['playtest', 'coldplay', '--session', randomUUID(), ...args])
  const valid = { goal: '', fault: 'the game', feeling: 'frustrated', next: 'Try again' } as const
  expect(reflection.parse(valid)).toEqual(valid)
  for (const change of [{ fault: 'you' }, { goal: 42 }, { feeling: 'tired' }, { next: undefined }, { extra: true }])
    expect(reflection.safeParse({ ...valid, ...change }).success).toBe(false)
  expect(await run('--reflection', '{')).toMatchObject({ code: 1, said: expect.stringContaining('--reflection') })
  expect(await run('--key', 'ArrowLeft')).toMatchObject({ code: 1, said: expect.stringContaining('--milliseconds') })
  expect((await run('--end', '--tap', '1,1')).code).toBe(1)
})

test('playtest coldplay: MCP registers the blind command and validates a reflection before connecting', async () => {
  const cwd = templateGame()
  expect(await toolNames(cwd)).toContain('playtest_coldplay')
  const result = await mcp(cwd, 'playtest_coldplay', { session: randomUUID(), reflection: '{}' })
  expect(result).toMatchObject({ error: true, said: expect.stringContaining('goal, fault, feeling and next') })
})

test('cold play refuses an escaping output folder before launching a browser or connecting', async () => {
  const cwd = templateGame()
  const fork = spyOn(childProcess, 'fork').mockImplementation(() => {
    throw Error('Unexpected browser host')
  })
  try {
    const args = ['playtest', 'coldplay', '--output', '../outside']
    const refusal = { code: 1, said: expect.stringContaining('--output') }
    expect(await cli(cwd, args)).toMatchObject(refusal)
    expect(await cli(cwd, [...args, '--session', randomUUID(), '--end'])).toMatchObject(refusal)
    expect(fork).not.toHaveBeenCalled()
  } finally {
    fork.mockRestore()
  }
})
