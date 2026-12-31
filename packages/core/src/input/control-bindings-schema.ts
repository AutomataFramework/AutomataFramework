import { z } from 'zod'
import { type StickAxis, stickAxes, stickDirections } from './directions.ts'
import { ticksFromSeconds } from '../numbers/timers.ts'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { changeFields, withIds } from '../fields/steps.ts'
import { kind } from '../kinds/kind.ts'

/** What one thing a player can do. A stick can repeat the full `stickDirections` order for more keys. */
export type Action = {
  id: string
  label: string
  kind: 'button' | 'stick'
  axis?: StickAxis
  keys: string[]
  pad: string[]
  /**
   * Mouse and trackpad inputs on the game's picture. A button: `click:left`, `click:right` (Control and a click on a
   * Mac), `click:middle`, `scroll:up`, `scroll:down`, `scroll:left`, `scroll:right`, `pinch:in` or `pinch:out`. A stick:
   * `scroll`, a two-finger scroll as a push, or `move`, locked mouse travel in hundreds of CSS pixels.
   */
  mouse?: string[]
  canTap?: boolean
  /** `false`: no standing on-screen touch button (`use` and `next`, whose button on touch is the hint bar). */
  touch?: boolean
}

/**
 * A ready-made control layout (Type Object: a row of data, not a class): what it changes from the file's own actions,
 * for player 1. The first one in the list is the file's own and may go without a name; it is "Normal". `label` and
 * `says` are message names; `early` gives an action's early time in seconds (`takePress`), 0.5 at most.
 */
export type Layout = {
  id: string
  label?: string
  says?: string
  keys?: Record<string, string[]>
  pad?: Record<string, string[]>
  mouse?: Record<string, string[]>
  tap?: string[]
  early?: Record<string, number>
}
/** Names drag and double-tap actions for touch input. */
export type TouchLook = { drag: string; doubleTap: string }

/** The `controls` content kind: every action, and each player's own keys where they differ. Formats may change. */
export type Controls = {
  format: 1 | 2
  id: string
  actions: Action[]
  /** Controls written in code may leave a player's `id` out. */
  players: { id?: string; keys?: Record<string, string[]> }[]
  layouts?: Layout[]
  touchLook?: TouchLook
  aimHelp?: boolean
  /** Where the on-screen stick sits: at its home (`fixed`, when the file says nothing) or under the thumb (`floating`). */
  touchStick?: 'fixed' | 'floating'
}
/**
 * One player's bindings (Command: each action is a command, and these say which inputs give it): key codes, pad
 * inputs and mouse inputs for each action, and the actions set to tap on, tap off. Bindings kept from before the mouse
 * have no `mouse`.
 */
export type Bindings = {
  keys: Record<string, string[]>
  pad: Record<string, string[]>
  mouse?: Record<string, string[]>
  tap: string[]
  /** How many ticks early a press of each action may come and still be taken by `takePress`. */
  early?: Record<string, number>
}

/** The longest early time a layout may give, in seconds. */
const longestEarly = 0.5

/** The mouse inputs an action that is a button may take. */
export const mouseButtons = [
  'click:left',
  'click:right',
  'click:middle',
  'scroll:up',
  'scroll:down',
  'scroll:left',
  'scroll:right',
  'pinch:in',
  'pinch:out',
] as const
/** The mouse inputs an action that is a stick may take. */
export const mouseSticks = ['scroll', 'move'] as const

const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
const perAction = z.record(z.string(), z.array(z.string().min(1)))
const word = z.string().min(1).optional()
const earlySeconds = z.number().min(0).max(longestEarly, `an early time is ${longestEarly} s at most`)
const layout = z.strictObject({
  id: field(id, { label: 'Id' }),
  label: field(word, { label: 'Name', control: 'words' }),
  says: field(word, { label: 'Explanation', control: 'words' }),
  keys: field(perAction.optional(), { label: 'Keys' }),
  pad: field(perAction.optional(), { label: 'Controller inputs' }),
  mouse: field(perAction.optional(), { label: 'Mouse inputs' }),
  tap: field(z.array(z.string()).optional(), { label: 'Tap instead of hold' }),
  early: field(z.record(z.string(), earlySeconds).optional(), { label: 'Early press', unit: 'second', step: 0.05 }),
})
const mouse = z.array(z.enum([...mouseButtons, ...mouseSticks]))

// A controls file may leave `kind` out of its own schema: the reader checks that line.
const { kind: _kind, ...lines } = envelope('controls', 2, id)
/** Validates game actions and their control layouts. */
export const controlsSchema = z
  .looseObject({
    ...lines,
    actions: z
      .array(
        z.object({
          id: field(id, { label: 'Id' }),
          label: field(z.string().min(1), { label: 'Name', control: 'words' }),
          kind: field(z.enum(['button', 'stick']), { label: 'Kind' }),
          axis: field(z.enum(stickAxes).optional(), { label: 'Directions' }),
          keys: field(z.array(z.string().min(1)), { label: 'Keys' }),
          pad: field(z.array(z.string().min(1)), { label: 'Controller inputs' }),
          mouse: field(mouse.optional(), { label: 'Mouse inputs' }),
          canTap: field(z.boolean().optional(), { label: 'Can tap instead of hold' }),
          touch: field(z.boolean().optional(), { label: 'Has a touch button' }),
        }),
      )
      .min(1),
    players: z
      .array(
        z.object({
          id: recordId,
          keys: field(z.record(z.string(), z.array(z.string())).optional(), { label: 'Own keys' }),
        }),
      )
      .superRefine(uniqueIds),
    layouts: z.array(layout).optional(),
    touchLook: z
      .strictObject({
        drag: field(id, { label: 'Stick that a drag moves' }),
        doubleTap: field(id, { label: 'Button of a double tap' }),
      })
      .optional(),
    aimHelp: field(z.boolean().optional(), { label: 'Help with aiming' }),
    touchStick: field(z.enum(['fixed', 'floating']).optional(), { label: 'Touch stick' }),
  })
  .superRefine((controls, context) => {
    const seen = new Set<string>()
    for (const [index, action] of controls.actions.entries()) {
      if (seen.has(action.id))
        context.addIssue({ code: 'custom', path: ['actions', index, 'id'], message: 'is used twice' })
      seen.add(action.id)
      if (action.kind === 'button' && action.axis !== undefined)
        context.addIssue({
          code: 'custom',
          path: ['actions', index, 'axis'],
          message: 'only applies to a stick',
          params: { fix: 'Remove "axis" from this button.' },
        })
      if (action.kind === 'stick') {
        const directions = stickDirections(action)
        const checkKeys = (keys: string[] | undefined, path: (string | number)[]) => {
          if (!keys?.length || keys.length % directions.length === 0) return
          context.addIssue({
            code: 'custom',
            path,
            message: `needs groups of ${directions.length === 2 ? 'two' : 'four'} keys or none`,
            params: { fix: `Repeat this order for each group: ${directions.join(', ')}. Use [] for no keys.` },
          })
        }
        checkKeys(action.keys, ['actions', index, 'keys'])
        for (const [player, own] of controls.players.entries())
          checkKeys(own.keys?.[action.id], ['players', player, 'keys', action.id])
        for (const [place, preset] of (controls.layouts ?? []).entries())
          checkKeys(preset.keys?.[action.id], ['layouts', place, 'keys', action.id])
      }
      const fits: readonly string[] = action.kind === 'stick' ? mouseSticks : mouseButtons
      for (const [at, input] of (action.mouse ?? []).entries())
        if (!fits.includes(input))
          context.addIssue({
            code: 'custom',
            path: ['actions', index, 'mouse', at],
            message:
              action.kind === 'stick'
                ? 'a stick takes "scroll" or "move"'
                : `a button takes one of: ${mouseButtons.join(', ')}`,
          })
    }
    if (controls.touchLook)
      for (const [key, wanted] of [
        ['drag', 'stick'],
        ['doubleTap', 'button'],
      ] as const) {
        const name = controls.touchLook[key]
        if (!controls.actions.some((action) => action.id === name && action.kind === wanted))
          context.addIssue({
            code: 'custom',
            path: ['touchLook', key],
            message: `must name a ${wanted} action`,
            params: { fix: `Choose a ${wanted} from actions.` },
          })
      }
    layoutProblems(controls, (path, message) => context.addIssue({ code: 'custom', path, message }))
  })

export const controlsKind = kind({
  name: 'controls',
  format: 2,
  path: 'config/{id}.json',
  schema: controlsSchema,
  upgrades: { 1: changeFields({ players: withIds('player') }) },
})

/** What is wrong with a file's layouts: an action it does not have, a tap no action can take, a name missing or twice. */
function layoutProblems(
  controls: {
    actions: { id: string; kind: Action['kind']; canTap?: boolean | undefined }[]
    layouts?: z.infer<typeof layout>[] | undefined
  },
  problem: (path: (string | number)[], message: string) => void,
): void {
  const actions = new Map(controls.actions.map((action) => [action.id, action]))
  const seen = new Set<string>()
  for (const [index, one] of (controls.layouts ?? []).entries()) {
    const at = (...path: (string | number)[]): (string | number)[] => ['layouts', index, ...path]
    if (seen.has(one.id)) problem(at('id'), 'is used twice')
    seen.add(one.id)
    if (index > 0 && one.label === undefined)
      problem(at('label'), 'give every layout after the first a name (a message name)')
    for (const part of ['keys', 'pad', 'mouse', 'early'] as const)
      for (const name of Object.keys(one[part] ?? {}))
        if (!actions.has(name)) problem(at(part, name), `there is no action "${name}" in this file`)
    for (const [place, name] of (one.tap ?? []).entries()) {
      const action = actions.get(name)
      if (!action) problem(at('tap', place), `there is no action "${name}" in this file`)
      else if (action.kind === 'stick') problem(at('tap', place), `"${name}" is a stick: only a button can tap`)
      else if (action.canTap !== true) problem(at('tap', place), `"${name}" cannot tap: give it "canTap": true`)
    }
  }
}

/**
 * The bindings a game starts with: one per entry of `players` (one when there are none), each with its own keys.
 * @param controls - Configured actions and layouts.
 */
export function defaultBindings(controls: Controls): Bindings[] {
  return Array.from({ length: Math.max(1, controls.players.length) }, (_, player) => {
    const own = controls.players[player]?.keys ?? {}
    return {
      keys: Object.fromEntries(controls.actions.map((action) => [action.id, own[action.id] ?? action.keys])),
      pad: Object.fromEntries(controls.actions.map((action) => [action.id, action.pad])),
      mouse: Object.fromEntries(controls.actions.map((action) => [action.id, action.mouse ?? []])),
      tap: [],
    }
  })
}

/** Each action's own inputs, with a layout's in place of them where it gives some. */
const over = (own: Record<string, string[]>, given: Record<string, string[]> | undefined) =>
  Object.fromEntries(Object.entries(own).map(([action, inputs]) => [action, given?.[action] ?? inputs]))

/**
 * The bindings of the layout `layoutId` (Command: a layout changes which inputs give each action, never the game). It
 * is player 1's: the other players keep the file's own. An unknown layout, or a file with none, gives the file's own.
 * @param controls - Configured actions and layouts.
 * @param layoutId - Layout to activate.
 */
export function layoutBindings(controls: Controls, layoutId: string): Bindings[] {
  const all = defaultBindings(controls)
  const chosen = controls.layouts?.find((one) => one.id === layoutId)
  const first = all[0]
  if (!chosen || !first) return all
  const early = Object.entries(chosen.early ?? {}).map(([action, seconds]) => [action, ticksFromSeconds(seconds)])
  all[0] = {
    keys: over(first.keys, chosen.keys),
    pad: over(first.pad, chosen.pad),
    mouse: over(first.mouse ?? {}, chosen.mouse),
    tap: [...(chosen.tap ?? [])],
    ...(early.length > 0 ? { early: Object.fromEntries(early) } : {}),
  }
  return all
}
