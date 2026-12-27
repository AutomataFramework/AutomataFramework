import { type Controls, type Extension, closeName, envelope, field, uniqueIds } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'
import { parameter, values } from '../lib/check.ts'
import { fileIssues, type FileIssue } from '../lib/file-issues.ts'
import { messageCheck } from '../talk/story-check.ts'

/** Validates gameplay tips. */
export const tipsSchema = z.strictObject({
  ...envelope('tips', 1, id),
  tips: z
    .array(
      z.strictObject({
        id: field(id, { label: 'Id' }),
        words: field(z.string().min(1), { label: 'Words', control: 'words' }),
        action: field(id.optional(), { label: 'Action' }),
      }),
    )
    .superRefine(uniqueIds),
})
/** Stores tip messages and their display settings. */
export type TipsFile = z.infer<typeof tipsSchema>
/** Describes one hint available to the player. */
export type Tip = TipsFile['tips'][number]
/** Lists actions and messages available to tips. */
export type TipChecks = { actions: readonly string[]; messages?: ReadonlyMap<string, string> }
function issues(file: TipsFile, about: Partial<TipChecks>) {
  const problems: FileIssue[] = []
  for (const [index, tip] of file.tips.entries()) {
    if (!tip.action) continue
    if (about.actions && !about.actions.includes(tip.action)) {
      const near = closeName(tip.action, about.actions)
      problems.push({
        path: ['tips', index, 'action'],
        message: `The tip "${tip.id}" names the action "${tip.action}", which the controls file does not have.`,
        fix: "Use an action's id." + (near ? ` Did you mean "${near}"?` : ''),
      })
    }
    const text = about.messages?.get(tip.words)
    if (text !== undefined && !text.includes('{button}'))
      problems.push({
        path: ['tips', index, 'words'],
        message: "The tip's words have no {button}, but it names an action.",
        fix: 'Put {button} where the button belongs, or take "action" out.',
      })
  }
  return problems
}
/**
 * Checks tips against known actions and messages.
 * @param files - Tip files to inspect.
 * @param about - Available actions and messages.
 */
export function tipProblems(files: readonly TipsFile[], about: Partial<TipChecks>): string[] {
  return files.flatMap((file) => {
    const invalid = fileIssues(tipsSchema, file)
    return (invalid.length ? invalid : issues(file, about)).map((issue) => issue.message)
  })
}
const inFile =
  (file: string) =>
  ({ path, message, fix }: FileIssue) => ({ file, path, message, fix })
export const check: NonNullable<Extension['check']> = {
  files(files) {
    const actions = values<Controls>(files, 'controls').flatMap((file) => file.actions.map((action) => action.id))
    return files.flatMap((file) =>
      file.kind === 'tips' ? issues(file.value as TipsFile, { actions }).map(inFile(file.path)) : [],
    )
  },
  messages(file, written, language, messages) {
    if (file.kind !== 'tips') return []
    const { problems, checkWord } = messageCheck(file.path, written, language)
    const tips = file.value as TipsFile
    tips.tips.forEach((tip, index) => checkWord(['tips', index, 'words'], tip.words))
    return problems.concat(issues(tips, messages ? { messages } : {}).map(inFile(file.path)))
  },
  action(name, params, files) {
    if (name !== 'tips.show') return []
    const file = values<TipsFile>(files, 'tips').find((one) => one.id === params.tips)
    if (!file) return parameter('tips', `No tips file is named "${params.tips}".`, 'Use a listed tips file.')
    return file.tips.some((one) => one.id === params.id)
      ? []
      : parameter('id', `"${file.id}" has no tip named "${params.id}".`, 'Use a tip from this file.')
  },
}
