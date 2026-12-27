import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
import type { ResourceUID } from '../fields/uid.ts'
import { kind } from '../kinds/kind.ts'
import type { Command } from '../world/host.ts'
import type { Start } from '../world/types.ts'

/** Stores a game state for use in a test. */
export type TestStateFile = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'testState'
  label: string
  from:
    | { play: string; tick: number }
    | { save: string; version: number }
    | { start: Start; commands?: readonly { tick: number; command: Command }[] }
  expect?: { hash?: string; phase?: string; scene?: string }
}

const name = z.string().min(1)
const tick = field(z.int().nonnegative(), { label: 'Tick', unit: 'tick' })
const start = z.strictObject({
  players: field(z.int().min(1).max(8), { label: 'Players', unit: 'count' }),
  seed: field(z.int(), { label: 'Seed', unitless: 'Random seed' }),
  owned: field(z.array(name).optional(), { label: 'Owned' }),
  here: field(z.array(z.int().nonnegative()).optional(), { label: 'Present players', unitless: 'Player index' }),
  episode: field(name.optional(), { label: 'Episode' }),
  carried: field(z.json().optional(), { label: 'Carried progress' }),
  plus: z
    .strictObject({
      cycle: field(z.int().positive(), { label: 'Cycle', unit: 'count' }),
      kept: field(z.json(), { label: 'Kept progress' }),
    })
    .optional(),
})
const command = z.strictObject({
  name: field(name, { label: 'Command' }),
  params: field(z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).optional(), {
    label: 'Parameters',
    unitless: 'Defined by the command',
  }),
})
/** Validates the format of a test state. */
export const testStateSchema = z.strictObject({
  ...envelope('testState', 1, z.string().regex(/^[a-z0-9][a-z0-9-]*$/)),
  label: field(name, { label: 'Label' }),
  from: z.union([
    z.strictObject({ play: field(name, { label: 'Play file' }), tick }),
    z.strictObject({
      save: field(name, { label: 'Save file' }),
      version: field(z.int().positive(), { label: 'Game version', unitless: 'Version number' }),
    }),
    z.strictObject({
      start,
      commands: field(z.array(z.strictObject({ tick, command })).default([]), {
        label: 'Commands',
        control: 'commands',
      }),
    }),
  ]),
  expect: z
    .strictObject({
      hash: field(name.optional(), { label: 'State hash' }),
      phase: field(name.optional(), { label: 'Phase' }),
      scene: field(name.optional(), { label: 'Scene' }),
    })
    .optional(),
})
/** Registers saved test states as content. */
export const testStateKind = kind({
  name: 'testState',
  format: 1,
  path: 'tests/states/{id}.json',
  schema: testStateSchema,
})
