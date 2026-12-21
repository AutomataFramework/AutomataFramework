import { expect, test } from 'bun:test'
import { readInputs } from '../../../src/browser.ts'
import { type Controls, defaultBindings } from '../../../src/index.ts'

function setup() {
  const controls: Controls = {
    format: 1,
    id: 'controls',
    players: [],
    actions: [{ id: 'look', kind: 'stick', label: 'Look', keys: [], pad: [], mouse: ['move', 'scroll'] }],
  }
  const bindings = defaultBindings(controls)
  let requests = 0,
    lost = 0
  const owner = Object.assign(new EventTarget(), {
    pointerLockElement: null as EventTarget | null,
    exitPointerLock() {
      this.pointerLockElement = null
    },
  })
  const surface = Object.assign(new EventTarget(), {
    ownerDocument: owner,
    requestPointerLock: () => {
      requests++
      return Promise.reject(new Error('denied'))
    },
  })
  const reader = readInputs(controls, bindings, { events: new EventTarget(), surface, lockLost: () => lost++ })
  const change = () => owner.dispatchEvent(new Event('pointerlockchange'))
  return {
    reader,
    bindings,
    surface,
    requests: () => requests,
    lost: () => lost,
    press: (pointerType: string, type = 'pointerdown') =>
      surface.dispatchEvent(Object.assign(new Event(type), { pointerType, button: 0 })),
    move: (movementX: number, movementY: number) =>
      surface.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY })),
    lock() {
      owner.pointerLockElement = surface
      change()
    },
    release() {
      owner.exitPointerLock()
      change()
    },
    change,
    read: () => reader.read()[0]?.sticks.look ?? [0, 0],
  }
}

test('only a mouse with a live move binding asks during play and a refusal allows another attempt', async () => {
  const game = setup()
  game.press('mouse')
  game.reader.inPlay(true)
  game.press('touch')
  game.press('pen')
  game.press('mouse', 'mousedown')
  expect(game.requests()).toBe(0)
  game.press('mouse')
  await Promise.resolve()
  game.press('mouse')
  game.bindings[0]!.mouse = {}
  game.press('mouse')
  expect(game.requests()).toBe(2)
  game.bindings[0]!.mouse = { look: ['move'] }
  Reflect.deleteProperty(game.surface, 'requestPointerLock')
  game.press('mouse')
  game.reader.stop()
})
test('locked travel and nudges accumulate once without clamping', () => {
  const game = setup()
  game.reader.inPlay(true)
  game.move(100, 50)
  expect(game.read()).toEqual([0, 0])
  game.lock()
  game.move(50, 25)
  game.move(100, -50)
  game.move(25, 25)
  expect(game.read()).toEqual([1.75, 0])
  expect(game.read()).toEqual([0, 0])
  game.reader.nudge('look', [1, 2])
  game.reader.nudge('look', [2, 3])
  expect(game.reader.lastUsed()).toBe('touch')
  expect(game.read()).toEqual([3, 5])
  expect(game.read()).toEqual([0, 0])
  game.move(100, 0)
  game.reader.nudge('look', [1, 1])
  expect(game.read()).toEqual([2, 1])
  game.reader.stop()
})
test('an outside release pauses once, a delayed change after leaving play never pauses', () => {
  const game = setup()
  game.reader.inPlay(true)
  game.lock()
  game.release()
  game.change()
  expect(game.lost()).toBe(1)
  game.lock()
  game.reader.inPlay(false)
  expect(game.surface.ownerDocument.pointerLockElement).toBeNull()
  game.reader.inPlay(true)
  game.change()
  expect(game.lost()).toBe(1)
  game.reader.stop()
})

test('denied lock tracks only the held primary pointer until capture ends, without doubling locked travel', async () => {
  const game = setup()
  game.reader.inPlay(true)
  const send = (type: string, clientX: number, clientY: number, pointerId = 7, buttons = 1) =>
    game.surface.dispatchEvent(
      Object.assign(new Event(type), { pointerType: 'mouse', pointerId, button: 0, buttons, clientX, clientY }),
    )
  send('pointerdown', 10, 20)
  await Promise.resolve()
  send('pointermove', 999, 999, 8)
  send('pointermove', 30, 10)
  send('pointermove', 90, 0)
  expect(game.read()).toEqual([0.8, -0.2])
  send('lostpointercapture', 90, 0)
  send('pointermove', 120, 55)
  expect(game.read()).toEqual([0, 0])
  send('pointerdown', 10, 20)
  send('pointermove', 110, 20, 7, 0)
  expect(game.read()).toEqual([0, 0])
  send('pointerdown', 10, 20)
  game.lock()
  send('pointermove', 60, 120)
  game.move(50, 100)
  expect(game.read()).toEqual([0.5, 1])
  game.reader.stop()
})
