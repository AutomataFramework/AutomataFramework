import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Inputs, Result } from '@automataframework/core'
import { z } from 'zod'
import { ok } from '../lib/result.ts'
import { problem } from './load.ts'

const playerInput = z.object({
  down: z.array(z.string()).default([]),
  sticks: z.record(z.string(), z.tuple([z.number(), z.number()])).default({}),
})
const runsSchema = z.array(
  z.tuple([z.number().int().positive(), z.union([playerInput.transform((one) => [one]), z.array(playerInput)])]),
)
export type Runs = [ticks: number, inputs: Inputs][]

/**
 * Inputs as runs of ticks: `[[30, { "down": ["right"] }], [10, {}]]` holds right for 30 ticks, then nothing for 10.
 * A run may list one input per player. `text` is that JSON, or the name of a file in the game's folder that holds it.
 */
export function readRuns(cwd: string, text: string | undefined, players: number): Result<Runs> {
  if (text === undefined) return ok([])
  const fromFile = !text.trim().startsWith('[')
  let json: unknown
  try {
    json = JSON.parse(fromFile ? readFileSync(join(cwd, text), 'utf8') : text)
  } catch {
    return problem(
      fromFile ? text : '',
      fromFile ? `I could not read the inputs in ${text}.` : 'The inputs are not plain JSON.',
      'Write them like [[30, { "down": ["right"] }], [10, {}]].',
    )
  }
  const runs = runsSchema.safeParse(json)
  if (!runs.success)
    return problem(
      fromFile ? text : '',
      'The inputs are not in the right shape.',
      'Write them like [[30, { "down": ["right"] }], [10, {}]].',
    )
  const none = { down: [], sticks: {} }
  return ok(
    runs.data.map(([ticks, inputs]) => [ticks, Array.from({ length: players }, (_, player) => inputs[player] ?? none)]),
  )
}

export const startInput = {
  seed: z.coerce.number().int().default(1).describe('The seed the game starts from.'),
  players: z.coerce.number().int().min(1).max(8).default(1).describe('How many players.'),
}
