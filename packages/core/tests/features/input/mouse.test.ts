// The mouse and the Mac trackpad on the game's picture: clicks, two-finger scrolls and pinches become actions, through
// the same reader as keys, pads and touch. Driven with stand-in events, so every case is exact.
import { expect, test } from 'bun:test'
import { type Bindings, type Controls, coreKinds, defaultBindings } from '../../../src/index.ts'
import { readInputs } from '../../../src/browser.ts'

const controls: Controls = {
  format: 2,
  id: 'controls',
  actions: [
    { id: 'move', label: 'Move', kind: 'stick', keys: [], pad: [], mouse: ['scroll'] },
    { id: 'jump', label: 'Jump', kind: 'button', keys: ['Space'], pad: [], mouse: ['click:right'] },
    { id: 'fire', label: 'Fire', kind: 'button', keys: [], pad: [], mouse: ['click:left'] },
    { id: 'zoom-in', label: 'Zoom in', kind: 'button', keys: [], pad: [], mouse: ['pinch:out'] },
    { id: 'next', label: 'Next', kind: 'button', keys: [], pad: [], mouse: ['scroll:down'] },
  ],
  players: [],
}

/** Sends an event by hand, with whatever fields a test gives it. */
function send(target: EventTarget, type: string, fields: Record<string, unknown> = {}): Event {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, fields)
  target.dispatchEvent(event)
  return event
}

/** A stand-in for the window and the game's picture: events are sent by hand, with whatever fields a test gives. */
function standIn(bindings: Bindings[] = defaultBindings(controls)) {
  const page = new EventTarget()
  const surface = new EventTarget()
  const reader = readInputs(controls, bindings, { events: page, pads: () => [], surface })
  return { reader, page, surface }
}

test('the controls kind takes a mouse list, and refuses an input the mouse does not have', () => {
  const { schema } = coreKinds.controls
  expect(schema.safeParse(controls).success).toBe(true)
  const wrong = structuredClone(controls)
  wrong.actions[1]!.mouse = ['click:thumb']
  expect(schema.safeParse(wrong).success).toBe(false)
  const stick = structuredClone(controls)
  stick.actions[0]!.mouse = ['click:left']
  expect(schema.safeParse(stick).success).toBe(false)
})

test('default bindings carry each action its mouse inputs, and none for an action without', () => {
  const [one] = defaultBindings(controls)
  expect(one?.mouse).toEqual({
    move: ['scroll'],
    jump: ['click:right'],
    fire: ['click:left'],
    'zoom-in': ['pinch:out'],
    next: ['scroll:down'],
  })
})

test('a held mouse button holds its action; a click that came and went between ticks still counts once', () => {
  const { reader, surface, page } = standIn()
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 2 })
  expect(reader.read()[0]?.down).toEqual(['jump'])
  expect(reader.read()[0]?.down).toEqual(['jump'])
  send(page, 'pointerup', { pointerType: 'mouse', button: 2 })
  expect(reader.read()[0]?.down).toEqual([])
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0 })
  send(page, 'pointerup', { pointerType: 'mouse', button: 0 })
  expect(reader.read()[0]?.down).toEqual(['fire'])
  expect(reader.read()[0]?.down).toEqual([])
  expect(reader.lastUsed()).toBe('mouse')
})

test('a Control click whose release was missed ends at the next click, not at the next right click', () => {
  const { reader, surface, page } = standIn()
  const down = () => reader.read()[0]?.down
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0, ctrlKey: true })
  expect(down()).toEqual(['jump'])
  // The button came up outside the window, so no pointerup arrived.
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0, ctrlKey: false })
  expect(down()).toEqual(['fire'])
  send(page, 'pointerup', { pointerType: 'mouse', button: 0 })
  expect(down()).toEqual([])
  send(page, 'blur')
  expect(down()).toEqual([])
})

test('a cancelled mouse pointer lets go of every button, and a cancelled finger lets go of none', () => {
  const { reader, surface } = standIn()
  const down = () => reader.read()[0]?.down
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0 })
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 2 })
  expect(down()).toEqual(['jump', 'fire'])
  send(surface, 'pointercancel', { pointerType: 'touch', button: -1 })
  expect(down()).toEqual(['jump', 'fire'])
  // A cancel names no button.
  send(surface, 'pointercancel', { pointerType: 'mouse', button: -1 })
  expect(down()).toEqual([])
})

test('on a Mac, Control and a click is a right click; a finger or a pen on the picture is not the mouse', () => {
  const { reader, surface, page } = standIn()
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0, ctrlKey: true })
  expect(reader.read()[0]?.down).toEqual(['jump'])
  send(page, 'pointerup', { pointerType: 'mouse', button: 0 })
  expect(reader.read()[0]?.down).toEqual([])
  send(surface, 'pointerdown', { pointerType: 'touch', button: 0 })
  expect(reader.read()[0]?.down).toEqual([])
})

test('a two-finger scroll pushes a scroll stick for the tick it came in, as a share of a full push', () => {
  const { reader, surface } = standIn()
  send(surface, 'wheel', { deltaX: 20, deltaY: 0, deltaMode: 0 })
  send(surface, 'wheel', { deltaX: 20, deltaY: -10, deltaMode: 0 })
  const [x = 0, y = 0] = reader.read()[0]?.sticks.move ?? []
  expect(x).toBeCloseTo(1, 5)
  expect(y).toBeCloseTo(-0.25, 5)
  expect(reader.read()[0]?.sticks.move).toBeUndefined()
})

test('a scroll counts as a press of its way for one tick; a pinch is a scroll with Control, and is not a scroll', () => {
  const { reader, surface } = standIn()
  send(surface, 'wheel', { deltaX: 0, deltaY: 30, deltaMode: 0 })
  expect(reader.read()[0]?.down).toEqual(['next'])
  expect(reader.read()[0]?.down).toEqual([])
  send(surface, 'wheel', { deltaX: 0, deltaY: -8, deltaMode: 0, ctrlKey: true })
  const [one] = reader.read()
  expect(one?.down).toEqual(['zoom-in'])
  expect(one?.sticks.move).toBeUndefined()
})

test('the picture keeps its scrolls and pinches from the page, and right click opens no menu', () => {
  const { surface } = standIn()
  expect(send(surface, 'wheel', { deltaY: 30 }).defaultPrevented).toBe(true)
  expect(send(surface, 'contextmenu').defaultPrevented).toBe(true)
})

test('a game with no mouse inputs leaves the page its scroll and its menu', () => {
  const plain: Controls = { ...controls, actions: [{ id: 'jump', label: 'J', kind: 'button', keys: [], pad: [] }] }
  const page = new EventTarget()
  const surface = new EventTarget()
  readInputs(plain, defaultBindings(plain), { events: page, pads: () => [], surface })
  const wheel = new Event('wheel', { cancelable: true })
  surface.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(false)
})

test('bindings kept from before the mouse (no mouse field) still read, with no mouse inputs', () => {
  const old = defaultBindings(controls).map(({ keys, pad, tap }) => ({ keys, pad, tap }))
  const { reader, surface } = standIn(old)
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 2 })
  expect(reader.read()[0]?.down).toEqual([])
})

test('stop lets go of the picture too', () => {
  const { reader, surface } = standIn()
  reader.stop()
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 2 })
  expect(reader.read()[0]?.down).toEqual([])
})

test("the page keeps or gives up its menu and scroll by the player's own bindings, after a remap too", () => {
  const plain: Controls = { ...controls, actions: [{ id: 'jump', label: 'J', kind: 'button', keys: [], pad: [] }] }
  const bindings = defaultBindings(plain)
  const page = new EventTarget()
  const surface = new EventTarget()
  const reader = readInputs(plain, bindings, { events: page, pads: () => [], surface })
  expect(send(surface, 'contextmenu').defaultPrevented).toBe(false)
  // Remapped in place, as the shell does: Jump to a right click, then to a scroll down.
  bindings[0]!.mouse = { jump: ['click:right'] }
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 2 })
  expect(reader.read()[0]?.down).toEqual(['jump'])
  expect(send(surface, 'contextmenu').defaultPrevented).toBe(true)
  expect(send(surface, 'wheel', { deltaY: 30 }).defaultPrevented).toBe(false)
  bindings[0]!.mouse = { jump: ['scroll:down'] }
  expect(send(surface, 'wheel', { deltaY: 30 }).defaultPrevented).toBe(true)
  expect(send(surface, 'contextmenu').defaultPrevented).toBe(false)
})

test('forget drops a key or click that came and went, as on a menu, and keeps a key held from before the menu', () => {
  const { reader, surface, page } = standIn()
  // A tap on a menu: down and up before the game reads.
  send(page, 'keydown', { code: 'Space' })
  send(page, 'keyup', { code: 'Space' })
  send(surface, 'pointerdown', { pointerType: 'mouse', button: 0 })
  send(page, 'pointerup', { pointerType: 'mouse', button: 0 })
  reader.forget()
  expect(reader.read()[0]?.down).toEqual([])
  // A key pressed in play and still held through the menu is still held.
  send(page, 'keydown', { code: 'Space' })
  expect(reader.read()[0]?.down).toEqual(['jump'])
  reader.forget()
  expect(reader.read()[0]?.down).toEqual(['jump'])
})

test('forget keeps a touch held across a resume, and drops one that came and went on the pause menu', () => {
  const { reader } = standIn()
  // A finger on the on-screen stick and Jump, held through pause and back to play.
  reader.touch('move', [1, 0])
  reader.touch('jump', true)
  expect(reader.read()[0]).toEqual({
    down: ['jump'],
    sticks: { move: [1, 0] },
  })
  reader.forget()
  expect(reader.read()[0]).toEqual({
    down: ['jump'],
    sticks: { move: [1, 0] },
  })
  // Both let go, then Jump tapped on the pause menu before play comes back: the tap is the menu's.
  reader.touch('move', false)
  reader.touch('jump', false)
  reader.touch('jump', true)
  reader.touch('jump', false)
  reader.forget()
  expect(reader.read()[0]).toEqual({ down: [], sticks: {} })
})
