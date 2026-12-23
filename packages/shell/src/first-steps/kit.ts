import { type Component, type Snippet } from 'svelte'
import Ring from '../action-hints/Ring.svelte'
import FaceView from '../action-hints/Face.svelte'
import type { Face as ControlFace } from '../action-hints/face.ts'
import Strip from '../selection/TabStrip.svelte'
import Note from '../rows/row-notes/RowNote.svelte'
export const RowNote: Component<{ id: string; words: string }> = Note
import Dots from '../dialogs/position-dots/PositionDots.svelte'
import CardFrame from './Card.svelte'
import RowFrame from './Row.svelte'
export * from './pure.ts'
export const HoldRing: Component<{ share: number; size: number }> = Ring
export const Face: Component<{ face: ControlFace }> = FaceView
export const TabStrip: Component<{
  labels: string[]
  icons?: string[]
  words?: 'open' | 'all'
  narrow?: boolean
  selected: number
  pick(index: number): void
}> = Strip
export const PositionDots: Component<{ count: number; selected: number }> = Dots
export const Card: Component<{ children: Snippet }> = CardFrame
export const Row: Component<{ children: Snippet }> = RowFrame
