// What the buttons show for the list a game handed over (step 10a): the things in reach, grouped by place, which one
// the lit hint belongs to, and the words read aloud for them. Pure.
import type { Hint } from '@automataframework/core'

/** A thing in reach: its place, its name read aloud, where its hints start in the list, and its hints. */
export type Thing = { at: Hint['at']; name: string | undefined; first: number; hints: Hint[] }

/** The things in reach and which hint is lit: its place in the whole list, its thing, and its place in that thing. */
export type Reach = { things: Thing[]; lit: number; litThing: number; litHere: number }

/** The things in the list, in the game's order (hints with the same place are one thing), and which is lit. */
export function thingsOf(list: Hint[]): Reach {
  const things: Thing[] = []
  for (const [index, one] of list.entries()) {
    const same = things.find((thing) => thing.at.x === one.at.x && thing.at.y === one.at.y)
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

/**
 * What a screen reader says: the lit thing's name and all its actions when there are several things or the first is
 * lit, else only the lit action, so moving along one thing's actions reads one word each time.
 */
export function spoken(reach: Reach, word: (key: string, values?: Record<string, string>) => string): string {
  const thing = reach.things[reach.litThing]
  if (!thing) return ''
  if (reach.things.length === 1 && reach.litHere > 0) return word(thing.hints[reach.litHere]?.label ?? '')
  const actions = thing.hints.map((one) => word(one.label)).join(', ')
  return word('hintThing', { thing: thing.name ? word(thing.name) : '', actions })
}
