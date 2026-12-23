/** Moves a content file, save or play one format forward, keyed by the format each step starts from. */
export type Upgrades = Readonly<Record<number, (old: unknown) => unknown>>
/** Moves one part of a game's save from version `from` to the next. */
export type VersionStep = {
  part: 'game' | 'carry' | 'plus' | 'world'
  from: number
  step(value: unknown): unknown
}
