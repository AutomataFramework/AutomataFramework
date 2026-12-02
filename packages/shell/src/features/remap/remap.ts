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
 * `action` on `input` alone. Another action that had `input` gets `action`'s old one in the same place instead (a
 * swap), so nothing is left without a way to do it. With no old one, a stick's place goes empty and a button loses it.
 */
function swap(lists: Record<string, string[]>, action: string, input: string, isStick: (id: string) => boolean) {
  const old = lists[action]?.find((one) => one !== '' && one !== input)
  const swapped = (id: string, one: string): string[] => (one !== input ? [one] : old ? [old] : isStick(id) ? [''] : [])
  return Object.fromEntries(
    Object.entries(lists).map(([id, inputs]) => [
      id,
      id === action ? [input] : inputs.flatMap((one) => swapped(id, one)),
    ]),
  )
}

/**
 * One player's bindings with `action` on the key `code`, swapped with any action that had it. A stick's four keys are
 * places (left, right, up, down): a place whose own key no action has any more takes it back.
 */
export function bindKey(
  all: Bindings[],
  player: number,
  action: string,
  code: string,
  game: { actions: Action[]; defaults: Bindings[] },
): Bindings[] {
  const sticks = game.actions.filter((one) => one.kind === 'stick').map((one) => one.id)
  return all.map((own, index) => {
    if (index !== player) return own
    const keys = swap(own.keys, action, code, (id) => sticks.includes(id))
    // Each give-back frees the key that held the place, which may be another place's own key: go until none moves.
    for (let moved = true; moved;) {
      moved = false
      const used = new Set(Object.values(keys).flat())
      for (const id of sticks) {
        const base = game.defaults[player]?.keys[id] ?? []
        keys[id] = (keys[id] ?? []).map((key, place) => {
          const home = base[place]
          if (!home || home === key || used.has(home)) return key
          moved = true
          used.add(home)
          return home
        })
      }
    }
    return { ...own, keys }
  })
}

/** One player's bindings with `action` on the pad input `input`, swapped with any other action that had it. */
export function bindPad(all: Bindings[], player: number, action: string, input: string): Bindings[] {
  return all.map((own, index) => (index === player ? { ...own, pad: swap(own.pad, action, input, () => false) } : own))
}

/** One player's bindings with `action` on the mouse input `input`, swapped with any other action that had it. */
export function bindMouse(all: Bindings[], player: number, action: string, input: string): Bindings[] {
  return all.map((own, index) =>
    index === player ? { ...own, mouse: swap({ [action]: [], ...own.mouse }, action, input, () => false) } : own,
  )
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
