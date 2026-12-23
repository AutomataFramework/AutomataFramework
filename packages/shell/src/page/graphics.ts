import type { QualityLevel } from '@automataframework/core'
import { qualityNames } from '../settings/settings.ts'
import { atom } from 'nanostores'

/** Each level's pixel-ratio cap (Type Object): Low draws one device pixel per screen point, Medium 1.5, High all. */
const caps = { 1: 1, 2: 1.5, 3: Number.POSITIVE_INFINITY, 4: Number.POSITIVE_INFINITY } as const
export type Level = keyof typeof caps

export const qualityName = (level: Level): QualityLevel => qualityNames[level - 1]!
export const qualityIndex = (level: QualityLevel | 0): number => (level === 0 ? 0 : qualityNames.indexOf(level) + 1)
export function graphicsLevels(qualities?: readonly QualityLevel[]): Level[] {
  return ([1, 2, 3, 4] as const).filter((level) => (qualities ? qualities.includes(qualityName(level)) : level !== 4))
}

export const pixelRatioCap = (level: Level): number => caps[level]

/**
 * True when the levels draw different pixels on a screen with this many device pixels per point. At one (or fewer)
 * every cap gives the same picture, so a Graphics row there would change nothing a player can see.
 */
export const levelsDiffer = (ratio: number): boolean => Math.min(caps[1], ratio) < Math.min(caps[3], ratio)

/** Under this many frames a second, for this many seconds in a row, Auto steps down one level. */
const slowFps = 30
const slowSeconds = 3

/**
 * The level the game draws at (Observer: `level` changes, the stage refits). The player's choice wins; Auto (0)
 * starts at Medium on a touch screen and High otherwise, and steps down once for every 3 slow seconds, never back up
 * in a visit, so a slow phone holds 30 frames a second.
 */
export function createGraphics(options: {
  setting(): number
  coarse: boolean
  qualities?: readonly QualityLevel[] | undefined
}) {
  const allowed = graphicsLevels(options.qualities)
  let auto: Level = options.coarse ? 2 : 3
  const pick = (): Level => {
    const chosen = options.setting()
    return allowed.findLast((level) => level <= (chosen || auto)) ?? allowed[0] ?? 1
  }
  const level = atom<Level>(pick())
  let slow = 0
  return {
    level,
    /** The setting changed. */
    settingChanged: (): void => level.set(pick()),
    /** One reading a second of the frames drawn; a 0 is a page still starting, never counted. */
    second(fps: number): void {
      slow = fps > 0 && fps < slowFps ? slow + 1 : 0
      if (slow < slowSeconds || options.setting() !== 0) return
      slow = 0
      if (auto > 1) auto = (auto - 1) as Level
      level.set(pick())
    },
  }
}
