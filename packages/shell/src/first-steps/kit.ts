import { type Component, type Snippet } from 'svelte'
import Ring from '../action-hints/Ring.svelte'
import FaceView from '../action-hints/Face.svelte'
import type { Face as ControlFace } from '../action-hints/face.ts'
import Strip from '../selection/TabStrip.svelte'
import Note from '../rows/row-notes/RowNote.svelte'
/**
 * Displays a note for a menu row.
 * @param internals - Svelte component internals.
 * @param props - Note identifier and text.
 */
export const RowNote: Component<{ id: string; words: string }> = Note
import Dots from '../dialogs/position-dots/PositionDots.svelte'
import CardFrame from './Card.svelte'
import RowFrame from './Row.svelte'
export * from './pure.ts'
/**
 * Draws progress around a held control.
 * @param internals - Svelte component internals.
 * @param props - Completion fraction and ring size.
 */
export const HoldRing: Component<{ share: number; size: number }> = Ring
/**
 * Shows a control's key or button label.
 * @param internals - Svelte component internals.
 * @param props - Control face to display.
 */
export const Face: Component<{ face: ControlFace }> = FaceView
/**
 * Displays selectable tabs and reports the selected index.
 * @param internals - Svelte component internals.
 * @param props - Tab labels, selection and pick callback.
 */
export const TabStrip: Component<{
  labels: string[]
  icons?: string[]
  words?: 'open' | 'all'
  narrow?: boolean
  selected: number
  pick(index: number): void
}> = Strip
/**
 * Marks the current position in a series of dots.
 * @param internals - Svelte component internals.
 * @param props - Position count and selected index.
 */
export const PositionDots: Component<{ count: number; selected: number }> = Dots
/**
 * Frames child content as a shell card.
 * @param internals - Svelte component internals.
 * @param props - Content snippet to display.
 */
export const Card: Component<{ children: Snippet }> = CardFrame
/**
 * Frames child content as a shell row.
 * @param internals - Svelte component internals.
 * @param props - Content snippet to display.
 */
export const Row: Component<{ children: Snippet }> = RowFrame
