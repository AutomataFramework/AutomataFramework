import { z } from 'zod'
import { type Result, fail, ok } from '../lib/result.ts'
import { problem } from '../kinds/problems.ts'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'

const idText = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use small letters, numbers and dashes, starting with a letter')
/** The name of a message in the game's words, so an episode's name can be in every language. */
const word = z.string().min(1)

/** Out: anyone can play it. Coming soon: listed, never playable yet. Locked: out, but only an edition that opens it plays it. */
const statuses = ['out', 'coming-soon', 'locked'] as const

const named = { id: field(idText, { label: 'Id' }), name: field(word, { label: 'Name', control: 'words' }) }
const episodeEntry = z.object({ ...named, status: field(z.enum(statuses), { label: 'Status' }) })
const editionEntry = z.object({
  ...named,
  /** The locked episodes this edition opens. An out episode is open in every edition already. */
  opens: field(z.array(idText), { label: 'Opens these episodes' }),
})

/**
 * The `episodes` content kind: a game's episodes in the order they are played, and its editions (Type Object: each is
 * data, not code). The first edition is the one a build plays unless it names another. Formats may change.
 */
export const episodesSchema = z
  .looseObject({
    ...envelope('episodes', 1, idText),
    episodes: z.array(episodeEntry).min(1, 'list at least one episode'),
    editions: z.array(editionEntry).min(1, 'list at least one edition'),
  })
  .superRefine((file, check) => {
    const repeated = (list: { id: string }[], where: 'episodes' | 'editions', what: string): void => {
      const seen = new Set<string>()
      for (const [index, entry] of list.entries()) {
        if (seen.has(entry.id))
          check.addIssue({
            code: 'custom',
            path: [where, index, 'id'],
            message: `the ${what} "${entry.id}" is listed twice`,
          })
        seen.add(entry.id)
      }
    }
    repeated(file.episodes, 'episodes', 'episode')
    repeated(file.editions, 'editions', 'edition')
    const known = new Set(file.episodes.map((e) => e.id))
    for (const [at, one] of file.editions.entries())
      for (const [index, opened] of one.opens.entries())
        if (!known.has(opened))
          check.addIssue({
            code: 'custom',
            path: ['editions', at, 'opens', index],
            message: `there is no episode "${opened}" in this file`,
          })
  })

/** Groups episodes and their editions. */
export type Episodes = z.infer<typeof episodesSchema>
/** Describes one playable episode. */
export type Episode = Episodes['episodes'][number]
/** Specifies which episodes an edition makes available. */
export type Edition = Episodes['editions'][number]

/**
 * True when this edition may play this episode. A pure rule: the same two always give the same answer.
 * @param edition - Edition being played.
 * @param episode - Episode to check.
 */
export function isOpen(edition: Edition, episode: Episode): boolean {
  if (episode.status === 'coming-soon') return false
  return episode.status === 'out' || edition.opens.includes(episode.id)
}

/**
 * The episode after `id` in the file's order, or undefined after the last (or for an id the file does not have).
 * @param file - Episode listing.
 * @param id - Current episode ID.
 */
export function nextAfter(file: Episodes, id: string): Episode | undefined {
  const at = file.episodes.findIndex((e) => e.id === id)
  return at < 0 ? undefined : file.episodes[at + 1]
}

/**
 * The edition a build plays: the one it names, else the file's first.
 * @param file - Episode listing.
 * @param name - Requested edition name.
 */
export function editionOf(file: Episodes, name: string | undefined): Result<Edition> {
  const found = name === undefined ? file.editions[0] : file.editions.find((e) => e.id === name)
  if (found) return ok(found)
  return fail([
    problem(
      'the episodes file',
      1,
      `There is no edition "${name}" in the episodes file.`,
      `Use one of: ${file.editions.map((e) => e.id).join(', ')}.`,
    ),
  ])
}
