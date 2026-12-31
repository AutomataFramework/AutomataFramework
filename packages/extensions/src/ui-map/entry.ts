import type { ShellExtension } from '@automataframework/shell/kit'
import Mini from './minimap/Mini.svelte'
import MapScreen from './MapScreen.svelte'
/** Provides the map tab and minimap HUD item. */
export const mapsUi: ShellExtension = {
  name: 'maps',
  tabs: { map: MapScreen },
  hudItems: { minimap: { component: Mini, show: { on: ['move', 'discover', 'goal.changed', 'hud.peek'], for: 3 } } },
}
