import { expect, test } from 'bun:test'
import { addSimulationArgument, migrateCalls } from '../../scripts/codemods/add-simulation-argument.ts'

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

test('step 1 follows core bindings, replaces state and reports missing writable simulations', () => {
  const source = `import * as game from '@automataframework/core'
 import { stick as move, hint, checkpoint, win } from '@automataframework/core'
 function tick(simulation: Simulation) {
   checkpoint()
   if (game.isDown('end')) win(state)
   game.drawFigure3D('one')
   game.listenFrom3D(place, forward, up)
   function other(move) { move('left') }
 }
 function draw(view: SimulationView) { move('left'); hint(item) }
 function other() { game.buzz(1) }`
  const warnings: string[] = []
  const after = addSimulationArgument(source, (call) => warnings.push(call))
  expect(after).toBe(
    source
      .replace('checkpoint()', 'checkpoint(simulation)')
      .replace('isDown(', 'isDown(simulation, ')
      .replace('win(state)', 'win(simulation)')
      .replace("{ move('left');", "{ move(view, 'left');"),
  )
  expect(warnings).toEqual(['game.listenFrom3D(place, forward, up)', 'hint(item)', 'game.buzz(1)'])
  expect(addSimulationArgument(after, () => {})).toBe(after)
})

test('step 1 leaves effects out of preparation and ignores unrelated locals named simulation', () => {
  const source = `import { hint, marker, isDown } from '@automataframework/core'
    const systems = { onPrepare: [(simulation) => { isDown('use'); hint(item); marker(goal) }] }
    function other() { const simulation = 3; hint(otherItem) }`
  const warnings: string[] = []
  expect(addSimulationArgument(source, (call) => warnings.push(call))).toBe(
    source.replace("isDown('use')", "isDown(simulation, 'use')"),
  )
  expect(warnings).toEqual(['hint(item)', 'marker(goal)', 'hint(otherItem)'])
})

test('2D calls use the renderer in scope, even with an alias or a namespace', () => {
  const source = `import {drawCircle2D as disc, clear2D} from '@automataframework/2d'
    import * as paint from '@automataframework/2d'
    function draw(view: SimulationView, device: Renderer) {
      clear2D()
      disc(player, 8, 'white')
      paint.drawText2D('score', paint.view2D().left, 4)
      function other(disc) { disc(0) }
    }
    function tick(simulation) { paint.uncoveredView2D() }`
  const warnings: string[] = []
  const after = addSimulationArgument(source, (call) => warnings.push(call))
  expect(after).toBe(
    source
      .replace('clear2D()', 'clear2D(device)')
      .replace('disc(player', 'disc(device, player')
      .replace("drawText2D('score'", "drawText2D(device, 'score'")
      .replace('view2D()', 'view2D(device)'),
  )
  expect(warnings).toEqual(['paint.uncoveredView2D()'])
  expect(addSimulationArgument(after, () => {})).toBe(after)
})

test('3D preparation shares the renderer with the listener and respects shadowing', () => {
  const source = `import * as scene from '@automataframework/3d'
 import {drawFigure3D as actor} from '@automataframework/3d'
 import {listenFrom3D} from '@automataframework/core'
 function paint(view: SimulationView, target: Renderer) {
   scene.drawModel3D(id, placement); actor(id, pose); listenFrom3D(at, forward, up)
   function other(actor) {actor(id)}
 }
 scene.drawPuff3D(at, 1)`
  const warnings: string[] = []
  const after = addSimulationArgument(source, (call) => warnings.push(call))
  expect(after).toBe(
    source
      .replace('Model3D(', 'Model3D(target, ')
      .replace('actor(id,', 'actor(target, id,')
      .replace('listenFrom3D(', 'listenFrom3D(target, '),
  )
  expect(warnings).toEqual(['scene.drawPuff3D(at, 1)'])
  expect(addSimulationArgument(after, () => {})).toBe(after)
})
