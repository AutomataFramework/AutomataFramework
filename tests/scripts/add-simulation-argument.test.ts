import { expect, test } from 'bun:test'
import { migrateCalls } from '../../scripts/codemods/add-simulation-argument.ts'

test('the migration reads both episode kinds, rewrites nested writes once and leaves draw and input alone', () => {
  const kinds = new Map([
    ['one', 'level'],
    ['two', 'level'],
  ])
  const before = `function move(simulation) {
    state.store.setKey('score', content<Level>(second ? 'two' : 'one').score)
    draw(state.world, wasPressed('use'))
  }`
  const after = `function move(simulation) {
    simulation.game.score = simulation.content<Level>('level', second ? 'two' : 'one').score
    draw(simulation.entities, wasPressed('use'))
  }`
  const warnings: string[] = []
  const convert = (source: string) => migrateCalls(source, kinds, (call) => warnings.push(call))
  expect(convert(before)).toBe(after)
  expect(convert(after)).toBe(after)
  expect(warnings).toEqual([])
})

test('the migration prints calls without an owner or a single known kind and never guesses', () => {
  const source = `const line = "content('here')"
    function load(){content('here')}
    function draw(simulation){content(id);content(pick ? 'here':'other');content('here'+id)}
  `
  const warnings: string[] = []
  expect(
    migrateCalls(
      source,
      new Map([
        ['here', 'map'],
        ['other', 'level'],
      ]),
      (call) => warnings.push(call),
    ),
  ).toBe(source)
  expect(warnings).toEqual(["content('here')", 'content(id)', "content(pick ? 'here':'other')", "content('here'+id)"])
})
