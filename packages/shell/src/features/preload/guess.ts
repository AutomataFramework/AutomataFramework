/** The menu's likely next pick (9-p a): Continue when a save exists, else New game, the menu's own main button. */
export const guessNext = (hasSave: boolean): 'continue' | 'new-game' => (hasSave ? 'continue' : 'new-game')
