import { z } from 'zod'
import { type Result, fail, ok } from '../../lib/result.ts'
import { problem } from '../content/problems.ts'
import type { KeyValue } from './saves.ts'
import { cannotKeep } from './saves.ts'
import { moveForward } from './version.ts'

const carrySchema = z.looseObject({
  format: z.literal(1),
  game: z.string(),
  episode: z.string(),
  version: z.number().int().positive(),
  carried: z.unknown(),
})

/**
 * What a finished episode hands to the next (the choices a player made), one kept value per episode. It is kept apart
 * from the save slots, so starting a new game in a slot never loses it.
 */
export function createCarry(store: KeyValue, gameId: string, version: number) {
  const keyOf = (episode: string): string => `automata:${gameId}:carry:${episode}`
  const where = (episode: string): string => `what episode "${episode}" carries`
  return {
    /** Keeps what `episode` hands on, written over what it handed on before. */
    keep(episode: string, carried: unknown): Result<true> {
      try {
        store.set(keyOf(episode), JSON.stringify({ format: 1, game: gameId, episode, version, carried }))
        return ok(true)
      } catch {
        return fail(cannotKeep())
      }
    },
    /** What `episode` handed on, at the running version; undefined when it handed on nothing. */
    take(episode: string): Result<unknown> {
      let text: string | null
      try {
        text = store.get(keyOf(episode))
      } catch {
        text = null
      }
      if (text === null) return ok(undefined)
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        json = undefined
      }
      const checked = carrySchema.safeParse(json)
      if (!checked.success || checked.data.game !== gameId)
        return fail([
          problem(where(episode), 1, 'What the last episode handed on is damaged.', 'Play the last episode again.'),
        ])
      return moveForward(gameId, 'carry', checked.data.carried, checked.data.version, version, where(episode))
    },
  }
}
