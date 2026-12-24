import { type Edition, type Episodes, isOpen, nextAfter } from '@automataframework/core'
import type { Item, Screen } from '../formats/screen-schemas.ts'
import { nextEpisodeName } from './flow.ts'

/**
 * The plain "next episode" screen after a win, made from the episodes file when it shows (the same way as the shell's
 * question screen). It names the next episode in one item and has one main button: Play it when this edition has it open, else
 * Main menu with a line saying why not.
 */
export function nextEpisodeScreen(file: Episodes, edition: Edition, current: string | undefined): Screen {
  const now = file.episodes.find((e) => e.id === current)
  const next = current === undefined ? undefined : nextAfter(file, current)
  const open = next !== undefined && isOpen(edition, next)
  const why: Item[] =
    next === undefined
      ? [{ type: 'text', id: 'no-more', words: 'noMoreEpisodes' }]
      : [
          // One item, as the mockup draws it (at Bigger text 2 a long name still wraps).
          { type: 'text', id: 'next', words: 'nextEpisodeIs', fills: { name: next.name } },
          open
            ? { type: 'button', id: 'play-next', label: 'playNextEpisode', does: 'next-episode', main: true }
            : {
                type: 'text',
                id: 'why',
                words: next.status === 'coming-soon' ? 'episodeComingSoon' : 'episodeNotInEdition',
              },
        ]
  return {
    format: 2,
    id: nextEpisodeName,
    kind: 'screen',
    ...(now ? { above: now.name } : {}),
    title: 'episodeDone',
    // Alone, Main menu stays in sight under the words: in a short box at Bigger text 2 they pushed it under the fade
    // (step 10 design round I2).
    items: [
      ...why,
      {
        type: 'button',
        id: 'main-menu',
        label: 'mainMenu',
        does: 'main-menu',
        main: !open,
        ...(open ? {} : { pinned: true }),
      },
    ],
  }
}
