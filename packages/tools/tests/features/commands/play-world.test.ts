// Spec A5 ("The world in the state"): what `automata play` gives back goes through `serialize`, so the things in the
// game's world are in it, the same things its hash counts.
import { expect, test } from 'bun:test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mcp, templateGame } from '../../lib/tools.ts'

const withThings = `import { type Game, trait } from '@automataframework/core'

const crate = trait('crate', { x: 0, y: 0 })

export const game: Game<{ made: number }> = {
  traits: [crate],
  init(_start, world) {
    world.spawn(crate({ x: 7, y: 9 }))
    return { made: 1 }
  },
  update: (state) => state,
}
`

test('play: MCP: the state it gives back holds the things in the game world', async () => {
  const dir = templateGame()
  writeFileSync(join(dir, 'src', 'game.ts'), withThings)
  const result = await mcp(dir, 'play_game', { ticks: 5 })
  expect(result.error).toBe(false)
  const json = JSON.parse(result.said.slice(result.said.indexOf('{\n'))) as {
    state: { game: unknown; entities?: unknown[] }
  }
  expect(json.state.game).toEqual({ made: 1 })
  expect(JSON.stringify(json.state.entities)).toContain('"crate"')
  expect(JSON.stringify(json.state.entities)).toContain('"x":7')
})
