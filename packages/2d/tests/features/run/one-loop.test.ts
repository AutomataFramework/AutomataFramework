// Criterion 3: a game with no shell steps through core's one loop; 2d has no loop of its own.
import { expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const src = join(import.meta.dir, '../../../src')
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  )

test('2d calls requestAnimationFrame nowhere, and run steps through startLoop', () => {
  const calling = files(src).filter((file) => readFileSync(file, 'utf8').includes('requestAnimationFrame'))
  expect(calling).toEqual([])
  expect(existsSync(join(src, 'stage/run.ts'))).toBe(false)
  expect(readFileSync(join(import.meta.dir, 'page.ts'), 'utf8')).toContain('startLoop({')
})

test('C7: run is gone from the public exports; startGame is the one way a game starts', async () => {
  const exported = await import('../../../src/index.ts')
  expect(Object.keys(exported)).not.toContain('run')
  expect(Object.keys(exported)).not.toContain('openStage2D')
})
