import type { Screen } from '../formats/screen-schemas.ts'
export function plusOfferScreen(can: boolean): Screen {
  return {
    format: 2,
    kind: 'screen',
    id: 'new-game-plus',
    title: 'plusOfferTitle',
    items: [
      { type: 'text', id: 'offer', words: 'plusOfferSays' },
      ...(can
        ? [{ type: 'button', id: 'new-game-plus', label: 'newGamePlus', does: 'new-game-plus', main: true } as const]
        : []),
      { type: 'button', id: 'main-menu', label: 'mainMenu', does: 'main-menu', main: !can },
    ],
  }
}
