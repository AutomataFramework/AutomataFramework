import { expect, test } from 'bun:test'
import { type Controls, type Seat, defaultBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    { id: 'jump', label: 'Jump', kind: 'button', keys: ['Space'], pad: ['button:0'], canTap: true },
    { id: 'fire', label: 'Fire', kind: 'button', keys: [], pad: ['button:1'], mouse: ['click:left'] },
    { id: 'move', label: 'Move', kind: 'stick', keys: [], pad: ['stick:left'], mouse: ['scroll'] },
  ],
  players: [{}, { keys: { jump: ['KeyI'], move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'] } }, {}, {}],
}
const idle = { down: [], sticks: {} }
const away = { ...idle, away: true as const }

const send = (target: EventTarget, name: string, fields: Record<string, unknown>) =>
  target.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), fields))

function setup(seats?: Seat[]) {
  const events = new EventTarget()
  const surface = new EventTarget()
  const bindings = defaultBindings(controls)
  const pad = { connected: true, index: 2, axes: [0, 0], buttons: [{ pressed: false }, { pressed: false }] }
  const other = { ...pad, index: 0, buttons: [{ pressed: true }] }
  const reader = readInputs(
    controls,
    bindings,
    {
      events,
      surface,
      pads: () => [other, pad] as unknown as Gamepad[],
    },
    seats,
  )
  const key = (code: string) => send(events, 'keydown', { code })
  const click = () => send(surface, 'pointerdown', { pointerType: 'mouse', button: 0 })
  const scroll = () => send(surface, 'wheel', { deltaX: 0, deltaY: 40 })
  return { reader, bindings, pad, key, click, scroll }
}

test('a pad follows its index and uses the bindings of its place', () => {
  const seats: Seat[] = [{ pad: 2 }, null, null]
  const { reader, pad, bindings, key, click } = setup(seats)
  key('Space')
  click()
  expect(reader.read()).toEqual([idle, away, away])
  bindings[0]!.pad.jump = ['button:1']
  pad.buttons[1]!.pressed = true
  pad.axes = [0.5, 0]
  expect(reader.read()[0]).toEqual({ down: ['jump', 'fire'], sticks: { move: [0.5, 0] } })
  reader.forget()
  expect(reader.read()[0]?.down).toEqual([])
  pad.connected = false
  expect(reader.padsMissing()).toEqual([0])
  seats[0] = { keys: 1 }
  expect(reader.padsMissing()).toEqual([])
})

test('only the assigned key set is read and kept from the browser, including after a remap', () => {
  const { reader, bindings, key } = setup([{ keys: 1 }, null])
  reader.inPlay(true)
  expect(key('Space')).toBe(true)
  expect(reader.read()).toEqual([idle, away])
  expect(key('KeyI')).toBe(false)
  key('KeyD')
  expect(reader.read()[0]).toEqual({ down: ['jump'], sticks: { move: [1, 0] } })
  bindings[1]!.keys.jump = ['KeyQ']
  expect(reader.read()[0]?.down).toEqual([])
  expect(key('KeyQ')).toBe(false)
  expect(reader.read()[0]?.down).toEqual(['jump'])
})

test('clicks and scrolls follow the mouse seat when the list changes in place', () => {
  const seats: Seat[] = [{}, null, { keys: 0, mouse: true }]
  const { reader, click, scroll, bindings } = setup(seats)
  bindings[2]!.mouse = {}
  click()
  expect(scroll()).toBe(false)
  expect(reader.read()).toEqual([idle, away, { down: ['fire'], sticks: { move: [0, 1] } }])
  seats[2] = null
  expect(scroll()).toBe(true)
  expect(reader.read()).toEqual([idle, away, away])
  seats[0] = { mouse: true }
  expect(reader.read()[0]?.down).toEqual(['fire'])
})

test('touch stays with the place and an empty seat drops held and latched actions', () => {
  const seats: Seat[] = [null, {}]
  const { reader, bindings } = setup(seats)
  bindings[1]!.tap = ['jump']
  bindings[1]!.early = { jump: 3 }
  reader.touch('fire', true, 0)
  reader.touch('jump', true, 1)
  reader.touch('move', [1, 0], 1)
  expect(reader.read()).toEqual([away, { down: ['jump'], sticks: { move: [1, 0] }, early: { jump: 3 } }])
  seats[1] = null
  expect(reader.read()).toEqual([away, away])
  seats[1] = {}
  expect(reader.read()[1]).toEqual({ ...idle, early: { jump: 3 } })
})

test('omitting seats still gives each player their matching key set and pad, with the mouse on place zero', () => {
  const { reader, key, click, pad } = setup()
  key('KeyI')
  click()
  pad.axes = [-1, 0]
  expect(reader.read()).toEqual([
    { down: ['jump', 'fire'], sticks: {} },
    { down: ['jump'], sticks: {} },
    { down: [], sticks: { move: [-1, 0] } },
    idle,
  ])
})
