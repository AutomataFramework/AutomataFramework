import { expect, test } from 'bun:test'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

test('check locates unsafe math, clocks and random draws in simulation code', async () => {
  const dir = templateGame()
  const calls = ['sin', 'cos', 'tan', 'atan2', 'hypot', 'exp', 'log', 'cbrt', 'random'].map((name) => 'Math.' + name)
  mkdirSync(join(dir, 'src/rules'))
  writeFileSync(join(dir, 'src/rules/move.ts'), calls.map((call) => 'void ' + call + '(1)').join('\n'))
  writeFileSync(join(dir, 'src/simulation.ts'), 'export const clock = () => Date.now()\n')
  mkdirSync(join(dir, 'src/systems'))
  writeFileSync(join(dir, 'src/systems/time.ts'), 'export const now = () => new Date()\n')
  appendFileSync(join(dir, 'src/game.ts'), '\nexport function update() { return Math.random() }\n')
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(1)
  for (const [index, call] of calls.entries()) expect(said).toContain(`src/rules/move.ts, line ${index + 1}: ${call}`)
  expect(said).toMatch(/src\/simulation.ts.*Date.now.*gameTick\(simulation\)/)
  expect(said).toMatch(/src\/systems\/time.ts.*new Date.*gameTick\(simulation\)/)
  expect(said).toMatch(/src\/game.ts.*Math.random.*random\(simulation\)/)
  expect(said).toContain('replay')
})

test('check leaves client code, renderers, fixed dates and quoted examples alone', async () => {
  const dir = templateGame()
  for (const name of ['client', 'renderer', 'main'])
    writeFileSync(join(dir, 'src', name + '.ts'), 'Math.sin(Date.now()) + Math.random()')
  appendFileSync(join(dir, 'src/game.ts'), '\nfunction draw(renderer: Renderer) { return Math.cos(Date.now()) }\n')
  appendFileSync(
    join(dir, 'src/rules.ts'),
    `
    // Math.sin(0)
    /* Math.random()
       Date.now() */
    const example = 'new Date()'
    const fixed = new Date(0)
    const recorded = new Date('2025-01-01T00:00:00Z')
    const systems = { onPrepare: [() => Math.sin(Date.now())], onDraw: [() => Math.random()] }
    const distance = Math.sqrt(4)
  `,
  )
  expect(await cli(dir, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})
