import {
  type Path,
  contentValue,
  actionList,
  changeEach,
  changeFields,
  closeName,
  conditionList,
  envelope,
  field,
  kind,
  nameActions,
  nameConditions,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { fileIssues } from '../lib/file-issues.ts'
import { id } from '../lib/tab.ts'

const name = z.string().min(1)
const when = field(conditionList.optional(), { label: 'When', control: 'conditions' })
const effects = field(actionList.optional(), { label: 'Then', control: 'actions' })
const goto = field(id.optional(), { label: 'Go to card' })
export const actions = {
  'talk.start': z.strictObject({ about: id }),
  'talk.open': z.strictObject({ file: id, card: id }),
  'talk.next': z.strictObject({}),
  'talk.choose': z.strictObject({ index: z.int().nonnegative().describe('a zero-based choice index') }),
  'talk.say': z.strictObject({ speaker: name.optional(), words: name, ticks: z.int().positive().optional() }),
}
const choice = z.strictObject({
  id: recordId,
  words: field(name, { label: 'Words', control: 'words' }),
  when,
  // oxlint-disable-next-line no-thenable -- rule action list
  then: effects,
  goto,
})
const line = z.strictObject({
  id: recordId,
  speaker: field(name.optional(), { label: 'Speaker', control: 'words' }),
  words: field(name, { label: 'Words', control: 'words' }),
  // oxlint-disable-next-line no-thenable -- rule action list
  then: effects,
  choices: z.array(choice).superRefine(uniqueIds).optional(),
})
const card = z.strictObject({
  id: field(id, { label: 'Id' }),
  about: field(id.optional(), { label: 'About' }),
  opens: field(z.literal('auto').optional(), { label: 'Opens by itself' }),
  when,
  priority: field(z.number().optional(), { label: 'Priority', unitless: 'A place in a row' }),
  lines: z.array(line).min(1).superRefine(uniqueIds),
  goto,
})
/** A card as code may write it, with or without the ids of its lines. */
export type Card = z.input<typeof card>

function dialogueShape(allowCycles: boolean) {
  return z
    .strictObject({ ...envelope('dialogue', 2, id), cards: z.array(card).min(1) })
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
      if (check.issues.length || allowCycles) return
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
}
/** Validates dialogue cards and choices. */
export const dialogueSchema = dialogueShape(true)
const standalone = dialogueShape(false)
export function endingIssues(file: DialogueFile) {
  return fileIssues(standalone, contentValue(dialogueKind, file))
}
// oxlint-disable-next-line no-thenable -- rule action list
const nameParts = changeFields({ when: nameConditions, then: nameActions })
const nameChoices = changeFields({ choices: withIds('choice', nameParts) })
const nameLines = withIds('line', (one) => nameChoices(nameParts(one)))
const nameCard = changeFields({ when: nameConditions, lines: nameLines })
/** Registers dialogue files as content. */
export const dialogueKind = kind({
  name: 'dialogue',
  format: 2,
  path: 'content/{id}.json',
  schema: dialogueSchema,
  upgrades: { 1: changeFields({ cards: changeEach(nameCard) }) },
  explain: ({ path }) =>
    path.at(-3) === 'choices' && path.at(-1) === 'words'
      ? { message: 'A choice has no words.', fix: 'Give the choice a "words" message.' }
      : undefined,
})
/** Describes a conversation and its branching cards. */
export type DialogueFile = z.input<typeof dialogueSchema>
/**
 * Reports invalid dialogues and problems reaching their endings.
 * @param files - Conversations to inspect.
 * @param skippable - Dialogue IDs exempt from ending checks.
 */
export function talkProblems(files: readonly DialogueFile[], skippable: ReadonlySet<string> = new Set()): string[] {
  return files.flatMap((file) => {
    const issues = fileIssues(dialogueKind, file)
    if (!issues.length && !skippable.has(file.id)) issues.push(...endingIssues(file))
    return issues.map((issue) => issue.message)
  })
}
