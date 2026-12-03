import type { ReadableAtom } from 'nanostores'

// What the Controls screens show, as types the host can name without reaching up to the screens.

/** One ready-made layout of the controls file, as the picker shows it. */
export type LayoutRow = {
  id: string
  /** Its name and what it says, as message names ('layoutNormal' for a first layout with no name). */
  label: string
  says: string | undefined
  /** It changes only keys (or clicks): left out where the page has no keys. */
  keysOnly: boolean
  /** What player 1 presses for each action under it: its keys as caps, its pad inputs, and whether it is tapped. */
  preview: { id: string; label: string; keys: string[]; pad: string[]; tap: boolean }[]
}
/** The layout editor: nothing is kept until `save`; `cancel` (or leaving it any other way) keeps nothing. */
export type TouchEdit = {
  begin(): void
  save(): void
  cancel(): void
  /** Player 1's tapped actions as the editor has them. */
  taps: ReadableAtom<string[]>
  setTap(action: string, on: boolean): void
}
