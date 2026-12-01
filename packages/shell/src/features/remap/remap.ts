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
 * one key never does two things.
 */
export function bindKey(all: Bindings[], player: number, action: string, code: string): Bindings[] {
  return all.map((own, index) => {
    if (index !== player) return own
    const keys = Object.fromEntries(
      Object.entries(own.keys).map(([id, codes]) => [id, id === action ? [code] : codes.filter((c) => c !== code)]),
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

/** Every player's bindings with each action that may be tapped set to tap (or to hold). */
export function setTap(all: Bindings[], actions: Action[], on: boolean): Bindings[] {
  const tappable = actions.filter((action) => action.canTap === true).map((action) => action.id)
  return all.map((own) => ({ ...own, tap: on ? tappable : [] }))
}
