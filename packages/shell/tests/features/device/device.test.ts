import { expect, test } from 'bun:test'
import { type Device, watchDevice } from '../../../src/features/device/device.ts'

type Heard = (event: Event) => void

/** A stand-in page: events sent by hand, pads set by hand, and a clock moved by hand. */
function standIn(options: { coarse?: boolean; ignore?: (event: Event) => boolean } = {}) {
  const listeners = new Map<string, Set<Heard>>()
  const events = {
    addEventListener: (type: string, heard: Heard) =>
      void listeners.set(type, (listeners.get(type) ?? new Set()).add(heard)),
    removeEventListener: (type: string, heard: Heard) => void listeners.get(type)?.delete(heard),
  }
  let time = 0
  let pads: (Gamepad | null)[] = []
  const watcher = watchDevice({
    events,
    pads: () => pads,
    now: () => time,
    coarse: options.coarse ?? false,
    ...(options.ignore ? { ignore: options.ignore } : {}),
  })
  const send = (type: string, fields: Record<string, unknown> = {}): void => {
    const event = Object.assign(new Event(type), fields)
    for (const heard of listeners.get(type) ?? []) heard(event)
  }
  return {
    watcher,
    listeners,
    device: (): Device => watcher.device.get(),
    send,
    key: (repeat = false) => send('keydown', { repeat }),
    pointer: (pointerType: string) => send('pointerdown', { pointerType }),
    move: (clientX: number, clientY = 0) => send('pointermove', { pointerType: 'mouse', clientX, clientY }),
    wait: (ms: number) => void (time += ms),
    setPads: (next: (Gamepad | null)[]) => void (pads = next),
  }
}

const pad = ({ pressed = false, axes = [0, 0, 0, 0], connected = true } = {}): Gamepad =>
  ({
    connected,
    mapping: 'standard',
    axes,
    buttons: Array.from({ length: 17 }, (_, index) => ({ pressed: pressed && index === 0, touched: false, value: 0 })),
  }) as unknown as Gamepad

test('it starts on touch where the main pointer is a finger, else on keys', () => {
  expect(standIn({ coarse: true }).device()).toBe('touch')
  expect(standIn({ coarse: false }).device()).toBe('keys')
})

test('a key press is keys; a held key repeating changes nothing', () => {
  const page = standIn({ coarse: true })
  page.key(true)
  expect(page.device()).toBe('touch')
  page.key()
  expect(page.device()).toBe('keys')
})

test('a touch or pen press is touch; a mouse press or a scroll is the mouse', () => {
  const page = standIn()
  page.pointer('touch')
  expect(page.device()).toBe('touch')
  page.wait(1000)
  page.pointer('mouse')
  expect(page.device()).toBe('mouse')
  page.key()
  page.pointer('pen')
  expect(page.device()).toBe('touch')
  page.wait(1000)
  page.send('wheel')
  expect(page.device()).toBe('mouse')
})

test('a mouse move counts only from touch or the pad, and only once it has moved 4 px', () => {
  const page = standIn()
  page.move(0)
  page.move(50)
  expect(page.device()).toBe('keys')
  page.pointer('touch')
  page.wait(1000)
  page.move(100)
  page.move(103)
  expect(page.device()).toBe('touch')
  page.move(104)
  expect(page.device()).toBe('mouse')
})

test('the mouse events a browser makes up after a touch are dropped: 799 ms is, 801 ms is not', () => {
  const page = standIn()
  page.pointer('touch')
  page.wait(799)
  page.pointer('mouse')
  page.send('wheel')
  expect(page.device()).toBe('touch')
  page.wait(2)
  page.pointer('mouse')
  expect(page.device()).toBe('mouse')
})

test('a tablet with a keyboard: a touch and its made-up mouse events stay on touch; a real key goes to keys', () => {
  const page = standIn({ coarse: true })
  page.key()
  page.pointer('touch')
  page.wait(100)
  page.pointer('mouse')
  page.move(10)
  page.move(30)
  expect(page.device()).toBe('touch')
  page.key()
  expect(page.device()).toBe('keys')
})

test('a pad counts on the frame it goes from idle to busy: a button, or a stick past 0.25 (not at 0.25)', () => {
  const page = standIn()
  page.setPads([pad({ axes: [0.25, 0, 0, 0] })])
  page.watcher.poll()
  expect(page.device()).toBe('keys')
  page.setPads([pad({ axes: [0.26, 0, 0, 0] })])
  page.watcher.poll()
  expect(page.device()).toBe('pad')
  page.key()
  page.setPads([pad({ pressed: true })])
  page.watcher.poll()
  expect(page.device()).toBe('keys')
  page.setPads([pad()])
  page.watcher.poll()
  page.setPads([pad({ pressed: true })])
  page.watcher.poll()
  expect(page.device()).toBe('pad')
})

test('a stick held past 0.25 counts once, so a key after it stays keys', () => {
  const page = standIn()
  page.setPads([pad({ axes: [0, -0.9, 0, 0] })])
  page.watcher.poll()
  expect(page.device()).toBe('pad')
  page.key()
  page.watcher.poll()
  page.watcher.poll()
  expect(page.device()).toBe('keys')
})

test('a pad that goes away: 999 ms keeps the pad, 1000 ms goes back to where it started', () => {
  const page = standIn({ coarse: true })
  page.setPads([pad({ pressed: true })])
  page.watcher.poll()
  expect(page.device()).toBe('pad')
  page.setPads([pad({ connected: false })])
  page.watcher.poll()
  page.wait(999)
  page.watcher.poll()
  expect(page.device()).toBe('pad')
  page.wait(1)
  page.watcher.poll()
  expect(page.device()).toBe('touch')
  page.setPads([pad({ pressed: true })])
  page.watcher.poll()
  expect(page.device()).toBe('pad')
})

test('an ignored event changes nothing', () => {
  const page = standIn({ ignore: () => true })
  page.pointer('touch')
  page.send('wheel')
  expect(page.device()).toBe('keys')
})

test('the store tells its listeners only on a change, and stop() takes every listener off the page', () => {
  const page = standIn()
  const seen: Device[] = []
  page.watcher.device.listen((device) => seen.push(device))
  page.key()
  page.key()
  page.pointer('touch')
  page.pointer('touch')
  expect(seen).toEqual(['touch'])
  page.watcher.stop()
  expect([...page.listeners.values()].every((set) => set.size === 0)).toBe(true)
})

test('what the page has: keys off a finger-first device until a key, touch where told, a pad once pressed until gone', () => {
  const phone = standIn({ coarse: true })
  expect(phone.watcher.has.get()).toEqual({ keys: false, pad: false, touch: false })
  phone.key()
  expect(phone.watcher.has.get().keys).toBe(true)
  const computer = standIn({ coarse: false })
  expect(computer.watcher.has.get().keys).toBe(true)
  // A pad that is only there is not a pad in use: it counts from its first press.
  computer.setPads([pad()])
  computer.watcher.poll()
  expect(computer.watcher.has.get().pad).toBe(false)
  computer.setPads([pad({ pressed: true })])
  computer.watcher.poll()
  expect(computer.watcher.has.get().pad).toBe(true)
  computer.setPads([pad()])
  computer.watcher.poll()
  expect(computer.watcher.has.get().pad).toBe(true)
  // Gone: false on the next frame.
  computer.setPads([])
  computer.watcher.poll()
  expect(computer.watcher.has.get().pad).toBe(false)
})

test('a touch screen is told by the page', () => {
  const listeners = { addEventListener: () => {}, removeEventListener: () => {} }
  const watcher = watchDevice({ events: listeners, pads: () => [], now: () => 0, coarse: true, touchScreen: true })
  expect(watcher.has.get().touch).toBe(true)
})

test('A26: rumble follows the last pad used, including after a different pad disconnects', () => {
  const page = standIn()
  const silent = Object.assign(pad(), { index: 0 })
  const motor = Object.assign(pad({ pressed: true }), {
    index: 1,
    vibrationActuator: { playEffect: async () => 'complete' },
  })
  page.setPads([silent, motor])
  page.watcher.poll()
  expect(page.watcher.activePad()).toBe(motor)
  expect(page.watcher.has.get().canRumblePad).toBe(true)
  page.setPads([null, motor])
  page.watcher.poll()
  expect(page.watcher.activePad()).toBe(motor)
  page.setPads([Object.assign(pad({ pressed: true }), { index: 0 }), motor])
  page.watcher.poll()
  expect(page.watcher.has.get().canRumblePad).toBe(false)
  expect(page.watcher.activePad()?.index).toBe(0)
})
