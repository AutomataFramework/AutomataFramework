import type { Action, Bindings } from '@automataframework/core'

/** Keys the player may not take for an action: Escape pauses and goes back, Tab moves between buttons. */
const kept = new Set(['Escape', 'Tab'])

/** A key's code as a person reads it on a key cap: `KeyJ` is "J", `Digit1` is "1", `ArrowUp` is "↑". */
export function keyName(code: string): string {
  const arrows: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }
  if (arrows[code]) return arrows[code]
  return code
    .replace(/^(Shift|Alt|Meta)(Left|Right)$/, '$1')
    .replace(/^Control(Left|Right)$/, 'Ctrl')
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace(/^Numpad/, 'Num ')
}

/** A pad input as a person reads it: `button:0` is "Pad 1". A stick's way is in words: see `stickWayWord`. */
export const padName = (id: string): string => (id.startsWith('button:') ? `Pad ${Number(id.slice(7)) + 1}` : id)

/** The most keys one action may have. */
export const mostKeys = 3

/** The message that says a stick's way: `axis:1:-` (the left stick pushed up) is `leftStickUp`. */
export function stickWayWord(id: string): string | undefined {
  const [kind, index, sign] = id.split(':')
  const ways: Record<string, [string, string]> = {
    '0': ['leftStickLeft', 'leftStickRight'],
    '1': ['leftStickUp', 'leftStickDown'],
    '2': ['rightStickLeft', 'rightStickRight'],
    '3': ['rightStickUp', 'rightStickDown'],
  }
  const pair = kind === 'axis' ? ways[index ?? ''] : undefined
  return pair?.[sign === '-' ? 0 : 1]
}

/**
 * What the last change did, for the Controls screen's line: a message name, and the actions (by id) and the input it
 * names, or the layout's name. The screen turns them into words.
 */
export type Report = { player?: number; word: string; action?: string; other?: string; input?: string; layout?: string }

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

type Game = { actions: Action[]; defaults: Bindings[] }

/** Which action other than `action` has `input`, if any. */
const holderOf = (lists: Record<string, string[]>, action: string, input: string): string | undefined =>
  Object.entries(lists).find(([id, inputs]) => id !== action && inputs.includes(input))?.[0]

/**
 * What a bind of `input` to `action` will say, read from the list it goes in (keys, pad or mouse) before the bind: a
 * new input, a swap with the action that had it, or nothing new.
 */
export function bindReport(lists: Record<string, string[]>, action: string, input: string): Report {
  if ((lists[action] ?? []).includes(input) && holderOf(lists, action, input) === undefined)
    return { word: 'leftAsItWas' }
  const other = holderOf(lists, action, input)
  return other === undefined ? { word: 'nowOn', action, input } : { word: 'swapped', action, other }
}

/** A stick's places whose own key no action has any more take it back, one give-back freeing the next. */
function giveBack(keys: Record<string, string[]>, player: number, game: Game): void {
  const sticks = game.actions.filter((one) => one.kind === 'stick').map((one) => one.id)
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
}

/**
 * One player's bindings with the key `code` in `action`'s place `place` (a button's keys are places 0 to 2). Another
 * action that had `code` gets the key that was in that place, in the same place of its own (a swap), so nothing is left
 * without a key. A place past the last key takes `code` with nothing to swap: the other action loses it (a stick's
 * place goes empty), which is why the Controls screen adds a key with `addKey` instead. A stick's place whose own key no action has
 * any more takes it back; `game.defaults` are the layout in use's bindings, so it goes home to that layout's key.
 */
export function bindKey(
  all: Bindings[],
  player: number,
  action: string,
  code: string,
  game: Game,
  place = 0,
): Bindings[] {
  const own = all[player]
  if (!own) return all
  const mine = own.keys[action] ?? []
  // A key the action already has changes nothing, in whichever place it was pressed: no key is lost.
  if (mine.includes(code)) return all
  const at = Math.min(place, mine.length)
  const old = mine[at]
  const sticks = new Set(game.actions.filter((one) => one.kind === 'stick').map((one) => one.id))
  const keys = Object.fromEntries(
    Object.entries(own.keys).map(([id, inputs]) => {
      if (id === action) {
        const placed = at < inputs.length ? inputs.map((one, n) => (n === at ? code : one)) : [...inputs, code]
        return [id, placed.filter((one, n) => n === at || one !== code)]
      }
      const given = old ?? (sticks.has(id) ? '' : undefined)
      return [id, inputs.flatMap((one) => (one !== code ? [one] : given === undefined ? [] : [given]))]
    }),
  )
  giveBack(keys, player, game)
  return all.map((bindings, index) => (index === player ? { ...bindings, keys } : bindings))
}

/**
 * One player's bindings with `code` added to `action`'s keys, with what it did. A key nobody has is taken. A key
 * another button has moves over when that button has another key; when it is that button's only key, or a stick's
 * place (the only key for that way), it is refused and nothing changes. An action with three keys takes no more.
 */
export function addKey(
  all: Bindings[],
  player: number,
  action: string,
  code: string,
  game: Game,
): { bindings: Bindings[]; report: Report } {
  const own = all[player]
  const mine = own?.keys[action] ?? []
  if (!own || mine.includes(code) || mine.length >= mostKeys) return { bindings: all, report: { word: 'leftAsItWas' } }
  const other = holderOf(own.keys, action, code)
  const theirs = other === undefined ? [] : (own.keys[other] ?? [])
  const isStick = game.actions.find((one) => one.id === other)?.kind === 'stick'
  if (other !== undefined && (isStick || theirs.length < 2))
    return { bindings: all, report: { word: 'onlyKey', action, other, input: code } }
  const keys = Object.fromEntries(
    Object.entries(own.keys).map(([id, inputs]) => [
      id,
      id === action ? [...inputs, code] : inputs.filter((one) => one !== code),
    ]),
  )
  return {
    bindings: all.map((bindings, index) => (index === player ? { ...bindings, keys } : bindings)),
    report: { word: 'nowOn', action, input: code },
  }
}

/**
 * One player's bindings with `action`'s keys, pad, mouse and tap back as `defaults` (the layout in use) has them. An
 * action that had one of those takes its own back too, and so on until none moves, so no input is two actions'.
 */
export function resetAction(all: Bindings[], player: number, action: string, defaults: Bindings[]): Bindings[] {
  const own = all[player]
  const base = defaults[player]
  if (!own || !base) return all
  const next = structuredClone(own)
  const lists = ['keys', 'pad', 'mouse'] as const
  const reset = new Set<string>()
  const waiting = [action]
  while (waiting.length > 0) {
    const id = waiting.pop() as string
    if (reset.has(id)) continue
    reset.add(id)
    for (const list of lists) {
      const mine = base[list]?.[id] ?? []
      const target = (next[list] ??= {})
      target[id] = [...mine]
      for (const [other, inputs] of Object.entries(target)) {
        if (other === id || !inputs.some((one) => one !== '' && mine.includes(one))) continue
        target[other] = inputs.filter((one) => !mine.includes(one))
        waiting.push(other)
      }
    }
    next.tap = next.tap.filter((one) => one !== id)
    if (base.tap.includes(id)) next.tap.push(id)
    if (base.early?.[id] !== undefined) next.early = { ...next.early, [id]: base.early[id] }
    else if (next.early) delete next.early[id]
  }
  return all.map((bindings, index) => (index === player ? next : bindings))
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

/**
 * Watches a stick while an action waits (criterion 6): a push to `firm` or more binds that way, but only once every
 * stick has rested under `resting` since the wait began, so drift, or a stick already pushed, never binds.
 */
export function createStickWatch(firm = 0.6, resting = 0.25) {
  let rested = false
  return {
    /** An action begins to wait. */
    begin(): void {
      rested = false
    },
    /** This frame's axes; the way the stick was pushed (`axis:1:-`), or undefined. */
    feed(axes: readonly number[]): string | undefined {
      const sticks = axes.slice(0, 4)
      if (sticks.every((value) => Math.abs(value) < resting)) {
        rested = true
        return undefined
      }
      if (!rested) return undefined
      let strongest = -1
      for (const [index, value] of sticks.entries())
        if (Math.abs(value) >= firm && (strongest < 0 || Math.abs(value) > Math.abs(sticks[strongest] ?? 0)))
          strongest = index
      if (strongest < 0) return undefined
      return `axis:${strongest}:${(sticks[strongest] ?? 0) < 0 ? '-' : '+'}`
    },
  }
}

export function allTap(all: Bindings[], actions: Action[]): boolean {
  const tappable = actions.filter((action) => action.canTap)
  return (
    all.length > 0 && tappable.length > 0 && all.every((own) => tappable.every((action) => own.tap.includes(action.id)))
  )
}

export function setTapFor(all: Bindings[], action: string, on: boolean, player: number): Bindings[] {
  return all.map((own, index) =>
    index !== player ? own : { ...own, tap: [...own.tap.filter((id) => id !== action), ...(on ? [action] : [])] },
  )
}

/** Every player's bindings with each action that may be tapped set to tap (or to hold). */
export function setTap(all: Bindings[], actions: Action[], on: boolean): Bindings[] {
  const tappable = actions.filter((action) => action.canTap === true).map((action) => action.id)
  return all.map((own) => ({ ...own, tap: on ? tappable : [] }))
}
