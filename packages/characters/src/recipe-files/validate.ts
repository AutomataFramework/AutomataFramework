import {
  type ContentKind,
  type FolderFiles,
  type Explanation,
  type Path,
  type Problem,
  parseJson,
  readContent,
} from '@automataframework/core'
import type { z } from 'zod'
import { type Appearance, hair as hairKind, outfit } from '../recipe/schema.ts'
import { listed } from './files.ts'

type Finding = Problem & { path: Path }
type Validation = { ok: true; value: Appearance } | { ok: false; problems: Finding[] }

/** Format 1 had one garment, which nothing can turn into an outfit. */
export const withoutOutfit = ({ path }: z.core.$ZodIssue, file: unknown): Explanation | undefined =>
  path[0] === 'format' && (file as { format?: unknown }).format === 1
    ? { message: 'Use format 2 and replace garment with an outfit list.' }
    : undefined

/** What a recipe check says about one finding. */
function recipeWords(issue: z.core.$ZodIssue, file: unknown): Explanation | Explanation[] {
  const old = withoutOutfit(issue, file)
  if (old) return { ...old, fix: '' }
  const { path } = issue
  const say = (message: string, fix = '', at = path) => ({
    path: at,
    message: `"${at.join('.') || 'recipe'}" ${message}`,
    fix,
  })
  if (issue.code === 'unrecognized_keys')
    return issue.keys.map((key) => say('is an unknown field.', 'Remove it.', [...path, key]))
  if (path.length === 1 && path[0] === 'outfit' && issue.code === 'invalid_type')
    return say('needs a garment list or an outfit id.', 'Use [] for a bare figure.')
  if (issue.input === undefined && issue.code !== 'custom') return say('is missing.', 'Add it.')
  switch (issue.code) {
    case 'invalid_union':
      if (path[0] === 'colours') return say('must be custom, resurrect64 or a palette file.')
      if (path[0] === 'outfit') return say('needs a spine landmark or a share from 0 to 1.')
      return say('must be source or a colour written as #rrggbb.')
    case 'too_small':
    case 'too_big': {
      const small = issue.code === 'too_small'
      const bound = small ? issue.minimum : issue.maximum
      const words = issue.inclusive ? (small ? 'at least' : 'at most') : small ? 'more than' : 'less than'
      return say(issue.origin === 'array' ? `needs ${words} ${bound} items.` : `must be ${words} ${bound}.`)
    }
    case 'invalid_value':
      return say('must be ' + issue.values.join(' or ') + '.')
    case 'invalid_type':
      return say(`needs a value of type ${issue.expected}.`)
    default:
      return say(issue.message)
  }
}

export async function validateRecipe(
  kind: (value: unknown) => Promise<ContentKind<Appearance>>,
  input: unknown,
  file: string,
  project: FolderFiles,
): Promise<Validation> {
  const parsed = typeof input === 'string' ? parseJson(input) : { ok: true as const, value: input, lineOf: () => 1 }
  if (!parsed.ok)
    return {
      ok: false,
      problems: [{ file, path: [], line: parsed.line, message: parsed.message, fix: 'Check the JSON here.' }],
    }
  const value = parsed.value
  const parts: Record<string, unknown> = {}
  // oxlint-disable no-await-in-loop -- report the first missing reference in recipe order.
  for (const field of ['outfit', 'hair'] as const) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, field)) continue
    const name: unknown = Reflect.get(value, field)
    if (typeof name !== 'string') continue
    try {
      if (field === 'outfit') parts.outfit = (await listed(project, outfit, name)).garments
      else {
        const { format: _format, kind: _kind, uid: _uid, ...hair } = await listed(project, hairKind, name)
        parts.hair = hair
      }
    } catch {
      const path = [field]
      return {
        ok: false,
        problems: [
          {
            file,
            path,
            line: parsed.lineOf(path),
            message: 'Cannot read ' + field + '3D "' + name + '".',
            fix: 'Check its id, file and listing in automata.json.',
          },
        ],
      }
    }
  }
  // oxlint-enable no-await-in-loop
  const recipe = value && typeof value === 'object' && !Array.isArray(value) ? { ...value, ...parts } : value
  return readRecipe(await kind(recipe), recipe, file, parsed.lineOf)
}

export function readRecipe(
  kind: ContentKind<Appearance>,
  recipe: unknown,
  file: string,
  lineOf: (path: Path) => number,
): Validation {
  const read = readContent({ ...kind, explain: recipeWords }, recipe, { file })
  if (read.ok) return read
  return {
    ok: false,
    problems: read.problems.map((found) => Object.assign(found, { line: lineOf(found.path) })),
  }
}
