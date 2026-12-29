import { describeZodIssue, type Path } from '@automataframework/core'
import type { core } from 'zod'

const written = (issue: core.$ZodIssue) => issue.message
const schemaWords = {
  too_small: written,
  too_big: written,
  invalid_type: written,
  invalid_value: written,
  invalid_union: written,
  invalid_key: written,
  unrecognized_keys: written,
}

/** Keep the schema's original text for commands and manifests, and the location for checks with their own instructions. */
export function issuesToProblems(file: string, issues: readonly core.$ZodIssue[], lineOf: (path: Path) => number) {
  return issues.map((issue) => {
    const path = issue.path.filter((part) => typeof part !== 'symbol')
    return {
      file,
      line: lineOf(path),
      path,
      message: describeZodIssue(issue, schemaWords),
      keys: issue.code === 'unrecognized_keys' ? issue.keys : undefined,
    }
  })
}
