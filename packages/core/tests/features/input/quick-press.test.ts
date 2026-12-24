// A slow frame leaves a long gap between two reads. A button let go and pressed again inside that gap is still a second
// press, and a game that asks `wasPressed` must see it.
import { expect, test } from 'bun:test'
import {
  type Controls,
  type Game,
  type State,
  defaultBindings,
  isDown,
  newState,
  step,
  stick,
  wasPressed,
} from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], pad: [] },
    {
      id: 'gait',
      label: 'Gait',
      kind: 'button',
      keys: ['KeyG', 'KeyH'],
      pad: ['button:0'],
      mouse: ['click:left'],
      canTap: true,
    },
  ],
  players: [],
}

type Seen = { presses: number[]; held: number[]; moved: number[] }
const game: Game<Seen> = {
  init: () => ({ presses: [], held: [], moved: [] }),
  update(state: State<Seen>, _inputs, simulation) {
    if (wasPressed(simulation, 'gait')) state.game.presses.push(state.tick)
    if (isDown(simulation, 'gait')) state.game.held.push(state.tick)
    if (stick(simulation, 'move')[0]) state.game.moved.push(state.tick)
    return state
  },
}

const send = (target: EventTarget, type: string, fields: object) =>
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields))

/** A game fed by the real reader, with events sent by hand between its ticks. */
function play(tap: string[] = []) {
  const page = new EventTarget()
  const surface = new EventTarget()
  const buttons = [{ pressed: false }]
  const pad = { index: 0, connected: true, axes: [], buttons } as unknown as Gamepad
  const bindings = defaultBindings(controls)
  bindings[0]!.tap = tap
  const reader = readInputs(controls, bindings, { events: page, surface, pads: () => [pad] })
  let state = newState(game, { players: 1, seed: 1 })
  return {
    reader,
    buttons,
    get seen() {
      return state.game
    },
    down: (code = 'KeyG') => send(page, 'keydown', { code }),
    up: (code = 'KeyG') => send(page, 'keyup', { code }),
    click: (pressed: boolean) =>
      send(pressed ? surface : page, pressed ? 'pointerdown' : 'pointerup', { pointerType: 'mouse', button: 0 }),
    blur: () => send(page, 'blur', {}),
    ticks(count: number) {
      for (let tick = 0; tick < count; tick++) state = step(game, state, reader.read())
    },
  }
}

test('a held key let go and tapped again before the next read is a second press', () => {
  const { down, up, ticks, seen } = play()
  down()
  ticks(1)
  up()
  down()
  up()
  ticks(4)
  expect(seen.presses).toHaveLength(2)
  expect(seen.held).toHaveLength(2)
})

test('a held key let go and held again before the next read is a second press, and stays held', () => {
  const { down, up, ticks, seen } = play()
  down()
  ticks(3)
  up()
  down()
  ticks(6)
  expect(seen.presses).toHaveLength(2)
  // One tick shows the release. Every other tick is held.
  expect(seen.held).toHaveLength(8)
  up()
  ticks(3)
  expect(seen.held).toHaveLength(8)
})

test('two taps before one read are two presses, and so are taps either side of a read', () => {
  const twice = play()
  for (let tap = 0; tap < 2; tap++) {
    twice.down()
    twice.up()
  }
  twice.ticks(5)
  expect(twice.seen.presses).toHaveLength(2)

  const either = play()
  for (let tap = 0; tap < 2; tap++) {
    either.down()
    either.up()
    either.ticks(1)
  }
  either.ticks(4)
  expect(either.seen.presses).toHaveLength(2)
})

test('a long stall does not play back every tap made during it', () => {
  const { down, up, ticks, seen } = play()
  for (let tap = 0; tap < 20; tap++) {
    down()
    up()
  }
  ticks(60)
  expect(seen.presses).toHaveLength(2)
})

test('a click, a touch button and a change from touch to a key keep the second press too', () => {
  const mouse = play()
  mouse.click(true)
  mouse.ticks(1)
  mouse.click(false)
  mouse.click(true)
  mouse.ticks(3)
  expect(mouse.seen.presses).toHaveLength(2)

  const touch = play()
  touch.reader.touch('gait', true)
  touch.ticks(1)
  touch.reader.touch('gait', false)
  touch.reader.touch('gait', true)
  touch.ticks(3)
  expect(touch.seen.presses).toHaveLength(2)

  const mixed = play()
  mixed.reader.touch('gait', true)
  mixed.ticks(1)
  mixed.reader.touch('gait', false)
  mixed.down()
  mixed.up()
  mixed.ticks(3)
  expect(mixed.seen.presses).toHaveLength(2)
})

test('a button that something else still holds is not pressed again', () => {
  const { down, up, ticks, seen, buttons } = play()
  down('KeyG')
  ticks(1)
  // The second key goes down before the first comes up, so the button never came up.
  down('KeyH')
  up('KeyG')
  ticks(2)
  expect(seen.presses).toHaveLength(1)
  buttons[0]!.pressed = true
  ticks(1)
  up('KeyH')
  down('KeyH')
  ticks(2)
  expect(seen.presses).toHaveLength(1)
  expect(seen.held).toHaveLength(6)
})

test('a page that loses and regains the keyboard between reads still sees the new press', () => {
  const { down, blur, ticks, seen } = play()
  down()
  ticks(1)
  blur()
  down()
  ticks(3)
  expect(seen.presses).toHaveLength(2)
})

test('a button set to tap switches back off on the quick second press', () => {
  const { down, up, ticks, reader } = play(['gait'])
  down()
  ticks(1)
  up()
  down()
  up()
  ticks(2)
  expect(reader.read()[0]?.down).toEqual([])
})

test('a held stick key pressed again between reads never drops the push', () => {
  const { down, up, ticks, seen } = play()
  down('ArrowRight')
  ticks(1)
  up('ArrowRight')
  down('ArrowRight')
  ticks(3)
  expect(seen.moved).toHaveLength(4)
})

test('a second press still waiting for its tick is dropped with the menu', () => {
  const { down, up, ticks, seen, reader } = play()
  down()
  ticks(1)
  up()
  down()
  up()
  ticks(1)
  reader.forget()
  ticks(3)
  expect(seen.presses).toHaveLength(1)
})
