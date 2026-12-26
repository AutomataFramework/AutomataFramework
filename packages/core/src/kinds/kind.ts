import type { ZodType, core } from 'zod'
import type { Json } from '../lib/json.ts'
import type { ContentPath } from '../fields/field.ts'
import type { ContentProblem } from './problems.ts'
import type { Upgrades } from '../world/versions.ts'

/**
 * A kind's own words for one finding. `path` replaces the finding's own, such as the name of an unknown field. With no
 * `fix`, the shared words around a broken check are used.
 */
export type Explanation = { message: string; fix?: string; path?: readonly PropertyKey[] }

export type Reference = {
  kind: string
  id: string
  path: ContentPath
  /** A second valid target when no file of the first kind has this id. */
  alternativeKind?: string
  /** File names shadowed by local definitions at this use. */
  reserved?: readonly string[]
  /** A member of a list in a particular content file. */
  within?: { kind: string; id: string; list: string }
}
export type ProjectView = { file(path: string): Json | undefined; find(kind: string, id: string): string | undefined }

export type ContentKind<Value = unknown> = {
  readonly name: string
  /** Import a file that predates both the kind and the format lines. */
  fromLegacy?(file: unknown): unknown
  /** The step from each older format to the next, by the format it starts from. */
  readonly upgrades?: Upgrades
  /** The newest format. A file with a higher number is refused. */
  readonly format: number
  readonly path: string
  /** The shape of the newest format, open to a tool. Wording belongs in `explain`. */
  readonly schema: ZodType<Value>
  validateSet?(files: readonly unknown[], actions: ReadonlyMap<string, { params: ZodType }>): void
  moreReferences?(value: Value): readonly Reference[]
  check?(value: Value, project: ProjectView): readonly ContentProblem[]
  /** Turns a finding into the kind's own words. `file` is the data as it was written, before any upgrade. */
  explain?(issue: core.$ZodIssue, file: unknown): Explanation | readonly Explanation[] | undefined
}

export function kind<Value>(definition: ContentKind<Value>): ContentKind<Value> {
  if (!Number.isSafeInteger(definition.format) || definition.format < 1)
    throw new Error(`The format of "${definition.name}" must be a positive integer.`)
  for (const from of Object.keys(definition.upgrades ?? {})) {
    const older = Number(from)
    if (String(older) !== from || !Number.isSafeInteger(older) || older < 1 || older >= definition.format)
      throw new Error(`"${definition.name}" has a step from format ${from}, but its newest is ${definition.format}.`)
  }
  return Object.freeze({
    ...definition,
    ...(definition.upgrades && { upgrades: Object.freeze({ ...definition.upgrades }) }),
  })
}
