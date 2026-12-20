import { type Component, type Snippet } from 'svelte'
import Ring from '../hint-look/Ring.svelte'
import FaceView from '../hint-look/Face.svelte'
import type { Face as ControlFace } from '../hint-look/face.ts'
import Strip from '../tab-strip/TabStrip.svelte'
import Note from '../row-notes/RowNote.svelte'
export const RowNote: Component<{ id: string; words: string }> = Note
import Dots from '../position-dots/PositionDots.svelte'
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
