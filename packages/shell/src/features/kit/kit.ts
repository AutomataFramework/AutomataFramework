import { type Component, type Snippet } from 'svelte'
import Strip from '../tab-strip/TabStrip.svelte'
import Dots from '../position-dots/PositionDots.svelte'
import CardFrame from './Card.svelte'
import RowFrame from './Row.svelte'
export * from './pure.ts'
export const TabStrip: Component<{ labels: string[]; icons?: string[]; selected: number; pick(index: number): void }> =
  Strip
export const PositionDots: Component<{ count: number; selected: number }> = Dots
export const Card: Component<{ children: Snippet }> = CardFrame
export const Row: Component<{ children: Snippet }> = RowFrame
