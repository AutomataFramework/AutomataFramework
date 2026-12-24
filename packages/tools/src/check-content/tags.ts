import { type Manifest, type Problem, builtInTags, closestNames, parseJson } from '@automataframework/core'

/** A tag in `overrides` that nothing applies, so its settings would never hold. */
export function tagProblems(text: string, { overrides = {} }: Manifest): Problem[] {
  const parsed = parseJson(text)
  return Object.keys(overrides)
    .filter((tag) => !builtInTags.some((known) => known === tag))
    .map((tag) => ({
      file: 'public/automata.json',
      line: parsed.ok ? parsed.lineOf(['overrides', tag]) : 1,
      message: `"${tag}" is not a tag.` + closestNames(tag, builtInTags),
      fix: `Use one of: ${builtInTags.join(', ')}.`,
    }))
}
