import type { ExportTarget } from '../lib/tool-module.ts'
import type { ExportSettings } from '../lib/export-settings.ts'
import { type Manifest, type Problem, builtInTags, closestNames, parseJson } from '@automataframework/core'

/** A tag in `overrides` that nothing applies, so its settings would never hold. */
export function tagProblems(
  text: string,
  { overrides = {} }: Manifest,
  targets: readonly ExportTarget[],
  settings?: ExportSettings,
): Problem[] {
  const known = [
    ...new Set<string>([
      ...builtInTags,
      ...targets.flatMap((target) => [target.id, ...target.tags]),
      ...Object.values(settings?.targets ?? {}).flatMap((entry) => entry.tags ?? []),
    ]),
  ]
  const parsed = parseJson(text)
  return Object.keys(overrides)
    .filter((tag) => !known.includes(tag))
    .map((tag) => ({
      file: 'public/automata.json',
      line: parsed.ok ? parsed.lineOf(['overrides', tag]) : 1,
      message: `"${tag}" is not a tag.` + closestNames(tag, known),
      fix: `Use one of: ${known.join(', ')}.`,
    }))
}
