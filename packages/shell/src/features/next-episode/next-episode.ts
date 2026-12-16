import { type Edition, type Episodes, isOpen, nextAfter } from '@automataframework/core'
import type { Item, Screen } from '../formats/formats.ts'
import { nextEpisodeName } from '../flow/flow.ts'

/**
 * The plain "next episode" screen after a win, made from the episodes file when it shows (the same way as the shell's
 * question screen). It names the next episode in one line and has one main button: Play it when this edition has it open, else
 * Main menu with a line saying why not.
 */
export function nextEpisodeScreen(file: Episodes, edition: Edition, current: string | undefined): Screen {
  const now = file.episodes.find((e) => e.id === current)
  const next = current === undefined ? undefined : nextAfter(file, current)
  const open = next !== undefined && isOpen(edition, next)
  const why: Item[] =
    next === undefined
      ? [{ type: 'text', words: 'noMoreEpisodes' }]
      : [
          // One line, as the mockup draws it: two lines left no room for the button in a short box (design round I2).
          { type: 'text', words: 'nextEpisodeIs', fills: { name: next.name } },
          open
            ? { type: 'button', id: 'play-next', label: 'playNextEpisode', does: 'next-episode', main: true }
            : { type: 'text', words: next.status === 'coming-soon' ? 'episodeComingSoon' : 'episodeNotInEdition' },
        ]
  return {
    format: 1,
    id: nextEpisodeName,
    kind: 'screen',
    ...(now ? { above: now.name } : {}),
    title: 'episodeDone',
    items: [...why, { type: 'button', id: 'main-menu', label: 'mainMenu', does: 'main-menu', main: !open }],
  }
}
