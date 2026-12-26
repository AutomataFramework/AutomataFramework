import { atom, type ReadableAtom } from 'nanostores'
import type { Theme } from '../formats/screen-schemas.ts'
import { paletteNames, shellPalettes } from '../local-input/palettes.ts'

export const plain = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

/** What a game with no theme file looks like: the light Soft look with crisp corners. Code, not a content file. */
export const softLook = {
  colours: {
    page: '#f4f6f8',
    words: '#131a22',
    muted: '#4c5866',
    button: '#e2e7ec',
    buttonWords: '#131a22',
    primary: '#131a22',
    primaryWords: '#ffffff',
    line: '#c9d1d9',
    focus: '#2f5bff',
    player: ['#2f5bff', '#c2410c', '#0f7b6c', '#a21caf'],
  },
  fonts: {
    title: plain,
    main: plain,
    plain,
    // Letters made for dyslexia, which the game brings (the shell ships only Noto Sans); plain stands in without it.
    readable: `'OpenDyslexic', ${plain}`,
  },
  corners: {
    card: { size: 2.1, steep: 5 },
    button: { size: 1.25, steep: 3.2 },
    small: { size: 0.9, steep: 3.2 },
  },
  outline: 0,
  pixelArt: false,
  playerMarks: ['circle', 'square', 'triangle', 'diamond'],
}

export type Look = typeof softLook

const players = atom<readonly string[]>(softLook.colours.player)
/** The players' colours for the palette that is on, which a game draws its players in (owner 2026-12-08); one a page. */
export const playerColours: ReadableAtom<readonly string[]> = players
/** Shows a look's players' colours to the game: the shell calls it whenever the palette changes. */
export const showPlayers = (look: Look): void => {
  if (look.colours.player.some((colour, index) => colour !== players.get()[index])) players.set(look.colours.player)
}

/** An object without its undefined keys, so a key a theme leaves out never wipes out the default. */
const set = <Value extends object>(
  value: Value | undefined,
): { [Key in keyof Value]?: Exclude<Value[Key], undefined> } =>
  Object.fromEntries(Object.entries(value ?? {}).filter(([, v]) => v !== undefined)) as never

/**
 * A theme file laid over the Soft look: every key it leaves out stays as it was. A palette (the `palette` setting, 0
 * for Normal) lays the shell's colours for it over that, then the theme's own for it (Decorator).
 */
export function lookOf(theme: Theme | undefined, palette = 0, assetUrl?: (id: string) => string | undefined): Look {
  const skins = theme?.skins
  const surface = (name: string) =>
    skins && assetUrl
      ? {
          skin: (key = name) => {
            const slice = Object.hasOwn(skins, key) && skins[key]
            return slice ? { slice, assetUrl } : undefined
          },
        }
      : {}
  const name = paletteNames[palette] ?? 'normal'
  const { good: _good, warn: _warn, bad: _bad, ...base } = theme?.colours ?? {}
  const own = name === 'normal' ? theme?.colours : theme?.palettes?.[name]
  const defaults = shellPalettes[name]?.player ?? softLook.colours.player
  return {
    colours: {
      ...softLook.colours,
      ...set(base),
      ...shellPalettes[name],
      ...set(own),
      player: defaults.map((colour, index) => own?.player?.[index] ?? colour),
    },
    fonts: { ...softLook.fonts, ...set(theme?.fonts) },
    corners: {
      card: { ...softLook.corners.card, ...set(theme?.corners?.card), ...surface('panel') },
      button: { ...softLook.corners.button, ...set(theme?.corners?.button), ...surface('button') },
      small: { ...softLook.corners.small, ...set(theme?.corners?.small) },
    },
    outline: theme?.outline ?? softLook.outline,
    pixelArt: theme?.pixelArt ?? softLook.pixelArt,
    playerMarks: softLook.playerMarks.map((mark, index) => theme?.playerMarks?.[index] ?? mark),
  }
}
