import type { Json } from '@automataframework/core'
import { placeholder, type TemplateKey } from '../settings.ts'

type TemplateValues = Record<TemplateKey, string | number | undefined>

export { validateTemplate } from '../settings.ts'

export function expandTemplate(value: Record<string, Json>, vars: TemplateValues): Record<string, Json>
export function expandTemplate(value: Json, vars: TemplateValues): Json
export function expandTemplate(value: Json, vars: TemplateValues): Json {
  if (typeof value === 'string') return value.replace(placeholder, (_, key: TemplateKey) => String(vars[key] ?? ''))
  if (Array.isArray(value)) return value.map((item) => expandTemplate(item, vars))
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, expandTemplate(item, vars)]))
  return value
}
