import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

test('check names the missing New Game+ destination and its fix', async () => {
  const dir = templateGame()
  const path = join(dir, 'public/screens/flow.json')
  const flow = await Bun.file(path).json()
  flow.screens.win.on.done = 'plus'
  flow.screens.plus = { screen: 'new-game-plus', on: { 'main-menu': 'menu' } }
  const text = JSON.stringify(flow, null, 2)
  const line = text.split('\n').findIndex((row) => row.includes('"plus":')) + 1
  await Bun.write(path, text)
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(`public/screens/flow.json, line ${line}:`)
  expect(result.said).toContain('"plus" shows the new-game-plus screen but does not say where "new-game-plus" goes.')
  expect(result.said).toContain('Add "new-game-plus" to its "on", with the state that plays.')
})
