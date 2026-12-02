// The camera's own gestures, read from a stand-in canvas: each becomes one push of the `camera` or `zoom` stick a
// frame, as the pad's right stick and the keys push them (criterion 2 in Node; the browser journey sends real events).
import { expect, test } from 'bun:test'
import { readGestures } from '../../../src/features/camera/gestures.ts'

type Push = [string, boolean | [number, number]]

function standIn() {
  const canvas = new EventTarget() as EventTarget & { getBoundingClientRect(): { left: number; width: number } }
  canvas.getBoundingClientRect = () => ({ left: 0, width: 800 })
  const pushes: Push[] = []
  let next: FrameRequestCallback | undefined
  readGestures(
    canvas as unknown as HTMLCanvasElement,
    (action, value) => pushes.push([action, value]),
    (run) => {
      next = run
      return 0
    },
  )
  const send = (type: string, fields: Record<string, unknown>): void => {
    canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields))
  }
  /** One frame: what the gestures pushed in it. */
  const frame = (): Push[] => {
    pushes.length = 0
    next?.(0)
    return [...pushes]
  }
  return { send, frame, canvas }
}
const wheel = (deltaX: number, deltaY: number, ctrlKey = false) => ({ deltaX, deltaY, ctrlKey, deltaMode: 0 })

test('a trackpad two-finger drag turns the camera, and its pinch (a wheel with Ctrl) zooms', () => {
  const g = standIn()
  g.send('wheel', wheel(-6, 0))
  const [turn] = g.frame()
  expect(turn?.[0]).toBe('camera')
  expect((turn?.[1] as [number, number] | undefined)?.[0]).toBeLessThan(0)
  g.send('wheel', wheel(0, 4, true))
  const pushed = g.frame()
  expect(pushed[0]).toEqual(['camera', false])
  expect(pushed[1]?.[0]).toBe('zoom')
  expect((pushed[1]?.[1] as [number, number] | undefined)?.[1]).toBeGreaterThan(0)
  expect(g.frame()).toEqual([['zoom', false]])
  expect(g.frame()).toEqual([])
})

test('a mouse wheel zooms, and a mouse drag turns from anywhere on the canvas', () => {
  const g = standIn()
  g.send('wheel', wheel(0, -100))
  expect(g.frame()[0]?.[0]).toBe('zoom')
  g.send('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 100, clientY: 300 })
  g.send('pointermove', { pointerId: 1, clientX: 130, clientY: 300 })
  const pushed = g.frame()
  expect(pushed).toContainEqual(['camera', [1, 0]])
})

test('a touch drag on the right half turns; on the left half it leaves the stick alone', () => {
  const g = standIn()
  g.send('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 300 })
  g.send('pointermove', { pointerId: 1, clientX: 260, clientY: 300 })
  expect(g.frame()).toEqual([])
  g.send('pointerup', { pointerId: 1 })
  g.send('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 600, clientY: 300 })
  g.send('pointermove', { pointerId: 2, clientX: 594, clientY: 306 })
  expect(g.frame()).toEqual([['camera', [-0.5, 0.5]]])
})

test('two fingers spreading apart zoom in, pinching together zooms out', () => {
  const g = standIn()
  g.send('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 500, clientY: 300 })
  g.send('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 600, clientY: 300 })
  g.send('pointermove', { pointerId: 2, clientX: 660, clientY: 300 })
  const spread = g.frame().find(([action]) => action === 'zoom')
  expect((spread?.[1] as [number, number] | undefined)?.[1]).toBeLessThan(0)
  g.send('pointermove', { pointerId: 2, clientX: 560, clientY: 300 })
  const pinched = g.frame().find(([action]) => action === 'zoom')
  expect((pinched?.[1] as [number, number] | undefined)?.[1]).toBeGreaterThan(0)
})

test('the page does not scroll or zoom when the wheel or a Safari pinch is on the canvas', () => {
  const g = standIn()
  for (const type of ['wheel', 'gesturestart', 'gesturechange']) {
    const event = Object.assign(new Event(type, { cancelable: true }), wheel(0, 3, true))
    g.canvas.dispatchEvent(event)
    expect({ type, stopped: event.defaultPrevented }).toEqual({ type, stopped: true })
  }
})

test('a mouse that moves with no button held ends its drag, so a let-go off the canvas never leaves it turning', () => {
  const { send, frame } = standIn()
  send('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 300, buttons: 1 })
  frame()
  // The let-go happened off the canvas and was never heard; the mouse comes back with no button down.
  send('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 500, clientY: 300, buttons: 0 })
  expect(frame()).toEqual([])
  send('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 600, clientY: 300, buttons: 0 })
  expect(frame()).toEqual([])
})
