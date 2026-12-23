import { z } from 'zod'
import { type StickAxis, stickAxes, stickDirections } from './directions.ts'
import { ticksFromSeconds } from '../numbers/timers.ts'

/** What one thing a player can do. A stick's keys follow `stickDirections` in order. */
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
export type TouchLook = { drag: string; doubleTap: string }

/** The `controls` content kind: every action, and each player's own keys where they differ. Formats may change. */
export type Controls = {
  format: 1
  id: string
  actions: Action[]
  players: { keys?: Record<string, string[]> }[]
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
const layout = z.strictObject({
  id,
  label: z.string().min(1).optional(),
  says: z.string().min(1).optional(),
  keys: perAction.optional(),
  pad: perAction.optional(),
  mouse: perAction.optional(),
  tap: z.array(z.string()).optional(),
  early: z
    .record(z.string(), z.number().min(0).max(longestEarly, `an early time is ${longestEarly} s at most`))
    .optional(),
})

export const controlsSchema = z
  .looseObject({
    format: z.literal(1),
    id,
    actions: z
      .array(
        z.object({
          id,
          label: z.string().min(1),
          kind: z.enum(['button', 'stick']),
          axis: z.enum(stickAxes).optional(),
          keys: z.array(z.string().min(1)),
          pad: z.array(z.string().min(1)),
          mouse: z.array(z.enum([...mouseButtons, ...mouseSticks])).optional(),
          canTap: z.boolean().optional(),
          touch: z.boolean().optional(),
        }),
      )
      .min(1),
    players: z.array(z.object({ keys: z.record(z.string(), z.array(z.string())).optional() })),
    layouts: z.array(layout).optional(),
    touchLook: z.strictObject({ drag: id, doubleTap: id }).optional(),
    aimHelp: z.boolean().optional(),
    touchStick: z.enum(['fixed', 'floating']).optional(),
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
          if (!keys?.length || keys.length === directions.length) return
          context.addIssue({
            code: 'custom',
            path,
            message: `needs ${directions.length === 2 ? 'two' : 'four'} keys or none`,
            params: { fix: `List the keys in this order: ${directions.join(', ')}. Use [] for no keys.` },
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
      for (const [field, kind] of [
        ['drag', 'stick'],
        ['doubleTap', 'button'],
      ] as const) {
        const name = controls.touchLook[field]
        if (!controls.actions.some((action) => action.id === name && action.kind === kind))
          context.addIssue({
            code: 'custom',
            path: ['touchLook', field],
            message: `must name a ${kind} action`,
            params: { fix: `Choose a ${kind} from actions.` },
          })
      }
    layoutProblems(controls, (path, message) => context.addIssue({ code: 'custom', path, message }))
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

/** The bindings a game starts with: one per entry of `players` (one when there are none), each with its own keys. */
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
