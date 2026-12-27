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
  uniqueIds,
  withIds,
} from '@automataframework/core'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
/** The name of a message. A word is never written out in a screen file; the words live in `messages/`. */
const word = z.string().min(1)
/** The word a player reads on an entry. */
const label = field(word, { label: 'Name', control: 'words' })
export const optionalLabel = field(word.optional(), { label: 'Name', control: 'words' })
const padLabel = field(word.optional(), { label: 'Name with a gamepad', control: 'words' })
export const ownId = field(id, { label: 'Id' })
export const typed = <Type extends string>(type: Type) => field(z.literal(type), { label: 'Type' })
const event = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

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
  does: field(event, { label: 'Event' }),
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
const screenKind = kind({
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
const showName = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/)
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

const goTo = z.union([
  field(id, { label: 'Go to' }),
  z.object({
    ask: field(word, { label: 'Question', control: 'words' }),
    yes: field(id, { label: 'Go to after yes' }),
  }),
])
const playerCount = z.number().int().min(1).max(4)
const wait = z.number().int().positive().optional()
/**
 * The `flow` content kind. A state shows a screen, or plays the game (`"play": true`), with a HUD over it when it names
 * one; a state that names a HUD plays too, as before. Formats may change.
 */
export const flowSchema = z.looseObject({
  ...envelope('flow', 1, id),
  players: z
    .object({
      least: field(playerCount, { label: 'Fewest players', unit: 'count' }),
      most: field(playerCount, { label: 'Most players', unit: 'count' }),
    })
    .refine(({ least, most }) => least <= most, 'Set least no higher than most.')
    .optional(),
  start: field(id, { label: 'First state' }),
  screens: z.record(
    id,
    z
      .object({
        screen: field(
          z
            .union([
              z.enum(['next-episode', 'join', 'new-game-plus']),
              field(id, { label: 'Screen', reference: 'screen' }),
            ])
            .optional(),
          { label: 'Screen' },
        ),
        play: field(z.boolean().optional(), { label: 'Plays the game' }),
        resumeCount: field(z.literal(true).optional(), { label: 'Counts down before play goes on' }),
        hud: field(id.optional(), { label: 'HUD', reference: 'hud' }),
        select: field(id.optional(), { label: 'Select menu', reference: 'select' }),
        /** Milliseconds until `timeout` happens by itself. */
        after: field(wait, { label: 'Time out after', unit: 'millisecond' }),
        /** Milliseconds before a key, tap, click or pad button may `skip`; needs an `after` later than it. */
        skipAfter: field(wait, { label: 'Can be skipped after', unit: 'millisecond' }),
        on: z.record(event, goTo),
      })
      .refine((state) => !state.select || state.play || state.hud !== undefined, {
        path: ['select'],
        message: 'Use "select" only on a state that plays.',
      })
      .refine((state) => !state.resumeCount || state.play || state.hud !== undefined, {
        path: ['resumeCount'],
        message: 'Use "resumeCount" only on a state that plays.',
      }),
  ),
})

const corner = z.object({
  size: field(z.number().min(0), { label: 'Size', unit: 'pixel' }),
  steep: field(z.number().min(1), { label: 'Steepness', unitless: 'The power of the curve' }),
})
const colour = z.string().min(1)
const tint = (part: string) => field(colour.optional(), { label: part, control: 'colour' })
const colours = z.object({
  good: tint('Good'),
  warn: tint('Warning'),
  bad: tint('Bad'),
  page: tint('Page'),
  words: tint('Words'),
  muted: tint('Quiet words'),
  button: tint('Button'),
  buttonWords: tint('Words on a button'),
  primary: tint('Main button'),
  primaryWords: tint('Words on the main button'),
  line: tint('Lines'),
  focus: tint('Focus ring'),
  player: field(z.array(colour).optional(), { label: 'Each player', control: 'colour' }),
})
const genericFont = z.enum([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'math',
  'emoji',
  'fangsong',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
])
const font = (use: string) =>
  field(z.union([genericFont, field(z.string(), { label: use, reference: 'font' })]).optional(), { label: use })
const edge = (part: string) => field(z.int().nonnegative(), { label: part, unit: 'pixel' })
const statePicture = (part: string) => field(id.optional(), { label: part, reference: 'image' })
const nineSlice = z.object({
  picture: field(id, { label: 'Picture', reference: 'image' }),
  edges: z.object({ top: edge('Top'), right: edge('Right'), bottom: edge('Bottom'), left: edge('Left') }),
  fill: field(z.enum(['stretch', 'repeat', 'round']).optional(), { label: 'Fill' }),
  scale: field(z.int().positive().optional(), { label: 'Scale', unitless: 'Screen pixels per picture pixel' }),
  states: z
    .object({
      hover: statePicture('Hover'),
      pressed: statePicture('Pressed'),
      disabled: statePicture('Disabled'),
      focus: statePicture('Focus'),
    })
    .optional(),
})
/** Defines the stretchable centre and borders of an image. */
export type NineSlice = z.infer<typeof nineSlice>

/** The `theme` content kind. Every key is optional: a missing one takes the shell's own look. Formats may change. */
export const themeSchema = z.looseObject({
  ...envelope('theme', 1, id),
  skins: z.record(id, nineSlice).optional(),
  colours: colours.optional(),
  /** The theme's own colours for each colour-blind palette, laid over the shell's: red, green or blue is hard to see. */
  palettes: z.object({ red: colours.optional(), green: colours.optional(), blue: colours.optional() }).optional(),
  /** `readable`: the letters made for dyslexia, when that switch is on; OpenDyslexic unless the theme names another. */
  fonts: z
    .object({
      title: font('Titles'),
      main: font('Words'),
      plain: font('Plain words'),
      readable: font('Easy to read'),
    })
    .optional(),
  corners: z.object({ card: corner.optional(), button: corner.optional(), small: corner.optional() }).optional(),
  outline: field(z.number().min(0).optional(), { label: 'Outline', unit: 'pixel' }),
  pixelArt: field(z.boolean().optional(), { label: 'Pixel art' }),
  playerMarks: field(z.array(z.string()).optional(), { label: 'Mark of each player' }),
})

const on = (part: string) => field(z.boolean().optional(), { label: part })
const statePath = z.string().min(1).optional()
/**
 * The `page` content kind: the page parts that are on unless the game turns them off. Every key is optional and on by
 * default. Formats may change.
 */
const pageSchema = z.strictObject({
  ...envelope('page', 1, id),
  hudNames: field(z.array(showName).optional(), { label: 'Names for the HUD' }),
  loadingArt: z
    .strictObject({
      picture: field(id.optional(), { label: 'Picture', reference: 'image' }),
      levels: field(z.record(id, id).optional(), { label: 'Picture of each level', reference: 'image' }),
      level: field(z.string().min(1).optional(), { label: 'Where the level is in the save' }),
    })
    .optional(),
  /** Allow phone buzz and controller rumble. */
  buzz: on('Vibration'),
  /** A note when the device draws without a graphics card. */
  gpuWarning: on('Warns of a missing graphics card'),
  /** "Turn your phone sideways" for a wide game on a phone held upright. */
  turnSideways: on('Asks to turn the phone'),
  /** The flashing-lights warning before the first screen, once per device. */
  flashingWarning: on('Warns of flashing lights'),
  /**
   * Off unless given. A bar above the game with its name, Full screen and Mute, for a game shown on a web page such as
   * an example; `source` adds a "See the code" link to where its files are read.
   */
  topBar: z
    .strictObject({ source: field(z.url({ protocol: /^https$/ }).optional(), { label: 'Link to the code' }) })
    .optional(),
  /** On unless false. After the first press the browser's Back goes back one step, as Escape does (never in a frame). */
  backGesture: on('Back goes one step back'),
  /** Off unless true. The game's first frame waits, dimmed, under one big "Click to try" until a press. */
  pressToStart: on('Waits for a press'),
  /**
   * Show controls for the current device under the game. "paged" groups keyboard and gamepad hints
   * into pages at whole hint boundaries. Off by default.
   */
  controlsBanner: field(z.union([z.boolean(), z.literal('paged')]).optional(), { label: 'Controls under the game' }),
  /** On unless false. On a device with a mouse, play pauses when the game's window is left (its `blur`). */
  pauseWhenAway: on('Pauses when the window is left'),
  /** Off unless given. The names of the game's own words; the loading screen shows one of them, picked at random. */
  difficulty: field(statePath, { label: 'Where the difficulty is in the save' }),
  talks: field(statePath, { label: 'Where the talks are in the save' }),
  ruleMemory: field(statePath, { label: 'Where the rules’ memory is in the save' }),
  loadingTips: field(z.array(z.string()).optional(), { label: 'Loading tips', control: 'words' }),
})

/** The `credits` content kind. Formats may change. */
export const creditsSchema = z.looseObject({
  ...envelope('credits', 2, id),
  lines: z
    .array(
      z.object({
        id: recordId,
        role: field(word, { label: 'Role', control: 'words' }),
        names: field(z.array(z.string()), { label: 'Names' }),
      }),
    )
    .superRefine(uniqueIds),
})
const creditsKind = kind({
  name: 'credits',
  format: 2,
  path: 'content/{id}.json',
  schema: creditsSchema,
  upgrades: { 1: changeFields({ lines: withIds('line') }) },
})

// A screen, a HUD and credits as code may write them, with or without the ids of their entries.
/** Describes a shell screen. */
export type Screen = z.input<typeof screenSchema>
export type Item = Screen['items'][number]
export type Chip = z.input<typeof chipSchema>
type Wayfinding = Pick<Chip, 'id' | 'where' | 'player' | 'show'> &
  ({ type: 'goal'; goals: string } | { type: 'minimap'; map: string })
/** Configures the heads-up display. */
export type Hud = Pick<z.input<typeof hudSchema>, 'format' | 'id' | 'kind'> &
  Record<string, unknown> & { items: (Chip | Wayfinding)[] }
/** Describes navigation through shell screens. */
export type Flow = z.infer<typeof flowSchema>
/** Defines the visual styling of the game shell. */
export type Theme = z.infer<typeof themeSchema>
/** Describes the game's credit entries. */
export type Credits = z.input<typeof creditsSchema>
export type PageFile = z.infer<typeof pageSchema>
/** On unless the page file says false: on a device with a mouse, play pauses when the window is left. */
export const pauseWhenAway = (page: Partial<PageFile>): boolean => page.pauseWhenAway !== false

/**
 * The shell's content kinds by name, handed to `loadGame` (`{ kinds: shellKinds }`) by the shell and by `automata
 * check`, so a mistake in one of its files is named with its file and line.
 */
export const formatKinds: Record<string, ZodType | ContentKind> = {
  screen: screenKind,
  hud: hudKind(hudSchema),
  flow: flowSchema,
  online: onlineSchema,
  theme: themeSchema,
  credits: creditsKind,
  page: pageSchema,
}
