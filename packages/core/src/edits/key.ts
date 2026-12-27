import type { ContentProblem } from '../kinds/problems.ts'
import { type Result, fail, ok } from '../lib/result.ts'

function mistakeIn(text: string): string | undefined {
  if (text.includes('\\')) return 'has a backslash'
  if (text.startsWith('/')) return 'starts with a slash'
  if (text.startsWith('public/')) return 'starts with "public/"'
  const parts = text.split('/')
  if (parts.includes('')) return 'has an empty part'
  if (parts.some((part) => part === '.' || part === '..')) return 'has a part that is "." or ".."'
  return undefined
}

/**
 * The one name of a content file: its path from the content root, with `/`. It gives the key back, or what is wrong
 * with it. Every edit goes through here, so none can reach a file outside the project.
 * @param text - Resource path to check.
 */
export function contentKey(text: string): Result<string, ContentProblem> {
  const mistake = mistakeIn(text)
  if (!mistake) return ok(text)
  const fix = 'Write its path from the content folder with "/", such as content/yard.json.'
  return fail([{ file: text, path: [], message: `The key "${text}" ${mistake}.`, fix }])
}
