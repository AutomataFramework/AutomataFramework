import { expect, test } from 'bun:test'
import type { Episodes } from '@automataframework/core'
import { nextEpisodeScreen } from '../../../src/features/next-episode/next-episode.ts'

const file: Episodes = {
  format: 1,
  id: 'episodes',
  kind: 'episodes',
  episodes: [
    { id: 'one', name: 'episodeOne', status: 'out' },
    { id: 'two', name: 'episodeTwo', status: 'locked' },
    { id: 'three', name: 'episodeThree', status: 'coming-soon' },
  ],
  editions: [
    { id: 'standard', name: 'standardEdition', opens: [] },
    { id: 'ultimate', name: 'ultimateEdition', opens: ['two'] },
  ],
}
const [standard, ultimate] = file.editions as [Episodes['editions'][number], Episodes['editions'][number]]

/** A screen's items as short lines: a text's words, or a button's label, "*" when it is the main one. */
const lines = (screen: ReturnType<typeof nextEpisodeScreen>): string[] =>
  screen.items.map((item) =>
    item.type === 'text' ? item.words : item.type === 'button' ? `${item.label}${item.main ? '*' : ''}` : item.type,
  )

test('an open next episode: its name, and Play it as the one main button', () => {
  const screen = nextEpisodeScreen(file, ultimate, 'one')
  expect(screen.title).toBe('episodeDone')
  expect(screen.above).toBe('episodeOne')
  expect(lines(screen)).toEqual(['nextEpisodeIs', 'episodeTwo', 'playNextEpisode*', 'mainMenu'])
  expect(screen.items.find((i) => i.type === 'button' && i.main)).toMatchObject({ does: 'next-episode' })
})

test('a locked next episode says it is not in this edition, and Main menu is the main button', () => {
  expect(lines(nextEpisodeScreen(file, standard, 'one'))).toEqual([
    'nextEpisodeIs',
    'episodeTwo',
    'episodeNotInEdition',
    'mainMenu*',
  ])
})

test('a next episode coming soon says so in every edition', () => {
  for (const edition of [standard, ultimate])
    expect(lines(nextEpisodeScreen(file, edition, 'two'))).toEqual([
      'nextEpisodeIs',
      'episodeThree',
      'episodeComingSoon',
      'mainMenu*',
    ])
})

test('after the last episode it says that is every episode for now', () => {
  expect(lines(nextEpisodeScreen(file, ultimate, 'three'))).toEqual(['noMoreEpisodes', 'mainMenu*'])
})

test('every word it uses is one the shell has, in English and Spanish', async () => {
  const en = (await import('../../../messages/en.json')).default as Record<string, string>
  const es = (await import('../../../messages/es.json')).default as Record<string, string>
  const used = [
    'episodeDone',
    'nextEpisodeIs',
    'playNextEpisode',
    'episodeNotInEdition',
    'episodeComingSoon',
    'noMoreEpisodes',
    'nextEpisode',
  ]
  for (const word of used) {
    expect([word, typeof en[word]]).toEqual([word, 'string'])
    expect([word, typeof es[word]]).toEqual([word, 'string'])
  }
})
