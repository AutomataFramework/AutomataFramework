import { expect, test } from 'bun:test'
import { readInputs } from '../../../src/browser.ts'
import {
  type Action,
  type Controls,
  type Game,
  defaultBindings,
  layoutBindings,
  recordPlay,
  replayPlay,
  stick,
} from '../../../src/index.ts'

const move: Action = {
  id: 'move',
  label: 'Move',
  kind: 'stick',
  keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'],
  pad: ['stick:left', 'dpad'],
  mouse: ['scroll'],
}
const horizontal: Action = { ...move, axis: 'horizontal', keys: ['KeyA', 'KeyD'] }
const game: Game<{ x: number; y: number }> = {
  init: () => ({ x: 0, y: 0 }),
  update(state, _inputs, simulation) {
    const [x, y] = stick(simulation, 'move')
    state.game.x += x
    state.game.y += y
    return state
  },
}

function setup(action: Action, overrides: Partial<Controls> = {}) {
  const controls: Controls = { format: 1, id: 'controls', actions: [action], players: [], ...overrides }
  const events = new EventTarget()
  const pad = {
    connected: true,
    index: 0,
    axes: [0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
  }
  const bindings = controls.layouts ? layoutBindings(controls, 'arrows') : defaultBindings(controls)
  const reader = readInputs(controls, bindings, { events, surface: events, pads: () => [pad as unknown as Gamepad] })
  const key = (code: string, type = 'keydown') => events.dispatchEvent(Object.assign(new Event(type), { code }))
  const scroll = (deltaX: number, deltaY: number) =>
    events.dispatchEvent(Object.assign(new Event('wheel'), { deltaX, deltaY }))
  const recording = recordPlay(game, { players: bindings.length, seed: 7 })
  const tick = () => recording.push(reader.read())
  return { pad, reader, key, scroll, tick, recording }
}

test('G22: a stick with no axis keeps its diagonal pushes and replay hash', () => {
  const { pad, key, tick, recording } = setup(move)
  key('KeyW')
  key('KeyD')
  tick()
  pad.axes = [-0.5, 0.25]
  tick()
  const play = recording.finish()
  expect(play.runs.map(([, inputs]) => inputs[0]?.sticks.move)).toEqual([
    [1, -1],
    [-0.5, 0.25],
  ])
  expect(play.end.hash).toBe('795be8ec06034359')
})

test('G22: a vertical stick reads up then down from each pair of keys', () => {
  const vertical: Action = { ...move, axis: 'vertical', keys: ['KeyW', 'KeyS'] }
  const { key, reader } = setup(vertical, {
    players: [{}, { keys: { move: ['KeyI', 'KeyK'] } }],
    layouts: [{ id: 'arrows', keys: { move: ['ArrowUp', 'ArrowDown'] } }],
  })
  key('ArrowUp')
  key('KeyK')
  expect(reader.read().map((input) => input.sticks.move)).toEqual([
    [0, -1],
    [0, 1],
  ])
  key('ArrowUp', 'keyup')
  key('KeyK', 'keyup')
  key('ArrowDown')
  key('KeyI')
  expect(reader.read().map((input) => input.sticks.move)).toEqual([
    [0, 1],
    [0, -1],
  ])
  reader.touch('move', [0.5, -0.25])
  expect(reader.read()[0]?.sticks.move).toEqual([0, -0.25])
})

test('G22: off-axis drift lets a held key, a scroll and the d-pad through', () => {
  const { pad, reader, key, scroll, tick, recording } = setup(horizontal)
  pad.axes = [0, -1]
  key('KeyD')
  tick()
  reader.touch('move', [0, 1])
  scroll(0, -40)
  tick()
  scroll(-20, -40)
  tick()
  pad.buttons[14]!.pressed = true
  tick()
  pad.buttons[14]!.pressed = false
  key('KeyD', 'keyup')
  tick()
  expect(recording.finish().runs.map(([count, inputs]) => [count, inputs[0]?.sticks])).toEqual([
    [2, { move: [1, 0] }],
    [1, { move: [-0.5, 0] }],
    [1, { move: [-1, 0] }],
    [1, {}],
  ])
})

test('G22: almost vertical pad, scroll and touch pushes each leave the held right key in control', () => {
  const { pad, reader, key, scroll, tick, recording } = setup(horizontal)
  key('KeyD')
  pad.axes = [0.03, -1]
  tick()
  pad.axes = [0, 0]
  scroll(1, -40)
  tick()
  scroll(2, -40)
  tick()
  reader.touch('move', [0.03, -1])
  tick()
  expect(recording.finish().runs).toEqual([[4, [{ down: [], sticks: { move: [1, 0] } }]]])
})

test('G22: a vertical stick measures the dead zone and scroll threshold on its own axis', () => {
  const { pad, reader, key, scroll } = setup({ ...move, axis: 'vertical', keys: ['KeyW', 'KeyS'] })
  key('KeyS')
  pad.axes = [1, -0.03]
  scroll(40, -2)
  reader.touch('move', [1, -0.03])
  expect(reader.read()[0]?.sticks.move).toEqual([0, 1])
  scroll(40, -3)
  expect(reader.read()[0]?.sticks.move).toEqual([0, -0.075])
  pad.axes = [1, -0.2]
  expect(reader.read()[0]?.sticks.move).toEqual([0, -0.2])
  reader.touch('move', [1, 0.2])
  expect(reader.read()[0]?.sticks.move).toEqual([0, 0.2])
})

test('G23: a horizontal stick records only sideways pushes from every source and replays to the same hash', () => {
  const { pad, reader, key, scroll, tick, recording } = setup(horizontal)
  key('KeyW')
  key('KeyD')
  tick()
  key('KeyD', 'keyup')
  key('KeyW', 'keyup')
  pad.axes = [0.5, -0.5]
  tick()
  pad.axes = [0, 0]
  pad.buttons[12]!.pressed = true
  pad.buttons[15]!.pressed = true
  tick()
  pad.buttons[12]!.pressed = false
  pad.buttons[15]!.pressed = false
  scroll(10, -40)
  tick()
  reader.touch('move', [0.75, -0.5])
  tick()
  const play = recording.finish()
  expect(play.runs.map(([, inputs]) => inputs[0]?.sticks.move)).toEqual([
    [1, 0],
    [0.5, 0],
    [1, 0],
    [0.25, 0],
    [0.75, 0],
  ])
  const replay = replayPlay(game, JSON.parse(JSON.stringify(play)))
  expect(replay.state.game).toEqual({ x: 3.5, y: 0 })
  expect(replay.hash).toBe(play.end.hash)
})

test('WASD and arrows share one stick without stacking or losing opposing keys', () => {
  const keys = [...move.keys, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  const { reader, key } = setup({ ...move, keys })
  const read = () => reader.read()[0]?.sticks.move
  key('KeyD')
  key('ArrowRight')
  key('ArrowUp')
  expect(read()).toEqual([1, -1])
  key('KeyD', 'keyup')
  expect(read()).toEqual([1, -1])
  key('KeyA')
  expect(read()).toEqual([0, -1])
  key('KeyS')
  expect(read()).toBeUndefined()
})

test('an axis layout accepts a quick press in the second pair', () => {
  const keys = [...horizontal.keys, 'ArrowLeft', 'ArrowRight']
  const { reader, key } = setup(horizontal, { layouts: [{ id: 'arrows', keys: { move: keys } }] })
  key('ArrowLeft')
  key('ArrowLeft', 'keyup')
  expect(reader.read()[0]?.sticks.move).toEqual([-1, 0])
  expect(reader.read()[0]?.sticks.move).toBeUndefined()
})
