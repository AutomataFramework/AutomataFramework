import { type Component, type Snippet } from 'svelte'
import Strip from '../select-menu/TabStrip.svelte'
import Dots from './PositionDots.svelte'
import CardFrame from './Card.svelte'
import RowFrame from './Row.svelte'
export * from './pure.ts'
export const TabStrip: Component<{ labels: string[]; selected: number; pick(index: number): void }> = Strip
export const PositionDots: Component<{ count: number; selected: number }> = Dots
export const Card: Component<{ children: Snippet }> = CardFrame
export const Row: Component<{ children: Snippet }> = RowFrame
