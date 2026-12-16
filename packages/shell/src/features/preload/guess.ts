import { type Edition, type Episodes, isOpen } from '@automataframework/core'

/** The first episode this edition opens, else the first listed: the one a new game plays. */
export const firstOpen = (run: { file: Episodes; edition: Edition } | undefined): string | undefined =>
  run?.file.episodes.find((e) => isOpen(run.edition, e))?.id ?? run?.file.episodes[0]?.id

/** The menu's likely next pick (9-p a): Continue when a save exists, else New game, the menu's own main button. */
export const guessNext = (hasSave: boolean): 'continue' | 'new-game' => (hasSave ? 'continue' : 'new-game')
