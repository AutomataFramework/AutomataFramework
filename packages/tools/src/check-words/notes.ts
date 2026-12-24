import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Problem, closeName, messageNotes, parseJson, readContent } from '@automataframework/core'
import { type MessageFile, fileOf } from './message-files.ts'

/**
 * Mistakes in the notes for translators. `texts` holds the name of every text that a language file has. It is left out
 * while a language file cannot be read, because then nobody can say which notes are unused.
 */
export function noteProblems(cwd: string, notes: readonly MessageFile[], texts?: ReadonlySet<string>): Problem[] {
  return notes.flatMap(({ area, name }): Problem[] => {
    const file = fileOf(area, name)
    const parsed = parseJson(readFileSync(join(cwd, file), 'utf8'))
    if (!parsed.ok) {
      const { line } = parsed
      return [{ file, line, message: 'The notes are not plain JSON.', fix: `Look for a mistake near line ${line}.` }]
    }
    const { value, lineOf } = parsed
    const read = readContent(messageNotes, value, { file })
    if (!read.ok) return read.problems.map(({ path, message, fix }) => ({ file, line: lineOf(path), message, fix }))
    const problems: Problem[] = []
    const id = area ? `${area}/${name}` : name
    if (read.value.id !== id)
      problems.push({
        file,
        line: lineOf(['id']),
        message: `The id "${read.value.id}" does not say where the notes are.`,
        fix: `Make it "${id}".`,
      })
    if (!texts) return problems
    for (const text of Object.keys(read.value.texts)) {
      if (texts.has(text)) continue
      const close = closeName(text, [...texts])
      problems.push({
        file,
        line: lineOf(['texts', text]),
        message: `The note "${text}" is unused, because no language has a text with that name.`,
        fix: close ? `Did you mean "${close}"?` : 'Take the note out, or add the text to the language files.',
      })
    }
    return problems
  })
}
