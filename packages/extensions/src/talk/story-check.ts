import type { PlacedProblem, Path } from '@automataframework/core'
import type { z } from 'zod'

export function uniqueIds(rows: { id: string }[], check: z.RefinementCtx) {
  const seen = new Set<string>()
  for (const [index, row] of rows.entries()) {
    if (seen.has(row.id))
      check.addIssue({
        code: 'custom',
        path: [index, 'id'],
        message: `The id "${row.id}" is in this list twice.`,
        params: { sentence: true, fix: 'Give each entry its own id.' },
      })
    seen.add(row.id)
  }
}

export function messageCheck(file: string, written: ReadonlySet<string>, language: string) {
  const problems: PlacedProblem[] = []
  function checkWord(path: Path, word: string, speaker = false) {
    if (written.has(word)) return
    problems.push({
      file,
      path,
      message: `The ${speaker ? 'speaker' : 'message'} "${word}" is not in the game's messages.`,
      fix: speaker
        ? `Add the speaker's name to messages/${language}.json.`
        : `Add it to messages/${language}.json, or use a message that is there.`,
    })
  }
  return { problems, checkWord }
}
