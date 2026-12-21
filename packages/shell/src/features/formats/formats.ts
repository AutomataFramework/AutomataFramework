import { settingNames } from '../setting-names/names.ts'
export { settingNames } from '../setting-names/names.ts'
import { type ZodType, z } from 'zod'

export const id = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
/** The name of a message. A word is never written out in a screen file; the words live in `messages/`. */
export const word = z.string().min(1)
const event = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')

const setting = z.enum(settingNames)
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
const onlyWith = z.enum(device).optional()

const saveWhens = ['has-save', 'no-save', 'can-plus'] as const
const button = z.object({
  type: z.literal('button'),
  id,
  label: word,
  does: event,
  /** The screen's main button is the first one that shows and says `main`. */
  main: z.boolean().optional(),
  /** Stays in sight under the screen's words, which scroll above it, when the box is too short for them all. */
  pinned: z.boolean().optional(),
  /** Marks a row that opens another screen: it is shown with a ">" on the right. */
  opens: z.boolean().optional(),
  /** Shown on the right of the row: the language now, or On or Off for full screen. */
  shows: z.enum(['language', 'fullscreen']).optional(),
  when: z.enum([...saveWhens, 'has-replay', 'can-fullscreen', 'can-multiplayer', 'has-online', ...device]).optional(),
})
const text = z.object({
  type: z.literal('text'),
  words: word,
  /** Words put into the gaps of `words`, by gap: `{ "name": "episodeTwo" }` fills `{name}`. Each is a message too. */
  fills: z.record(z.string(), word).optional(),
  shows: z.record(z.string(), z.string().min(1)).optional(),
  when: onlyWith,
})
const image = z.object({ type: z.literal('image'), asset: id, when: onlyWith })
const slider = z.object({ type: z.literal('slider'), id, label: word, setting, when: onlyWith })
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
    type: z.literal('steps'),
    id,
    label: word,
    setting,
    /** The name of each level, from the lowest. */
    levels: z.array(word).min(2),
    /** Only on a screen sharper than one pixel per point, where the Graphics levels draw differently; or a device. */
    when: z.enum(['sharp-screen', ...device]).optional(),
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
  type: z.literal('switch'),
  padLabel: word.optional(),
  id,
  label: word,
  setting,
  /** Only with vibration available on the phone or the active pad, or on a named device. */
  when: z.enum(['can-buzz', ...device]).optional(),
})
/** One part of a save's small line: a word, then what the saved game holds at a path into its state. */
const detail = z.object({ label: word, shows: z.string().min(1) })
const list = z
  .object({
    type: z.literal('list'),
    scrolls: z.literal(true).optional(),
    /**
     * `touch` is the panel that moves and resizes the on-screen controls; `presets` the Accessibility presets;
     * `palettes` the colour-blind palettes; `layouts` the layout picker; `tap` the "Tap instead of hold" switch.
     */
    from: z.enum([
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
    /** For `saves`: what each save's small line says before its time, such as the room and the stars. */
    details: z.array(detail).optional(),
    /** For `saves`: `save` makes it "Save your game", Save 1 to 3 to save into; without it a save is picked to play. */
    does: z.literal('save').optional(),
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
  type: z.literal('section'),
  id,
  label: word,
  padLabel: word.optional(),
  items: z.array(row).min(1, 'a drop-down needs at least one row'),
  when: z.enum(['has-buttons', ...device]).optional(),
})
const item = z.union([row, section])

/** The `screen` content kind. Formats may change. */
export const screenSchema = z.looseObject({
  format: z.literal(1),
  id,
  kind: z.literal('screen'),
  title: word.optional(),
  /** A small line over the title, such as the game's name. */
  above: word.optional(),
  /**
   * `card` slides up as a sheet or sits in the middle; `splash` fills the screen and skips on any key or tap; `panel` is
   * a small card at the top with no dimming, so the game and its on-screen controls stay in view below it.
   */
  layout: z.enum(['card', 'splash', 'panel']).optional(),
  /** Shows a "Back" button under the items. */
  back: z.boolean().optional(),
  items: z.array(item),
})

const where = z.enum(['top-left', 'top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'])
const total = z.union([z.number().int().min(1), z.string().min(1)]).optional()
const showName = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/)
export const showSchema = z
  .strictObject({
    when: z.array(showName).min(1).optional(),
    on: z.array(showName).min(1).optional(),
    for: z.number().min(0.5).max(30).optional(),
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
export type Show = z.infer<typeof showSchema>

const hudIcon = z.enum(['heart', 'star', 'circle', 'flag'])
const hudItem = z.object({
  show: showSchema.optional(),
  gaps: z.record(z.string(), z.string().min(1)).optional(),
  choices: z.array(word).optional(),
  icon: hudIcon.optional(),
  /** A path into the game's state, such as `game.score`. A bar reads a number from 0 to 1. */
  shows: z.string().min(1),
  label: word,
  where,
  player: z.number().int().min(0).optional(),
})
const chipSchema = z
  .discriminatedUnion('type', [
    hudItem.extend({ type: z.literal('icon') }),
    hudItem.extend({ type: z.literal('bar'), of: total, temporary: z.literal(true).optional() }),
    /** A time in ticks, a localized number or a message name. */
    hudItem.extend({ type: z.literal('text'), as: z.enum(['time', 'number', 'words']).optional() }),
    /** That many pictures filled and, with `of` (a number, or a path into the state), the rest as outlines. */
    hudItem.extend({ type: z.literal('count'), icon: hudIcon, of: total }),
  ])
  .superRefine((chip, context) => {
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
  })
export function withTypes<Base extends ZodType, Added extends Readonly<Record<string, ZodType>>>(
  base: Base,
  added: Added,
  hud = false,
) {
  if (!Object.keys(added).length) return base
  return z.transform((value: unknown, context): z.output<Base | Added[keyof Added]> => {
    const type = value && typeof value === 'object' && 'type' in value ? value.type : undefined
    const schema = typeof type === 'string' && Object.hasOwn(added, type) ? added[type] : base
    let show: Show | undefined
    if (hud && schema !== base && value && typeof value === 'object' && 'show' in value) {
      const { show: rule, ...fields } = value
      const parsed = showSchema.safeParse(rule)
      if (!parsed.success) {
        for (const issue of parsed.error.issues) context.addIssue({ ...issue, path: ['show', ...issue.path] })
        return z.NEVER
      }
      show = parsed.data
      value = fields
    }
    const result = (schema ?? base).safeParse(value)
    if (result.success && show) return { ...(result.data as object), show } as z.output<Base | Added[keyof Added]>
    if (result.success) return result.data as z.output<Base | Added[keyof Added]>
    for (const issue of result.error.issues) context.addIssue({ ...issue })
    return z.NEVER
  })
}
export function hudSchemaWith<Items extends Readonly<Record<string, ZodType>>>(items: Items) {
  return z.looseObject({
    format: z.literal(1),
    id,
    kind: z.literal('hud'),
    items: z.array(withTypes(chipSchema, items, true)),
  })
}
export const hudSchema = hudSchemaWith({})
const server = z.string().refine((address) => {
  const url = URL.parse(address)
  if (!url || !/^(ws|http)s?:\/\//.test(address) || url.username || url.password) return false
  return url.protocol === 'wss:' || url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname)
}, 'Use wss:// or https:// except on localhost or 127.0.0.1.')

export const onlineSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('online'),
  server: server.optional(),
  sameBrowser: z.boolean().optional(),
  channel: z.string().min(1).optional(),
})

const goTo = z.union([id, z.object({ ask: word, yes: id })])
/**
 * The `flow` content kind. A state shows a screen, or plays the game (`"play": true`), with a HUD over it when it names
 * one; a state that names a HUD plays too, as before. Formats may change.
 */
export const flowSchema = z.looseObject({
  format: z.literal(1),
  id,
  kind: z.literal('flow'),
  players: z
    .object({
      least: z.number().int().min(1).max(4),
      most: z.number().int().min(1).max(4),
    })
    .refine(({ least, most }) => least <= most, 'Set least no higher than most.')
    .optional(),
  start: id,
  screens: z.record(
    id,
    z
      .object({
        screen: id.optional(),
        play: z.boolean().optional(),
        resumeCount: z.literal(true).optional(),
        hud: id.optional(),
        select: id.optional(),
        /** Milliseconds until `timeout` happens by itself. */
        after: z.number().int().positive().optional(),
        /** Milliseconds before a key, tap, click or pad button may `skip`; needs an `after` later than it. */
        skipAfter: z.number().int().positive().optional(),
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

const corner = z.object({ size: z.number().min(0), steep: z.number().min(1) })
const colour = z.string().min(1)
const colours = z.object({
  good: colour.optional(),
  warn: colour.optional(),
  bad: colour.optional(),
  page: colour.optional(),
  words: colour.optional(),
  muted: colour.optional(),
  button: colour.optional(),
  buttonWords: colour.optional(),
  primary: colour.optional(),
  primaryWords: colour.optional(),
  line: colour.optional(),
  focus: colour.optional(),
  player: z.array(colour).optional(),
})
/** The `theme` content kind. Every key is optional: a missing one takes the shell's own look. Formats may change. */
export const themeSchema = z.looseObject({
  format: z.literal(1),
  id,
  kind: z.literal('theme'),
  colours: colours.optional(),
  /** The theme's own colours for each colour-blind palette, laid over the shell's: red, green or blue is hard to see. */
  palettes: z.object({ red: colours.optional(), green: colours.optional(), blue: colours.optional() }).optional(),
  /** `readable`: the letters made for dyslexia, when that switch is on; OpenDyslexic unless the theme names another. */
  fonts: z
    .object({
      title: z.string().optional(),
      main: z.string().optional(),
      plain: z.string().optional(),
      readable: z.string().optional(),
    })
    .optional(),
  corners: z.object({ card: corner.optional(), button: corner.optional(), small: corner.optional() }).optional(),
  outline: z.number().min(0).optional(),
  pixelArt: z.boolean().optional(),
  playerMarks: z.array(z.string()).optional(),
})

/**
 * The `page` content kind: the page parts that are on unless the game turns them off. Every key is optional and on by
 * default. Formats may change.
 */
const pageSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('page'),
  hudNames: z.array(showName).optional(),
  loadingArt: z
    .strictObject({ picture: id.optional(), levels: z.record(id, id).optional(), level: z.string().min(1).optional() })
    .optional(),
  /** Allow phone buzz and controller rumble. */
  buzz: z.boolean().optional(),
  /** A note when the device draws without a graphics card. */
  gpuWarning: z.boolean().optional(),
  /** "Turn your phone sideways" for a wide game on a phone held upright. */
  turnSideways: z.boolean().optional(),
  /** The flashing-lights warning before the first screen, once per device. */
  flashingWarning: z.boolean().optional(),
  /**
   * Off unless given. A bar above the game with its name, Full screen and Mute, for a game shown on a web page such as
   * an example; `source` adds a "See the code" link to where its files are read.
   */
  topBar: z.strictObject({ source: z.url({ protocol: /^https$/ }).optional() }).optional(),
  /** On unless false. After the first press the browser's Back goes back one step, as Escape does (never in a frame). */
  backGesture: z.boolean().optional(),
  /** Off unless true. The game's first frame waits, dimmed, under one big "Click to try" until a press. */
  pressToStart: z.boolean().optional(),
  /**
   * Show controls for the current device under the game. "paged" groups keyboard and gamepad hints
   * into pages at whole hint boundaries. Off by default.
   */
  controlsBanner: z.union([z.boolean(), z.literal('paged')]).optional(),
  /** On unless false. On a device with a mouse, play pauses when the game's window is left (its `blur`). */
  pauseWhenAway: z.boolean().optional(),
  /** Off unless given. The names of the game's own words; the loading screen shows one of them, picked at random. */
  difficulty: z.string().min(1).optional(),
  talks: z.string().min(1).optional(),
  ruleMemory: z.string().min(1).optional(),
  loadingTips: z.array(z.string()).optional(),
})

/** The `credits` content kind. Formats may change. */
export const creditsSchema = z.looseObject({
  format: z.literal(1),
  id,
  kind: z.literal('credits'),
  lines: z.array(z.object({ role: word, names: z.array(z.string()) })),
})

export type Screen = z.infer<typeof screenSchema>
export type Item = Screen['items'][number]
export type Chip = z.infer<typeof chipSchema>
type Wayfinding = Pick<Chip, 'where' | 'player' | 'show'> &
  ({ type: 'goal'; goals: string } | { type: 'minimap'; map: string })
export type Hud = Pick<z.infer<typeof hudSchema>, 'format' | 'id' | 'kind'> &
  Record<string, unknown> & { items: (Chip | Wayfinding)[] }
export type Flow = z.infer<typeof flowSchema>
export type Theme = z.infer<typeof themeSchema>
export type Credits = z.infer<typeof creditsSchema>
export type PageFile = z.infer<typeof pageSchema>
/** On unless the page file says false: on a device with a mouse, play pauses when the window is left. */
export const pauseWhenAway = (page: Partial<PageFile>): boolean => page.pauseWhenAway !== false

/**
 * The shell's content kinds by name, handed to `loadGame` (`{ kinds: shellKinds }`) by the shell and by `automata
 * check`, so a mistake in one of its files is named with its file and line.
 */
export const formatKinds: Record<string, ZodType> = {
  screen: screenSchema,
  hud: hudSchema,
  flow: flowSchema,
  online: onlineSchema,
  theme: themeSchema,
  credits: creditsSchema,
  page: pageSchema,
}
