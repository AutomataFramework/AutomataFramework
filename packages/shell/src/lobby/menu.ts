import type { PresentationFlag } from '@automataframework/core'
import type { Item, Screen } from '../formats/screen-schemas.ts'
import { shows, type Now } from '../frames/shows.ts'
export type FlagSwitch = PresentationFlag & { type: 'switch'; setting: 'flags'; padLabel?: never }

export function menuItems(screen: Screen, now: Now, flags?: readonly PresentationFlag[]) {
  const items: (Item | FlagSwitch)[] = screen.items
    .filter((item) => shows(item, now))
    .flatMap<Item>((item) =>
      screen.id === 'menu' &&
      now.multiplayer &&
      item.type === 'button' &&
      item.does === 'new-game' &&
      !screen.items.some((row) => row.type === 'button' && row.does === 'multiplayer')
        ? [
            { ...item, label: 'singlePlayer', does: 'single-player' },
            { type: 'button', id: 'multiplayer', label: 'multiplayer', does: 'multiplayer', opens: true },
          ]
        : [item],
    )
  if (screen.id === 'settings' && flags)
    for (const flag of flags) items.push({ ...flag, type: 'switch', setting: 'flags' })
  return items
}
