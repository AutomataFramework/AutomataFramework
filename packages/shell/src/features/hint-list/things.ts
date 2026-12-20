// What the buttons show for the list a game handed over (step 10a): the things in reach, grouped by place, which one
// the lit hint belongs to, and the words read aloud for them. Pure.
import type { Hint } from '@automataframework/core'

/** A thing in reach: its place, its name read aloud, where its hints start in the list, and its hints. */
type Thing = { at: Hint['at']; name: string | undefined; first: number; hints: Hint[] }

/** The things in reach and which hint is lit: its place in the whole list, its thing, and its place in that thing. */
export type Reach = { things: Thing[]; lit: number; litThing: number; litHere: number }

export const placeKey = (at: Hint['at']): string => ('z' in at ? `${at.x},${at.y},${at.z}` : `${at.x},${at.y}`)

/** The things in the list, in the game's order (hints with the same place are one thing), and which is lit. */
export function thingsOf(list: Hint[]): Reach {
  const things: Thing[] = []
  for (const [index, one] of list.entries()) {
    const same = things.find((thing) => placeKey(thing.at) === placeKey(one.at))
    if (same) same.hints.push(one)
    else things.push({ at: one.at, name: one.thing, first: index, hints: [one] })
  }
  const lit = Math.max(
    0,
    list.findIndex((one) => one.lit),
  )
  const litThing = Math.max(
    0,
    things.findIndex((thing) => lit >= thing.first && lit < thing.first + thing.hints.length),
  )
  return { things, lit, litThing, litHere: lit - (things[litThing]?.first ?? 0) }
}

/** Which thing was last named aloud (its place), the lit action then, and whether the light has moved inside it since. */
export type Named = { at: string; first: number; moved: boolean } | undefined

/** What was named after this frame: a new lit thing is named afresh; the light moving inside it is remembered. */
export function named(reach: Reach, before: Named): Named {
  const thing = reach.things[reach.litThing]
  if (!thing) return undefined
  const at = placeKey(thing.at)
  if (at !== before?.at) return { at, first: reach.litHere, moved: false }
  return before.moved || reach.litHere === before.first ? before : { ...before, moved: true }
}

/**
 * What a screen reader says: the lit thing's name and all its actions when it shows or the light moves onto it, then
 * only the lit action as the light moves inside it, so each move reads one word, whatever else is in reach.
 */
export function spoken(
  reach: Reach,
  word: (key: string, values?: Record<string, string>) => string,
  now: Named,
): string {
  const thing = reach.things[reach.litThing]
  if (!thing) return ''
  if (now?.moved) return word(thing.hints[reach.litHere]?.label ?? '')
  const actions = thing.hints.map((one) => word(one.label)).join(', ')
  return word('hintThing', { thing: thing.name ? word(thing.name) : '', actions })
}
