import { type ZodType, z } from 'zod'
import {
  type ContentKind,
  changeFields,
  closeName,
  envelope,
  field,
  kind,
  recordId,
  slugId as id,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { themeStyles, tokenName, tokenNames } from '../ui-v2/tokens.ts'
import { hudKind, hudSchema, onlineSchema, screenKind, showName, word } from '../screen-formats/schemas.ts'

export {
  type Chip,
  type Hud,
  type Item,
  type Screen,
  type Show,
  deviceWhens,
  hudKind,
  hudSchema,
  hudSchemaWith,
  onlineSchema,
  screenSchema,
  settingNames,
  showSchema,
  sliderRanges,
} from '../screen-formats/schemas.ts'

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
        on: z.record(id, goTo),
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
  style: field(z.enum(themeStyles).optional(), { label: 'Style' }),
  tokens: field(z.partialRecord(tokenName, field(z.string().max(2000), { label: 'Token value' })).optional(), {
    label: 'Theme tokens',
  }),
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
  theme: kind({
    name: 'theme',
    format: 1,
    path: 'config/{id}.json',
    schema: themeSchema,
    explain(issue) {
      if (issue.code !== 'unrecognized_keys' || issue.path[0] !== 'tokens') return
      return issue.keys.map((key) => {
        const near = closeName(key, tokenNames)
        return {
          path: ['tokens', key],
          message: `"${key}" is not a theme token.`,
          fix: near === undefined ? 'Take it out.' : `Did you mean "${near}"?`,
        }
      })
    },
  }),
  credits: creditsKind,
  page: pageSchema,
}
