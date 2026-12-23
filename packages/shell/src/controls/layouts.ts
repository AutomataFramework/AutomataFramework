import { type Action, type Bindings, type Controls, type Layout, layoutBindings } from '@automataframework/core'
import type { LayoutRow } from '../remap/screen-types.ts'
import { keyName } from '../remap/remap.ts'
import type { Has } from '../devices/device.ts'

/** A layout's bindings by its id ('' is the first), or nothing when the controls file has no such layout. */
export function layoutsBindings(controls: Controls | undefined, layout: string): Bindings[] | undefined {
  const list = controls?.layouts ?? []
  const chosen = layout === '' ? list[0] : list.find((one) => one.id === layout)
  return controls && chosen ? layoutBindings(controls, chosen.id) : undefined
}

/** A layout's name as a message: its own, or "Normal" for a first layout with none. */
export const layoutName = (layout: Layout | undefined, at: number): string =>
  layout?.label ?? (at === 0 ? 'layoutNormal' : (layout?.id ?? ''))

/** A layout as the picker shows it: its name, what it says, whether it changes only keys, and player 1's keys. */
export function layoutRow(layout: Layout, at: number, actions: Action[], bindings: Bindings | undefined): LayoutRow {
  const changes = Object.keys(layout).filter((name) => !['id', 'label', 'says'].includes(name))
  return {
    id: layout.id,
    label: layoutName(layout, at),
    says: layout.says,
    keysOnly: at > 0 && changes.length > 0 && changes.every((name) => name === 'keys' || name === 'mouse'),
    preview: actions.map((action) => ({
      id: action.id,
      label: action.label,
      keys: (bindings?.keys[action.id] ?? []).map(keyName),
      pad: bindings?.pad[action.id] ?? [],
      tap: bindings?.tap.includes(action.id) === true,
    })),
  }
}

/** The layouts a page can use: where it has no keys, a layout that changes only keys is no use, so it is left out. */
export const usableLayouts = <Row extends { keysOnly: boolean }>(layouts: Row[], has: Has): Row[] =>
  layouts.filter((layout) => has.keys || !layout.keysOnly)
