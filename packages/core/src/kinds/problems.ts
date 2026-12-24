import type { Problem } from '../lib/result.ts'

/** A key, an item found by id, or an index into a fixed-length tuple such as a vector. */
export type ContentStep = string | { readonly id: string } | number
export type ContentPath = readonly ContentStep[]
/** One mistake in a content file, by the place in its data. An empty path means the whole file. */
export type ContentProblem = { file: string; path: ContentPath; message: string; fix: string }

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
