import { expect, test } from 'bun:test'
import { defaultBindings, type Controls } from '@automataframework/core'
import { readInputs } from '@automataframework/core/browser'
import { watchDrag } from '../../../src/features/look-drag/drag.ts'

const controls: Controls = {
  format: 1,
  id: 'controls',
  players: [{}],
  actions: [
    { id: 'turn', kind: 'stick', label: 'Turn', keys: [], pad: [] },
    { id: 'center', kind: 'button', label: 'Center', keys: [], pad: [] },
  ],
}
function picture() {
  const canvas = new EventTarget() as HTMLCanvasElement
  const page = new EventTarget()
  Object.assign(globalThis, { window: page })
  const reader = readInputs(controls, defaultBindings(controls), { events: page, pads: () => [] })
  let time = 0
  const moves: number[][] = []
  watchDrag(
    canvas,
    {
      drag: 'turn',
      doubleTap: 'center',
      touch: reader.touch,
      nudge(action, amount) {
        moves.push(amount)
        reader.nudge(action, amount)
      },
    },
    () => time,
  )
  function send(type: string, clientX: number, pointerId = 1, pointerType = 'touch', claimed = false) {
    const event = Object.assign(new Event(type, { cancelable: true }), { clientX, clientY: 0, pointerId, pointerType })
    if (claimed) event.preventDefault()
    const target = type === 'pointerup' || type === 'pointercancel' ? page : canvas
    target.dispatchEvent(event)
  }
  function tap(start: number, x = 0, duration = 30) {
    time = start
    send('pointerdown', x)
    time += duration
    send('pointerup', x)
  }
  return {
    moves,
    send,
    tap,
    read: () => reader.read()[0]!,
    frame: () => {
      time += 16
    },
  }
}
test('CAM-28 only a free finger nudges once per move, drained once per tick', () => {
  for (const frames of [1, 4]) {
    const { send, moves, read, frame } = picture()
    for (const device of ['mouse', 'pen', 'touch']) {
      send('pointerdown', 0, 1, device, device === 'touch')
      send('pointermove', 50, 1, device)
      send('pointerup', 50, 1, device)
    }
    send('pointerdown', 0)
    send('pointermove', 30)
    send('pointerdown', 90, 2)
    send('pointermove', 120, 2)
    send('pointerup', 120, 2)
    send('pointermove', 50)
    for (let index = 0; index < frames; index++) frame()
    expect(moves).toEqual([
      [0.3, 0],
      [0.2, 0],
    ])
    expect(read().sticks).toEqual({ turn: [0.5, 0] })
    expect(read().sticks).toEqual({})
  }
})
test('CAM-29 a double tap presses for just one read', () => {
  const { tap, read } = picture()
  tap(0)
  tap(250)
  expect(read().down).toEqual(['center'])
  expect(read().down).toEqual([])
})
test('CAM-29 late, distant, held or interrupted taps never recenter', () => {
  for (const kind of ['late', 'distant', 'held', 'drag', 'cancel']) {
    const { tap, send, read } = picture()
    tap(0, 0, kind === 'held' ? 200 : 30)
    if (kind === 'drag' || kind === 'cancel') {
      send('pointerdown', 0)
      send('pointermove', 45)
      send(kind === 'drag' ? 'pointerup' : 'pointercancel', 0)
    }
    tap(kind === 'late' ? 350 : 250, kind === 'distant' ? 40 : 0)
    expect(read().down).toEqual([])
  }
})
