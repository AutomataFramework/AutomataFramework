import type { Component } from 'svelte'
import type { GameScreen } from './host.ts'
import type { Show } from '../formats/formats.ts'
export type { Show }
export type HudPieceProps = { item: Record<string, unknown>; value: string; show: Show }
export type OverlayProps = { visible?: boolean; id: string; show: Show }
export type ScreenProps = { screen: GameScreen }
export type TabProps = ScreenProps & {
  narrow?: boolean
  short?: boolean
  bar?: HTMLElement | undefined
  tab: Record<string, unknown>
}
export type HudPiece = { component: Component<HudPieceProps>; show: Show }
export type Overlay = { persistent?: boolean; id: string; component: Component<OverlayProps>; show: Show }
export type ShellUi = {
  hudItems: ReadonlyMap<string, HudPiece>
  tabs: ReadonlyMap<string, Component<TabProps>>
  screens: ReadonlyMap<string, Component<ScreenProps>>
  overlays: readonly Overlay[]
}
export type ShellExtension = {
  name: string
  hudItems?: Readonly<Record<string, HudPiece>>
  tabs?: Readonly<Record<string, Component<TabProps>>>
  screens?: Readonly<Record<string, Component<ScreenProps>>>
  overlays?: readonly Overlay[]
}
