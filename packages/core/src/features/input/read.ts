import { clamp } from '../maths/numbers.ts'
import { length2D } from '../maths/vector-2d.ts'
import type { Inputs, PlayerInput } from '../game/game.ts'
import type { Action, Bindings, Controls } from './controls.ts'
import { stickDirections } from './directions.ts'
import { type Seat, seatAt } from './seats.ts'

type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
/**
 * Where input comes from. The browser's own by default; a test hands in its own. `surface` is the game's picture: the
 * mouse and the trackpad count only there, so a click on a menu is never a game's click.
 */
export type InputEnv = { events: Events; pads(): (Gamepad | null)[]; surface?: Events }
type Vector = [number, number]

const deadzone = 0.2
const browserEnv = (): InputEnv => ({
  events: globalThis,
  pads: () => Array.from(globalThis.navigator?.getGamepads?.() ?? []),
})

const press = (pad: Gamepad, button: number): boolean => pad.buttons[button]?.pressed === true
const axis = (pad: Gamepad, index: number): number => pad.axes[index] ?? 0

/** One pad input as true or false: `button:3`, `axis:0:+` or `axis:0:-`. */
function padDown(pad: Gamepad, id: string): boolean {
  const [kind, index, sign] = id.split(':')
  const n = Number(index)
  if (kind === 'button') return press(pad, n)
  if (kind === 'axis') return sign === '-' ? axis(pad, n) < -0.5 : axis(pad, n) > 0.5
  return false
}

function stickPush(vector: Vector, stickAxis: Action['axis']): Vector {
  if (!stickAxis) return vector
  const amount = stickAxis === 'horizontal' ? vector[0] : vector[1]
  if (Math.abs(amount) < deadzone) return [0, 0]
  return stickAxis === 'horizontal' ? [amount, 0] : [0, amount]
}

/** One pad input as a push: `stick:left`, `stick:right` or `dpad`. Down is positive, as on the screen. */
function padVector(pad: Gamepad, id: string, stickAxis: Action['axis']): Vector {
  if (id === 'dpad') {
    const x = Number(press(pad, 15)) - Number(press(pad, 14))
    const y = Number(press(pad, 13)) - Number(press(pad, 12))
    return stickPush([x, y], stickAxis)
  }
  if (id !== 'stick:left' && id !== 'stick:right') return [0, 0]
  const start = id === 'stick:left' ? 0 : 2
  const vector: Vector = [axis(pad, start), axis(pad, start + 1)]
  if (stickAxis) return stickPush(vector, stickAxis)
  const length = length2D({ x: vector[0], y: vector[1] })
  if (length < deadzone) return [0, 0]
  return length > 1 ? [vector[0] / length, vector[1] / length] : vector
}

/** A scroll of this many pixels in one tick is a full push of a `scroll` stick. */
const fullScroll = 40
/** A scroll or pinch smaller than this, in pixels, is a resting finger, not a press. */
const scrollPress = 2
const clicks: Record<number, string> = { 0: 'click:left', 1: 'click:middle', 2: 'click:right' }
const share = (n: number): number => clamp(n / fullScroll, -1, 1)
// A wheel counts in pixels, lines or pages: lines and pages are turned into about as many pixels.
const pixels = (event: WheelEvent): number => (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1)

const nonzero = (vector: Vector | undefined): vector is Vector =>
  vector !== undefined && (vector[0] !== 0 || vector[1] !== 0)

/**
 * Reads the keyboard, the gamepads, the touch controls, and the mouse and trackpad on `surface`, into the `Inputs` a
 * game's `update` takes, one entry per seat (one per binding by default). Changes to either list apply on the next
 * read. Touch beats the pad, the pad beats the mouse and the mouse beats the keys.
 */
export function readInputs(
  controls: Controls,
  bindings: Bindings[],
  given: Partial<InputEnv> = {},
  seats?: readonly Seat[],
) {
  const places = seats ?? bindings
  const seat = (player: number): Seat => seatAt(seats, player)
  const env: InputEnv = { ...browserEnv(), ...given }
  const held = new Set<string>()
  const keysPending = new Set<string>()
  const touchHeld = new Map<string, boolean | Vector>()
  const touchPending = new Set<string>()
  const latched = new Set<string>()
  const wasDown = new Set<string>()
  const seenPads = new Set<number>()
  // Pad inputs held across a menu, keyed by pad index and binding. Each stays with the menu until release.
  const padHeldOver = new Set<string>()
  // Keys pressed on a menu and still held when play started or came back: a button skips each one until it is let go,
  // as a pad button. A stick still takes it, as it takes a pad stick held over.
  const keysHeldOver = new Set<string>()
  // A game screen polls the reader while open. Its held directions must return to rest before play uses them.
  const screenKeys = new Set<string>()
  let used: 'touch' | 'pad' | 'keys' | 'mouse' = 'keys'
  let padBusy = false
  let playing = false

  const onDown = (event: Event): void => {
    const { code, ctrlKey, metaKey, altKey } = event as KeyboardEvent
    // In play a game's own key is the game's: Tab as `next` must not move the page's focus too, which would pause
    // the game. The bindings are read here, so a remap counts at once; a shortcut with Control, Command or Alt, and
    // every key on a screen, stay the browser's.
    const bound = (): boolean =>
      bindings.some(
        (own, index) =>
          (!seats || seats.some((place) => place?.keys === index)) &&
          Object.values(own.keys).some((codes) => codes.includes(code)),
      )
    if (playing && !ctrlKey && !metaKey && !altKey && bound()) event.preventDefault()
    // A held key repeats its keydown: only the first one is a press, so a key held from play is not a menu's press.
    if (held.has(code)) return
    held.add(code)
    keysPending.add(code)
    used = 'keys'
  }
  const onUp = (event: Event): void => {
    const code = (event as KeyboardEvent).code
    held.delete(code)
    keysHeldOver.delete(code)
    screenKeys.delete(code)
  }
  const onBlur = (): void => {
    held.clear()
    keysHeldOver.clear()
    screenKeys.clear()
  }
  env.events.addEventListener('keydown', onDown)
  env.events.addEventListener('keyup', onUp)
  env.events.addEventListener('blur', onBlur)
  // What the mouse is bound to is read at each event, so a remap takes the page's scroll and menu, or gives them back.
  const mouse = listenToMouse(
    () => (!seats || seats.some((place) => place?.mouse) ? Object.values(bindings[0]?.mouse ?? {}).flat() : []),
    env,
    () => (used = 'mouse'),
  )

  /** Which player's pads are there, and which were there and have gone. */
  function scan(pads: (Gamepad | null)[]): {
    pad: (index: number | undefined) => Gamepad | undefined
    missing: number[]
  } {
    const pad = (index: number | undefined): Gamepad | undefined =>
      pads.find((one) => one?.connected && one.index === index) ?? undefined
    const missing: number[] = []
    let busy = false
    for (let player = 0; player < places.length; player += 1) {
      const index = seat(player)?.pad
      if (index === undefined) continue
      const one = pad(index)
      if (one) {
        seenPads.add(index)
        busy ||= one.buttons.some((button) => button.pressed) || one.axes.some((value) => Math.abs(value) > 0.5)
      } else if (seenPads.has(index)) missing.push(player)
    }
    if (busy && !padBusy) used = 'pad'
    padBusy = busy
    return { pad, missing }
  }

  const keyOn = (code: string | undefined): number =>
    code !== undefined && !screenKeys.has(code) && (held.has(code) || keysPending.has(code)) ? 1 : 0
  const keyVector = (action: Action, codes: string[]): Vector => {
    const directions = stickDirections(action)
    const left = keyOn(codes[directions.indexOf('left')])
    const right = keyOn(codes[directions.indexOf('right')])
    const up = keyOn(codes[directions.indexOf('up')])
    const down = keyOn(codes[directions.indexOf('down')])
    return [right - left, down - up]
  }

  return {
    /** The inputs for this tick. A press that began and ended since the last call still counts once. */
    read(): Inputs {
      const { pad } = scan(env.pads())
      for (const name of padHeldOver) {
        const [index, ...parts] = name.split(':')
        const one = pad(Number(index))
        const id = parts.join(':')
        if (!one || !(padDown(one, id) || nonzero(padVector(one, id, undefined)))) padHeldOver.delete(name)
      }
      const inputs = places.map((_, player): PlayerInput => {
        const place = seat(player)
        if (!place) {
          for (const action of controls.actions) {
            const key = `${player}:${action.id}`
            latched.delete(key)
            wasDown.delete(key)
            touchHeld.delete(key)
          }
          return { down: [], sticks: {}, away: true }
        }
        const own = bindings[player]
        const keys = place.keys === undefined ? undefined : bindings[place.keys]?.keys
        const down: string[] = []
        const sticks: Record<string, Vector> = {}
        const one = pad(place.pad)
        for (const action of controls.actions) {
          const key = `${player}:${action.id}`
          const codes = keys?.[action.id] ?? []
          const padIds = own ? (own.pad[action.id] ?? []) : action.pad
          const mouseIds = place.mouse ? (bindings[0]?.mouse?.[action.id] ?? []) : []
          const touch = touchHeld.get(key)
          if (action.kind === 'stick') {
            const fromTouch = Array.isArray(touch) ? stickPush(touch, action.axis) : undefined
            const fromPad = one
              ? padIds
                  .filter((id) => !padHeldOver.has(one.index + ':' + id))
                  .map((id) => padVector(one, id, action.axis))
              : []
            const fromMouse = mouseIds.includes('scroll') ? mouse.scroll(action.axis) : undefined
            const chosen = [fromTouch, ...fromPad, fromMouse, keyVector(action, codes)].find(nonzero)
            if (chosen) sticks[action.id] = chosen
            continue
          }
          const raw =
            touch === true ||
            touchPending.has(key) ||
            (one !== undefined && padIds.some((id) => !padHeldOver.has(`${one.index}:${id}`) && padDown(one, id))) ||
            mouseIds.some((id) => mouse.down(id)) ||
            codes.some((code) => !keysHeldOver.has(code) && keyOn(code))
          if (own?.tap.includes(action.id) && action.canTap === true) {
            if (raw && !wasDown.has(key)) {
              if (latched.has(key)) latched.delete(key)
              else latched.add(key)
            }
            if (latched.has(key)) down.push(action.id)
          } else if (raw) down.push(action.id)
          if (raw) wasDown.add(key)
          else wasDown.delete(key)
        }
        // Early times travel with the inputs, so a replay reads the ones it was recorded with.
        return own?.early && Object.keys(own.early).length > 0
          ? { down, sticks, early: { ...own.early } }
          : { down, sticks }
      })
      keysPending.clear()
      touchPending.clear()
      mouse.next()
      return inputs
    },
    /**
     * Drops the presses that came and went since the last read, so a key tapped on a menu is not a game's press when
     * play starts. A pad button still held, or a key pressed on the menu and still held, waits until it is let go
     * before it is a button's press, as the menu acted on it. A stick takes it at once; a key already held in play
     * stays held. After a game screen, held keys and stick directions also wait for release.
     */
    forget(from?: 'game-screen'): void {
      const { pad } = scan(env.pads())
      for (let player = 0; player < places.length; player += 1) {
        const one = pad(seat(player)?.pad)
        if (one && from === 'game-screen')
          for (const id of ['dpad', 'stick:left', 'stick:right']) {
            if (nonzero(padVector(one, id, undefined))) padHeldOver.add(one.index + ':' + id)
          }
        one?.buttons.forEach((button, index) => button.pressed && padHeldOver.add(`${one.index}:button:${index}`))
      }
      if (from === 'game-screen') for (const code of held) screenKeys.add(code)
      for (const code of keysPending) if (held.has(code)) keysHeldOver.add(code)
      keysPending.clear()
      touchPending.clear()
      mouse.next()
    },
    /** The shell says when play shows (true) and when a screen does (false, as at the start): see `onDown`. */
    inPlay(on: boolean): void {
      playing = on
    },
    /** Which kind of control was used last, so the game can show the right buttons. */
    lastUsed: (): 'touch' | 'pad' | 'keys' | 'mouse' => used,
    /** The players (0 is player 1) whose gamepad was there and is not any more. */
    padsMissing: (): number[] => scan(env.pads()).missing,
    /** What the on-screen controls call: a button is held (`true`) or let go (`false`); a stick is pushed `[x, y]` or let go. */
    touch(action: string, value: boolean | Vector, player = 0): void {
      const key = `${player}:${action}`
      const released = value === false || (Array.isArray(value) && !nonzero(value))
      if (released) touchHeld.delete(key)
      else {
        touchHeld.set(key, value)
        touchPending.add(key)
        used = 'touch'
      }
    },
    /** Stops listening. */
    stop(): void {
      env.events.removeEventListener('keydown', onDown)
      env.events.removeEventListener('keyup', onUp)
      env.events.removeEventListener('blur', onBlur)
      mouse.stop()
    },
  }
}

/**
 * The mouse and the trackpad on the game's picture. A button held there is held until it is let go anywhere; a click
 * that came and went between two ticks still counts once. Scrolls and pinches add up over a tick and count for that
 * tick only. The picture keeps them from the page (no page scroll or zoom), and its right click from the browser's
 * menu, only while a seat takes them, read at each event so a remap counts at once.
 */
function listenToMouse(bound: () => string[], env: InputEnv, onUse: () => void) {
  const takesWheel = (): boolean => bound().some((id) => id.startsWith('scroll') || id.startsWith('pinch'))
  const held = new Set<string>()
  const pending = new Set<string>()
  const fromButton = new Map<number, string>()
  let x = 0
  let y = 0
  let pinch = 0

  const onDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    // A Mac's Control and a click is its right click.
    const id = e.button === 0 && e.ctrlKey ? 'click:right' : clicks[e.button]
    if (id === undefined) return
    fromButton.set(e.button, id)
    held.add(id)
    pending.add(id)
    onUse()
  }
  const onUp = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    const id = fromButton.get(e.button)
    if (id !== undefined) held.delete(id)
    fromButton.delete(e.button)
  }
  const onBlur = (): void => {
    held.clear()
    fromButton.clear()
  }
  const onWheel = (event: Event): void => {
    const e = event as WheelEvent
    if (!takesWheel()) return
    e.preventDefault()
    const scale = pixels(e)
    // A pinch on a trackpad comes as a scroll with Control held.
    if (e.ctrlKey) pinch += (e.deltaY ?? 0) * scale
    else {
      x += (e.deltaX ?? 0) * scale
      y += (e.deltaY ?? 0) * scale
    }
    onUse()
  }
  const onMenu = (event: Event): void => {
    if (bound().includes('click:right')) event.preventDefault()
  }
  const surface = env.surface
  surface?.addEventListener('pointerdown', onDown)
  env.events.addEventListener('pointerup', onUp)
  env.events.addEventListener('blur', onBlur)
  surface?.addEventListener('wheel', onWheel, { passive: false })
  surface?.addEventListener('contextmenu', onMenu)

  const ways: Record<string, () => boolean> = {
    'scroll:up': () => y < -scrollPress,
    'scroll:down': () => y > scrollPress,
    'scroll:left': () => x < -scrollPress,
    'scroll:right': () => x > scrollPress,
    // Fingers closing scroll down, so the page would zoom out; fingers spreading scroll up.
    'pinch:in': () => pinch > scrollPress,
    'pinch:out': () => pinch < -scrollPress,
  }
  return {
    down: (id: string): boolean => held.has(id) || pending.has(id) || ways[id]?.() === true,
    /** This tick's two-finger scroll as a push, or nothing when there was none. */
    scroll(stickAxis: Action['axis']): Vector | undefined {
      if (stickAxis === 'horizontal') return Math.abs(x) > scrollPress ? [share(x), 0] : undefined
      if (stickAxis === 'vertical') return Math.abs(y) > scrollPress ? [0, share(y)] : undefined
      return x === 0 && y === 0 ? undefined : [share(x), share(y)]
    },
    /** Ends the tick: its clicks and scrolls are counted. */
    next(): void {
      pending.clear()
      x = 0
      y = 0
      pinch = 0
    },
    stop(): void {
      surface?.removeEventListener('pointerdown', onDown)
      env.events.removeEventListener('pointerup', onUp)
      env.events.removeEventListener('blur', onBlur)
      surface?.removeEventListener('wheel', onWheel)
      surface?.removeEventListener('contextmenu', onMenu)
    },
  }
}
