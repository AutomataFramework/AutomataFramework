// Step 10a, criterion 21: every use the README's "Game helpers" section shows runs, as written, with core's exports.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import * as core from '../src/index.ts'

const readme = readFileSync(`${import.meta.dir}/../README.md`, 'utf8')
const section = readme.slice(
  readme.indexOf('## Game helpers'),
  readme.indexOf('\n## ', readme.indexOf('## Game helpers')),
)
const uses = [...section.matchAll(/```ts\n([\s\S]*?)```/g)].map((match) => match[1] ?? '')
const transpiler = new Bun.Transpiler({ loader: 'ts' })

/** A state with what the uses read: a health, a place, a dash timer, a stack and the lit hint. */
const freshState = () =>
  core.newState(
    {
      init: () => ({ health: 80, place: { x: 0, y: 0 }, dashReady: 0, stack: ['standing'], lit: 0 }),
      update: (s) => s,
    },
    { players: 1, seed: 3 },
  )

test('the Game helpers section shows one use per helper group, and each runs as written', () => {
  expect(uses.length).toBe(7)
  const names = Object.keys(core)
  for (const use of uses) {
    const state = freshState()
    const before = state.game
    const kept = structuredClone(before)
    const run = new Function(...names, 'state', transpiler.transformSync(use))
    expect(() => run(...names.map((name) => core[name as keyof typeof core]), state)).not.toThrow()
    // A use writes the game's state only through the store, never into the old value in place.
    expect([use, before]).toEqual([use, kept])
  }
})

test('the uses do what their comments say', () => {
  const state = freshState()
  expect(core.lerp(0, 200, 0.5)).toBe(100)
  expect(core.inverseLerp(0, 200, 50)).toBe(0.25)
  expect(
    core.nearestIndex2D({ x: 0, y: 0 }, [
      { x: 100, y: 40 },
      { x: 10, y: 10 },
    ]),
  ).toBe(1)
  expect(core.randomInteger(state, 0, 320)).toBeLessThanOrEqual(320)
})
