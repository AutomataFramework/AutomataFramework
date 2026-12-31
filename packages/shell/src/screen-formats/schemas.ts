import { settingNames } from './names.ts'
export { settingNames } from './names.ts'
import { type ZodType, z } from 'zod'
import {
  type ContentKind,
  byType,
  changeFields,
  envelope,
  field,
  kind,
  recordId,
  slugId as id,
  uniqueIds,
  withIds,
} from '@automataframework/core'

/** The name of a message. A word is never written out in a screen file; the words live in `messages/`. */
export const word = z.string().min(1)
/** The word a player reads on an entry. */
const label = field(word, { label: 'Name', control: 'words' })
export const optionalLabel = field(word.optional(), { label: 'Name', control: 'words' })
const padLabel = field(word.optional(), { label: 'Name with a gamepad', control: 'words' })
export const ownId = field(id, { label: 'Id' })
export const typed = <Type extends string>(type: Type) => field(z.literal(type), { label: 'Type' })

const setting = field(z.enum(settingNames), { label: 'Setting' })
/** Each slider's lowest value, its step, and whether it reads as "70%". A setting not here runs 0 to 100 in fives. */
export const sliderRanges: Partial<
  Record<(typeof settingNames)[number], { lowest: number; highest?: number; step: number; percent?: true }>
> = {
  // The buttons never fade out of sight: how much they show goes down to 30.
  touchOpacity: { lowest: 30, step: 5 },
  shakeStrength: { lowest: 0, highest: 200, step: 10, percent: true },
  rumbleStrength: { lowest: 0, highest: 100, step: 10, percent: true },
  gameSpeed: { lowest: 50, step: 10, percent: true },
}

/** A part that follows a device: only while the page has a pad in use, a touch screen, or keys. */
export const deviceWhens = ['has-pad', 'has-touch', 'has-keys'] as const
const device = deviceWhens
/** Which entries are there now: `when` names one of these. */
const when = <const Names extends readonly string[]>(names: Names) =>
  field(z.enum(names).optional(), { label: 'Shown when' })
const onlyWith = when(device)

const saveWhens = ['has-save', 'no-save', 'can-plus'] as const
const skin = field(id.optional(), { label: 'Skin' })
const button = z.object({
  skin,
  type: typed('button'),
  id: ownId,
  label,
  does: field(id, { label: 'Event' }),
  /** The screen's main button is the first one that shows and says `main`. */
  main: field(z.boolean().optional(), { label: 'Main button' }),
  /** Stays in sight under the screen's words, which scroll above it, when the box is too short for them all. */
  pinned: field(z.boolean().optional(), { label: 'Stays in sight' }),
  /** Marks a row that opens another screen: it is shown with a ">" on the right. */
  opens: field(z.boolean().optional(), { label: 'Opens a screen' }),
  /** Shown on the right of the row: the language now, or On or Off for full screen. */
  shows: field(z.enum(['language', 'fullscreen']).optional(), { label: 'Shows' }),
  when: when([...saveWhens, 'has-replay', 'can-fullscreen', 'can-multiplayer', 'has-online', ...device]),
})
const text = z.object({
  type: typed('text'),
  id: recordId,
  words: field(word, { label: 'Words', control: 'words' }),
  /** Words put into the gaps of `words`, by gap: `{ "name": "episodeTwo" }` fills `{name}`. Each is a message too. */
  fills: field(z.record(z.string(), word).optional(), { label: 'Words for the gaps', control: 'words' }),
  shows: field(z.record(z.string(), z.string().min(1)).optional(), { label: 'Values for the gaps' }),
  when: onlyWith,
})
const image = z.object({
  type: typed('image'),
  id: recordId,
  asset: field(id, { label: 'Picture', reference: 'image' }),
  when: onlyWith,
})
const slider = z.object({ type: typed('slider'), id: ownId, label, setting, when: onlyWith })
/** How many levels each stepped setting has, from 0. A steps row names one word for each. */
const stepCounts: Partial<Record<(typeof settingNames)[number], number>> = {
  subtitleSize: 3,
  subtitleBackground: 3,
  textSize: 3,
  contrast: 3,
  hudMode: 2,
  motion: 3,
}
const steps = z
  .object({
    type: typed('steps'),
    id: ownId,
    label,
    setting,
    /** The name of each level, from the lowest. */
    levels: field(z.array(word).min(2), { label: 'Name of each level', control: 'words' }),
    /** Only on a screen sharper than one pixel per point, where the Graphics levels draw differently; or a device. */
    when: when(['sharp-screen', ...device]),
  })
  .superRefine((row, ctx) => {
    const count = stepCounts[row.setting]
    if (count !== undefined && row.levels.length !== count)
      ctx.addIssue({
        code: 'custom',
        path: ['levels'],
        message: `${row.setting} has ${count} steps: list ${count} words, one for each`,
      })
  })
const switchItem = z.object({
  type: typed('switch'),
  padLabel,
  id: ownId,
  label,
  setting,
  /** Only with vibration available on the phone or the active pad, or on a named device. */
  when: when(['can-buzz', ...device]),
})
/** One part of a save's small line: a word, then what the saved game holds at a path into its state. */
const detail = z.object({ id: recordId, label, shows: field(z.string().min(1), { label: 'Shows' }) })
const list = z
  .object({
    type: typed('list'),
    id: recordId,
    scrolls: field(z.literal(true).optional(), { label: 'Scrolls by itself' }),
    /**
     * `touch` is the panel that moves and resizes the on-screen controls; `presets` the Accessibility presets;
     * `palettes` the colour-blind palettes; `layouts` the layout picker; `tap` the "Tap instead of hold" switch.
     */
    from: field(
      z.enum([
        'saves',
        'languages',
        'controls',
        'credits',
        'touch',
        'presets',
        'palettes',
        'layouts',
        'tap',
        'difficulty',
        'subtitles',
      ]),
      { label: 'Lists' },
    ),
    /** For `saves`: what each save's small line says before its time, such as the room and the stars. */
    details: z.array(detail).superRefine(uniqueIds).optional(),
    /** For `saves`: `save` makes it "Save your game", Save 1 to 3 to save into; without it a save is picked to play. */
    does: field(z.literal('save').optional(), { label: 'What a press does' }),
    when: onlyWith,
  })
  .refine((row) => !row.scrolls || row.from === 'credits', {
    path: ['scrolls'],
    message: '"scrolls" is only for a list "from": "credits"',
  })
  .refine((row) => row.does === undefined || row.from === 'saves', {
    path: ['does'],
    message: '"does": "save" is only for a list "from": "saves"',
  })
const row = z.discriminatedUnion('type', [button, text, image, slider, steps, switchItem, list])
/**
 * A drop-down: a heading that opens and closes its rows, which are any rows but another drop-down. `padLabel` is the
 * heading's word once a pad is in use; `has-buttons` shows it only with keys or a pad.
 */
const section = z.object({
  type: typed('section'),
  id: ownId,
  label,
  padLabel,
  items: z.array(row).min(1, 'a drop-down needs at least one row').superRefine(uniqueIds),
  when: when(['has-buttons', ...device]),
})
const panel = z.object({
  type: typed('panel'),
  id: recordId,
  skin,
  items: z.array(row).min(1).superRefine(uniqueIds),
  when: onlyWith,
})
const item = z.union([row, section, panel])

/** The `screen` content kind. Formats may change. */
export const screenSchema = z.looseObject({
  ...envelope('screen', 2, id),
  skin,
  title: field(word.optional(), { label: 'Title', control: 'words' }),
  /** A small line over the title, such as the game's name. */
  above: field(word.optional(), { label: 'Line over the title', control: 'words' }),
  /**
   * `card` slides up as a sheet or sits in the middle; `splash` fills the screen and skips on any key or tap; `panel` is
   * a small card at the top with no dimming, so the game and its on-screen controls stay in view below it.
   */
  layout: field(z.enum(['card', 'splash', 'panel']).optional(), { label: 'Layout' }),
  /** Shows a "Back" button under the items. */
  back: field(z.boolean().optional(), { label: 'Back button' }),
  items: z.array(item).superRefine(uniqueIds),
})
const nameDetails = changeFields({ details: withIds('detail') })
const nameRows = withIds(byType, (one) => changeFields({ items: withIds(byType, nameDetails) })(nameDetails(one)))
export const screenKind = kind({
  name: 'screen',
  format: 2,
  path: 'content/{id}.json',
  schema: screenSchema,
  upgrades: { 1: changeFields({ items: nameRows }) },
})

const where = z.enum(['top-left', 'top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'])
const total = field(z.union([z.number().int().min(1), z.string().min(1)]).optional(), {
  label: 'Out of',
  unit: 'count',
})
export const showName = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/)
/** Validates visibility conditions and triggering events. */
export const showSchema = z
  .strictObject({
    when: field(z.array(showName).min(1).optional(), { label: 'While' }),
    on: field(z.array(showName).min(1).optional(), { label: 'After' }),
    for: field(z.number().min(0.5).max(30).optional(), { label: 'For', unit: 'second' }),
  })
  .superRefine((show, context) => {
    const issue = (message: string) =>
      context.addIssue({ code: 'custom', message, params: { sentence: true, fix: '' } })
    if (!show.when && !show.on) issue('Give "show" a "when" or an "on", or take it out.')
    if (show.on?.includes('always') || (show.when?.includes('always') && (show.when.length > 1 || show.on || show.for)))
      issue('Use "always" alone in "when" without "on" or "for".')
    if (show.for && !show.on && !show.when?.some((name) => name !== 'always'))
      issue('Give "for" an event or a condition other than "always".')
  })
/** Specifies when a shell element appears. */
export type Show = z.infer<typeof showSchema>

const hudIcon = z.enum(['heart', 'star', 'circle', 'flag'])
const itemIcon = { label: 'Picture' }
const hudItem = z.object({
  id: recordId,
  show: showSchema.optional(),
  gaps: field(z.record(z.string(), z.string().min(1)).optional(), { label: 'Values for the gaps' }),
  choices: field(z.array(word).optional(), { label: 'Words to choose from', control: 'words' }),
  icon: field(hudIcon.optional(), itemIcon),
  /** A path into the game's state, such as `game.score`. A bar reads a number from 0 to 1. */
  shows: field(z.string().min(1), { label: 'Shows' }),
  label,
  where: field(where, { label: 'Place' }),
  player: field(z.number().int().min(0).optional(), { label: 'Player', unitless: 'A player number, from 0' }),
})
const chipSchema = z.discriminatedUnion('type', [
  hudItem.extend({ type: typed('icon') }),
  hudItem.extend({
    type: typed('bar'),
    of: total,
    temporary: field(z.literal(true).optional(), { label: 'Only after a change' }),
  }),
  /** A time in ticks, a localized number or a message name. */
  hudItem.extend({
    type: typed('text'),
    as: field(z.enum(['time', 'number', 'words']).optional(), { label: 'Reads as' }),
  }),
  /** That many pictures filled and, with `of` (a number, or a path into the state), the rest as outlines. */
  hudItem.extend({ type: typed('count'), icon: field(hudIcon, itemIcon), of: total }),
])
function checkChip(chip: Chip, context: z.RefinementCtx) {
  if (chip.type === 'bar' && chip.temporary && chip.show)
    context.addIssue({
      code: 'custom',
      path: ['show'],
      message: 'Use "temporary" or "show", not both.',
      params: { sentence: true, fix: '' },
    })
  if (chip.icon !== undefined && chip.type !== 'text' && chip.type !== 'count')
    context.addIssue({
      code: 'custom',
      path: ['icon'],
      message: 'needs a text or count item',
      params: { fix: 'Move "icon" to a text or count item or remove it.' },
    })
  if (chip.type === 'text' && chip.as === 'words') return
  for (const key of ['gaps', 'choices'] as const)
    if (chip[key] !== undefined)
      context.addIssue({
        code: 'custom',
        path: [key],
        message: 'needs a text item with "as": "words"',
        params: { fix: 'Use "as": "words" on a text item or remove "' + key + '".' },
      })
}
type Variant = z.ZodObject<{ type: z.ZodLiteral<string> }>
type Added = Readonly<Record<string, ZodType>>
/** A list's own forms and those that extensions add, told apart by `type`. An added form replaces one of its name. */
export function withTypes<Own extends Variant, Extra extends Added>(own: readonly Own[], added: Extra) {
  const kept = own.filter(({ shape }) => !Object.hasOwn(added, shape.type.value))
  const forms = [...kept, ...Object.values(added)] as unknown as [Own]
  return z.discriminatedUnion('type', forms) as unknown as ZodType<z.output<Own | Extra[keyof Extra]>>
}
/**
 * Builds a HUD schema with additional item types.
 * @param items - Extra HUD item definitions.
 */
export function hudSchemaWith<Items extends Added>(items: Items) {
  const shown = Object.entries(items).map(([type, piece]) => [
    type,
    piece instanceof z.ZodObject ? piece.safeExtend({ id: recordId, show: showSchema.optional() }) : piece,
  ])
  const pieces = withTypes(chipSchema.options, Object.fromEntries(shown) as Items)
  return z.looseObject({
    ...envelope('hud', 2, id),
    items: z
      .array(
        pieces.superRefine((piece, context) => {
          const chip = piece as Chip
          if (!Object.hasOwn(items, chip.type)) checkChip(chip, context)
        }),
      )
      .superRefine((rows, check) => uniqueIds(rows as { id: string }[], check)),
  })
}
/** Validates the standard HUD configuration. */
export const hudSchema = hudSchemaWith({})
export const hudKind = (schema: ZodType): ContentKind =>
  kind({
    name: 'hud',
    format: 2,
    path: 'content/{id}.json',
    schema,
    upgrades: { 1: changeFields({ items: withIds(byType) }) },
  })
const server = z.string().refine((address) => {
  const url = URL.parse(address)
  if (!url || !/^(ws|http)s?:\/\//.test(address) || url.username || url.password) return false
  return url.protocol === 'wss:' || url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname)
}, 'Use wss:// or https:// except on localhost or 127.0.0.1.')

export const onlineSchema = z.strictObject({
  ...envelope('online', 1, id),
  server: field(server.optional(), { label: 'Server address' }),
  sameBrowser: field(z.boolean().optional(), { label: 'Two tabs of one browser' }),
  channel: field(z.string().min(1).optional(), { label: 'Channel' }),
})

/** Describes a shell screen. */
export type Screen = z.input<typeof screenSchema>
export type Item = Screen['items'][number]
export type Chip = z.input<typeof chipSchema>
type Wayfinding = Pick<Chip, 'id' | 'where' | 'player' | 'show'> &
  (
    | { type: 'goal'; goals: string }
    | { type: 'minimap'; map?: string; level?: string; heading?: 'north' | 'player'; range?: number }
  )
/** Configures the heads-up display. */
export type Hud = Pick<z.input<typeof hudSchema>, 'format' | 'id' | 'kind'> &
  Record<string, unknown> & { items: (Chip | Wayfinding)[] }
