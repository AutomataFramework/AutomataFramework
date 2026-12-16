// Step 10c criterion 4: a game says in automata.json how it grows, and `automata check` names a wrong value in plain
// words, with what to write instead, through the one table of words every content mistake goes through.
import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

/** The starter with `grows` written into its automata.json, beside `size`. */
function growing(grows: unknown): string {
  const dir = templateGame()
  const file = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
  const { size, ...rest } = manifest
  writeFileSync(file, JSON.stringify({ size, grows, ...rest }, null, 2))
  return dir
}

// Leaving it out is the starter as made, which start.test.ts checks.
for (const grows of ['both', 'wider', 'taller', 'none'])
  test(`check: a game that grows "${grows}" is fine`, async () => {
    expect(await cli(growing(grows), ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  })

test('check: a wrong way to grow is named in plain words, with the ways there are', async () => {
  const result = await cli(growing('sideways'), ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'public/automata.json, line 6: "grows" should be "both", "wider", "taller" or "none", not "sideways".',
  )
})
