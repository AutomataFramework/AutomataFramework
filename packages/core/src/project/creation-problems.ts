import { clamp } from '../numbers/numbers.ts'
import { z } from 'zod'
import type { ContentKind } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import type { Json } from '../lib/json.ts'

function sample(shape: boolean | z.core.JSONSchema.JSONSchema, depth = 0): unknown {
  if (typeof shape === 'boolean' || depth > 8) return null
  const choice = shape.examples?.[0] ?? shape.const ?? shape.enum?.[0] ?? shape.default
  if (choice !== undefined) return choice
  const alternative = shape.anyOf?.[0] ?? shape.oneOf?.[0]
  if (alternative) return sample(alternative, depth + 1)
  if (shape.type === 'object')
    return Object.fromEntries(
      (shape.required ?? []).map((key) => [key, sample(shape.properties?.[key] ?? {}, depth + 1)]),
    )
  if (shape.type === 'array') {
    if (shape.prefixItems) return shape.prefixItems.map((item) => sample(item, depth + 1))
    const item = shape.items
    return Array.from({ length: Math.min(shape.minItems ?? 0, 10) }, (_, index) => {
      const value = sample(Array.isArray(item) ? (item[index] ?? {}) : (item ?? {}), depth + 1)
      if (index && value && typeof value === 'object' && 'id' in value)
        return { ...value, id: String(value.id) + '-' + (index + 1) }
      return value
    })
  }
  if (shape.type === 'boolean') return true
  if (shape.type === 'number' || shape.type === 'integer')
    return clamp(
      1,
      typeof shape.exclusiveMinimum === 'number' ? shape.exclusiveMinimum + 1 : (shape.minimum ?? -Infinity),
      typeof shape.exclusiveMaximum === 'number' ? shape.exclusiveMaximum - 1 : (shape.maximum ?? Infinity),
    )
  if (shape.pattern?.includes('#')) return '#ffffff'
  return 'example'
}

export function creationProblems(
  kind: ContentKind,
  file: string,
  id: string,
  values: Record<string, Json>,
  issues: readonly z.core.$ZodIssue[],
): ContentProblem[] {
  const example: Record<string, unknown> = { ...values }
  const shape = z.toJSONSchema(kind.schema, { io: 'input', unrepresentable: 'any', cycles: 'ref' })
  for (const issue of issues) {
    const key = issue.path[0]
    if (typeof key === 'string') example[key] = sample(shape.properties?.[key] ?? {})
  }
  const fix = `Try automata create ${kind.name} ${id} --values '${JSON.stringify(example)}'`
  return issues.map((issue) => ({
    file,
    path: issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key)),
    message: (issue.path.join('.') || kind.name) + ': ' + issue.message,
    fix,
  }))
}
