import type { Action, Bindings } from '@automataframework/core'

/** Keys the player may not take for an action: Escape pauses and goes back, Tab moves between buttons. */
const kept = new Set(['Escape', 'Tab'])

/** A key's code as a person reads it on a key cap: `KeyJ` is "J", `Digit1` is "1", `ArrowUp` is "↑". */
export function keyName(code: string): string {
  const arrows: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }
  if (arrows[code]) return arrows[code]
  return code
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace(/^Numpad/, 'Num ')
}

/** A pad input as a person reads it: `button:0` is "Pad 1". */
export const padName = (id: string): string => (id.startsWith('button:') ? `Pad ${Number(id.slice(7)) + 1}` : id)

/** True when `code` may be given to an action. */
export const canTake = (code: string): boolean => !kept.has(code)

/**
 * One player's bindings with `action` on `code` alone. Another action of the same player that had `code` loses it, so
 * one key never does two things. A stick's four keys are places (left, right, up, down): one it loses goes empty.
 */
export function bindKey(all: Bindings[], player: number, action: string, code: string, actions: Action[] = []) {
  const stick = (id: string): boolean => actions.some((one) => one.id === id && one.kind === 'stick')
  const loseFrom = (id: string, codes: string[]): string[] =>
    codes.flatMap((key) => (key !== code ? [key] : stick(id) ? [''] : []))
  return all.map((own, index): Bindings => {
    if (index !== player) return own
    const keys = Object.fromEntries(
      Object.entries(own.keys).map(([id, codes]) => [id, id === action ? [code] : loseFrom(id, codes)]),
    )
    return { ...own, keys }
  })
}

/** One player's bindings with `action` on the pad input `input` alone, taken from any other action that had it. */
export function bindPad(all: Bindings[], player: number, action: string, input: string): Bindings[] {
  return all.map((own, index) => {
    if (index !== player) return own
    const pad = Object.fromEntries(
      Object.entries(own.pad).map(([id, inputs]) => [id, id === action ? [input] : inputs.filter((i) => i !== input)]),
    )
    return { ...own, pad }
  })
}

/** One player's bindings with `action` on the mouse input `input` alone, taken from any other action that had it. */
export function bindMouse(all: Bindings[], player: number, action: string, input: string): Bindings[] {
  return all.map((own, index) => {
    if (index !== player) return own
    const mouse = Object.fromEntries(
      Object.entries(own.mouse ?? {}).map(([id, inputs]) => [id, inputs.filter((i) => i !== input)]),
    )
    return { ...own, mouse: { ...mouse, [action]: [input] } }
  })
}

/** What a mouse press or a scroll gives, as a mouse input; nothing for a button the game cannot take. */
export function mouseInput(
  event:
    | { type: 'pointerdown'; button: number; ctrlKey: boolean }
    | { type: 'wheel'; deltaX: number; deltaY: number; ctrlKey: boolean },
): string | undefined {
  if (event.type === 'pointerdown') {
    // A Mac's Control and a click is its right click.
    if (event.button === 0) return event.ctrlKey ? 'click:right' : 'click:left'
    return ({ 1: 'click:middle', 2: 'click:right' } as Record<number, string>)[event.button]
  }
  const { deltaX: x, deltaY: y } = event
  if (x === 0 && y === 0) return undefined
  // A pinch on a trackpad comes as a scroll with Control held; fingers spreading scroll up.
  if (event.ctrlKey) return y < 0 ? 'pinch:out' : 'pinch:in'
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'scroll:left' : 'scroll:right'
  return y < 0 ? 'scroll:up' : 'scroll:down'
}

/** The name of the message that says a mouse input in words: `click:right` is `clickRight`. */
export const mouseWord = (id: string): string =>
  id.replace(/:([a-z])/, (_, first: string) => first.toUpperCase()).replace(/^scroll$/, 'scrollTwoFingers')

/** Every player's bindings with each action that may be tapped set to tap (or to hold). */
export function setTap(all: Bindings[], actions: Action[], on: boolean): Bindings[] {
  const tappable = actions.filter((action) => action.canTap === true).map((action) => action.id)
  return all.map((own) => ({ ...own, tap: on ? tappable : [] }))
}
