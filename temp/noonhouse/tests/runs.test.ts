import { afterEach, expect, test } from 'bun:test'
import { hashState } from '@automataframework/core'
import { enter, goHome, solveCourt, solveDome, solveHall } from './play.ts'

afterEach(goHome)

async function wholeRun() {
  const table = await enter()
  solveHall(table)
  expect(table.now().doors[0]).toMatchObject({ woken: true, open: 1 })
  solveCourt(table)
  expect(table.now().gates[0]!.open).toBe(1)
  expect(table.now().doors[1]).toMatchObject({ woken: true, open: 1 })
  solveDome(table)
  expect(table.now().gates[1]!.open).toBe(1)
  table.run(900)
  return table
}

test('the three rooms can be solved from start to noon, and the same inputs give the same run', async () => {
  const first = await wholeRun()
  expect(first.now().noonAt).toBeGreaterThan(0)
  expect(first.state().outcome).toBe('win')
  const second = await wholeRun()
  expect(hashState(second.state())).toBe(hashState(first.state()))
}, 60_000)
