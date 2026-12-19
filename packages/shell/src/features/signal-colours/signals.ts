import { paletteNames } from '../player-chip/palettes.ts'
import type { Look } from '../theme/default.ts'

type Signals = { good: string; warn: string; bad: string }

/** lookOf has already layered the game's palette overrides over its base colours. */
export function signals(colours: Look['colours'] & Partial<Signals>, palette: number, contrast: number): Signals {
  const name = paletteNames[palette]
  const blueGood = name === 'red' || name === 'green'
  const bright = contrast === 2
  const good: [string, string] = blueGood ? ['#0a6fd6', '#5cc8ff'] : ['#1a7f37', '#3ddc84']
  const bad = blueGood ? '#5e0b2b' : name === 'blue' ? '#c2185b' : '#d1242f'
  return {
    good: colours.good ?? (bright ? good[1] : good[0]),
    warn: colours.warn ?? (bright ? '#ffea00' : '#8c5e00'),
    bad: colours.bad ?? (bright ? '#ff2d55' : bad),
  }
}

export function signalVars(look: Look, palette: number, contrast: number) {
  const { good, warn, bad } = signals(look.colours, palette, contrast)
  return { '--good': good, '--warn': warn, '--bad': bad }
}
