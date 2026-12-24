import type { ContentPath } from '../fields/field.ts'
import type { Problem } from '../lib/result.ts'

/** One mistake in a content file, by the place in its data. An empty path means the whole file. */
export type ContentProblem = { file: string; path: ContentPath; message: string; fix: string; replacement?: string }

export const atLine = (
  { file, path, message, fix }: ContentProblem & { path: (string | number)[] },
  lineOf: (path: (string | number)[]) => number,
): Problem => ({ file, line: lineOf(path), message, fix })

export const problem = (file: string, line: number, message: string, fix: string): Problem => ({
  file,
  line,
  message,
  fix,
})
