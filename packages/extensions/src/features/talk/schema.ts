import { ruleAction, ruleCondition, closeName, type Path } from '@automataframework/core'
import { z } from 'zod'
import { fileIssues } from '../../lib/file-issues.ts'
import { id } from '../../lib/tab.ts'

const name = z.string().min(1)
const when = z.array(ruleCondition).optional()
const effects = z.array(ruleAction).optional()
export const actions = {
  'talk.start': z.strictObject({ about: id }),
  'talk.open': z.strictObject({ file: id, card: id }),
  'talk.next': z.strictObject({}),
  'talk.choose': z.strictObject({ index: z.int().nonnegative().describe('a zero-based choice index') }),
  'talk.say': z.strictObject({ speaker: name.optional(), words: name, ticks: z.int().positive().optional() }),
}
const choice = z.strictObject({
  words: z
    .string()
    .default('')
    .superRefine((words, check) => {
      if (words) return
      check.addIssue({
        code: 'custom',
        message: 'A choice has no words.',
        params: { sentence: true, fix: 'Give the choice a "words" message.' },
      })
    }),
  when,
  // oxlint-disable-next-line no-thenable -- rule action list
  then: effects,
  goto: id.optional(),
})
const line = z.strictObject({
  speaker: name.optional(),
  words: name,
  // oxlint-disable-next-line no-thenable -- rule action list
  then: effects,
  choices: z.array(choice).optional(),
})
const card = z.strictObject({
  id,
  about: id.optional(),
  opens: z.literal('auto').optional(),
  when,
  priority: z.number().optional(),
  lines: z.array(line).min(1),
  goto: id.optional(),
})
export type Card = z.infer<typeof card>

export const dialogueSchema = z
  .strictObject({ format: z.literal(1), id, kind: z.literal('dialogue'), cards: z.array(card).min(1) })
  .superRefine(({ cards }, check) => {
    const issue = (path: Path, message: string, fix: string) =>
      check.addIssue({ code: 'custom', path, message, params: { sentence: true, fix } })
    const ids = new Set(cards.map((row) => row.id))
    const exits = new Map<string, Set<string | undefined>>()
    for (const [index, row] of cards.entries()) {
      const path = ['cards', index]
      if (exits.has(row.id))
        issue([...path, 'id'], `The card "${row.id}" is in this file twice.`, 'Give each card its own id.')
      if (row.about && row.opens)
        issue(
          [...path, 'opens'],
          `The card "${row.id}" has both "about" and "opens".`,
          'Keep one. A card opens by Use on a thing, or by itself.',
        )
      const targets = new Set<string | undefined>()
      exits.set(row.id, targets)
      function link(target: string | undefined, at: Path) {
        if (!target || ids.has(target)) return
        const close = closeName(target, [...ids])
        issue(
          [...at, 'goto'],
          `"goto" names the card "${target}", which this file does not have.`,
          'Use the id of a card in this file.' + (close ? ` Did you mean "${close}"?` : ''),
        )
      }
      link(row.goto, path)
      let continues = true
      for (const [position, item] of row.lines.entries()) {
        if (!item.choices) continue
        const at = [...path, 'lines', position, 'choices']
        const count = item.choices.length
        if (count < 2 || count > 4)
          issue(
            at,
            `The line has ${count} choice${count === 1 ? '' : 's'}.`,
            'Give it 2 to 4 choices, or take "choices" out and let Next go on.',
          )
        for (const [number, option] of item.choices.entries()) {
          link(option.goto, [...at, number])
          if (continues && option.goto) targets.add(option.goto)
        }
        if (item.choices.every((option) => option.goto)) continues = false
      }
      if (continues) targets.add(row.goto)
    }
    if (check.issues.length) return
    // Remove every card with a route to an ending, including a choice that continues to the next line.
    let previous
    do {
      previous = exits.size
      for (const [key, targets] of exits)
        if ([...targets].some((target) => !target || !exits.has(target))) exits.delete(key)
    } while (previous !== exits.size)
    const trapped = [...exits.keys()]
    if (trapped.length) {
      const names = trapped.map((key) => '"' + key + '"')
      const reason =
        names.length === 1
          ? `The card ${names[0]} leads only to itself`
          : `The cards ${names.slice(0, -1).join(', ')} and ${names.at(-1)} lead only to each other`
      issue(
        ['cards', cards.findIndex((row) => row.id === trapped[0]), 'id'],
        reason + ', so this talk can never end.',
        'Take "goto" off one of them, or give one a choice with no "goto".',
      )
    }
  })
export type DialogueFile = z.infer<typeof dialogueSchema>
export function talkProblems(files: readonly DialogueFile[]): string[] {
  return files.flatMap((file) => fileIssues(dialogueSchema, file).map((issue) => issue.message))
}
