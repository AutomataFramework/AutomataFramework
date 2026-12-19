import { distance2D } from '@automataframework/core'
import { type ReadableAtom, atom } from 'nanostores'

/** What the page has now: keys, a pad in use, a touch screen. A screen's part can follow each (`when`). */
export type Has = { keys: boolean; pad: boolean; touch: boolean; canRumblePad?: boolean }

/** The device the player used last. Keys and the mouse are told apart: the key caps show clicks after the mouse. */
export type Device = 'touch' | 'pad' | 'keys' | 'mouse'

type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

/** A stick pushed this far or less is resting: a worn stick drifts a little and is no use of the pad. */
const restingStick = 0.25
/** A mouse that moved less than this is a hand brushing the desk, not the mouse in use. */
const mouseMovePixels = 4
/** A browser makes up mouse events for a touch for about this long after it. */
const madeUpMouseMs = 800
/** How long the last pad may be gone before the pad stops counting as the device in use. */
const padGoneMs = 1000

/** A finger or a pen, which a browser may follow with mouse events it makes up. */
const fromTouch = (event: PointerEvent): boolean => event.pointerType === 'touch' || event.pointerType === 'pen'

/**
 * Which device was used last, for the whole page (Observer: the controls banner and the key caps hear one store). A
 * key press, a press of the mouse or a finger, a scroll, a pad button or a stick moves it; `poll` reads the pads once
 * a drawn frame. Listeners are on the way down (capture), so a key that goes to a waiting remap still counts.
 */
export function watchDevice(options: {
  events: Events
  pads(): (Gamepad | null)[]
  now(): number
  /** True where the main pointer is a finger: the store starts on 'touch', else on 'keys'. */
  coarse: boolean
  /** True for an event that is not a use of a device: one on the strip's own parts. */
  ignore?(event: Event): boolean
  /** True where the page has a touch screen. */
  touchScreen?: boolean
}): {
  device: ReadableAtom<Device>
  has: ReadableAtom<Has>
  activePad(): Gamepad | undefined
  poll(): void
  stop(): void
} {
  const first: Device = options.coarse ? 'touch' : 'keys'
  const device = atom<Device>(first)
  // A finger-first device has keys only once one is pressed; a pad counts from its first press until it is gone.
  const has = atom<Has>({ keys: !options.coarse, pad: false, touch: options.touchScreen === true })
  const hasNow = (name: keyof Has, on: boolean): void => {
    if (has.get()[name] !== on) has.set({ ...has.get(), [name]: on })
  }
  const use = (next: Device): void => {
    if (next === 'keys') hasNow('keys', true)
    if (next === 'pad') hasNow('pad', true)
    if (device.get() !== next) device.set(next)
  }
  let touchedAt = Number.NEGATIVE_INFINITY
  // Where the mouse was when it began to be watched for a move: set again whenever the store leaves the mouse.
  let anchor: { x: number; y: number } | undefined
  device.listen(() => (anchor = undefined))
  const madeUp = (): boolean => options.now() - touchedAt < madeUpMouseMs

  const heard: Record<string, (event: Event) => void> = {
    keydown: (event) => (event as KeyboardEvent).repeat || use('keys'),
    pointerdown: (event) => {
      if (fromTouch(event as PointerEvent)) {
        touchedAt = options.now()
        use('touch')
      } else if ((event as PointerEvent).pointerType === 'mouse' && !madeUp()) use('mouse')
    },
    wheel: () => madeUp() || use('mouse'),
    pointermove: (event) => {
      const move = event as PointerEvent
      if (fromTouch(move)) touchedAt = options.now()
      if (move.pointerType !== 'mouse' || madeUp()) return
      const now = device.get()
      if (now !== 'touch' && now !== 'pad') return
      if (!anchor) anchor = { x: move.clientX, y: move.clientY }
      else if (distance2D({ x: move.clientX, y: move.clientY }, anchor) >= mouseMovePixels) use('mouse')
    },
  }
  const listeners = Object.entries(heard).map(([type, run]) => {
    const listener = (event: Event): void => {
      if (!options.ignore?.(event)) run(event)
    }
    options.events.addEventListener(type, listener, { capture: true, passive: true })
    return [type, listener] as const
  })

  const busyBefore = new Map<number, boolean>()
  let active: Gamepad | undefined
  let padSeenAt = options.now()
  return {
    device,
    has,
    activePad: () => active,
    poll(): void {
      const now = options.now()
      const connected = options.pads().filter((one): one is Gamepad => one?.connected === true)
      if (connected.length === 0) hasNow('pad', false)
      if (connected.length > 0) padSeenAt = now
      else if (device.get() === 'pad' && now - padSeenAt >= padGoneMs) use(first)
      active = connected.find((pad) => pad.index === active?.index)
      connected.forEach((pad) => {
        const index = pad.index
        const busy = busyNow(pad)
        if (busy && !busyBefore.get(index)) {
          active = pad
          use('pad')
        }
        busyBefore.set(index, busy)
      })
      for (const index of busyBefore.keys()) if (!connected.some((pad) => pad.index === index)) busyBefore.delete(index)
      const canRumble = typeof active?.vibrationActuator?.playEffect === 'function'
      if (canRumble || has.get().canRumblePad) hasNow('canRumblePad', canRumble)
    },
    stop(): void {
      for (const [type, listener] of listeners) options.events.removeEventListener(type, listener, { capture: true })
    },
  }
}

/**
 * A button down or a stick pushed. Only the standard layout says which axes are sticks (0 to 3); elsewhere a trigger
 * may rest at the end of its axis, so only the first stick is read.
 */
function busyNow(pad: Gamepad): boolean {
  const sticks = pad.mapping === 'standard' ? pad.axes.slice(0, 4) : pad.axes.slice(0, 2)
  return pad.buttons.some((button) => button.pressed) || sticks.some((axis) => Math.abs(axis) > restingStick)
}
