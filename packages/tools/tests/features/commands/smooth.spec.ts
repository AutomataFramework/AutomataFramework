// Criterion 27a. The pass and fail cases need a graphics chip, so they run on Examples' pods (E4) and skip here.
import { expect, test } from '@playwright/test'
import { builtTemplate, handBuiltGame, hasGraphicsChip } from '../../lib/built-game.ts'
import { cli, mcp } from '../../lib/tools.ts'

const env = { AUTOMATA_CHROMIUM: process.env['AUTOMATA_CHROMIUM'] }
const software = { ...env, AUTOMATA_SOFTWARE_GL: '1' }
const notMeasured = 'Not measured: this computer has no graphics chip, so the number would be wrong.'

test('smooth: command line: a forced software renderer is "not measured", never a pass', async () => {
  const result = await cli(handBuiltGame(), ['smooth', '--seconds', '3'], software)
  expect(result.code).toBe(1)
  expect(result.said).toContain(notMeasured)
})

// Stage 1a criterion 10: it says which renderer the game drew with, even when the number is not measured.
test('smooth says which renderer it measured: WebGL where the browser has no WebGPU', async () => {
  const result = await cli(await builtTemplate(), ['smooth', '--seconds', '3'], software)
  expect(result.said).toContain('It draws with WebGL.')
})

test('smooth: MCP: the same, as a tool', async () => {
  const result = await mcp(handBuiltGame(), 'check_smoothness', { seconds: 3 }, software)
  expect(result.error).toBe(true)
  expect(result.said).toContain(notMeasured)
})

test.describe('on a graphics chip', () => {
  test.beforeAll(async () => {
    test.skip(!(await hasGraphicsChip()), 'This computer has no graphics chip; these run on the pods in Examples (E4).')
  })

  test('the template game passes', async () => {
    const result = await cli(await builtTemplate(), ['smooth'], env)
    expect(result.said).toMatch(/^Smooth: at least \d+ frames a second/)
    expect(result.code).toBe(0)
  })

  test('a planted game drawing 20,000 sprites fails and names drawSprite2D', async () => {
    const heavy = `import { clear2D, drawSprite2D, module2D } from '@automataframework/2d'
import { defineGame } from '@automataframework/core'

export const game = defineGame({
  modules: [module2D()],
  start: () => ({ t: 0 }),
  update(_, simulation) { simulation.game.t += 1 },
  systems: { onPrepare: [(simulation, renderer) => {
    clear2D(renderer, '#101820')
    for (let i = 0; i < 20_000; i += 1) drawSprite2D(renderer, 'dot', (i * 7 + simulation.game.t) % 320, (i * 13) % 180)
  }] },
})
`
    const result = await cli(await builtTemplate({ 'src/game.ts': heavy }), ['smooth'], env)
    expect(result.code).toBe(1)
    expect(result.said).toContain('under 30')
    expect(result.said).toContain('drawSprite2D')
  })
})
