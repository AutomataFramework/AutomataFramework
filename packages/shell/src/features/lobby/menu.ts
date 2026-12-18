import type { Item, Screen } from '../formats/formats.ts'
import { shows, type Now } from '../shows/shows.ts'
export function menuItems(screen: Screen, now: Now) {
  return screen.items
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
}
