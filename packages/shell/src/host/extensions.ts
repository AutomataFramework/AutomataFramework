import type { Component } from 'svelte'
import type { GameScreen } from './types.ts'
import type { Show } from '../formats/screen-schemas.ts'
export type { Show }
/** Supplies a HUD item, its current value and visibility settings. */
export type HudPieceProps = { item: Record<string, unknown>; value: string; show: Show }
/** Supplies an overlay with its identity and visibility state. */
export type OverlayProps = { visible?: boolean; id: string; show: Show }
/** Supplies a screen component with its shell context. */
export type ScreenProps = { screen: GameScreen; short?: boolean; bar?: HTMLElement | undefined }
/** Supplies the selected tab and its narrow layout setting. */
export type TabProps = ScreenProps & {
  narrow?: boolean
  tab: Record<string, unknown>
}
/** Pairs a HUD component with its visibility rules. */
export type HudPiece = { component: Component<HudPieceProps>; show: Show }
/** Defines a component shown over a shell view. */
export type Overlay = { persistent?: boolean; id: string; component: Component<OverlayProps>; show: Show }
type DifficultyUi = {
  row: Component
  read(file: import('./types.ts').Difficulty, memory: import('@automataframework/core').RuleMemory): string
}
export type ShellUi = {
  difficulty?: DifficultyUi | undefined
  hudItems: ReadonlyMap<string, HudPiece>
  tabs: ReadonlyMap<string, Component<TabProps>>
  screens: ReadonlyMap<string, Component<ScreenProps>>
  overlays: readonly Overlay[]
}
/** Adds custom components and behaviour to the shell. */
export type ShellExtension = {
  difficulty?: DifficultyUi
  name: string
  hudItems?: Readonly<Record<string, HudPiece>>
  tabs?: Readonly<Record<string, Component<TabProps>>>
  screens?: Readonly<Record<string, Component<ScreenProps>>>
  overlays?: readonly Overlay[]
}
