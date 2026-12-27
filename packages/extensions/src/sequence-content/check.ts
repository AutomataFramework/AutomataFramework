import { skippableTalks } from '../talk/reachable.ts'
import { closeName, type Extension } from '@automataframework/core'
import { parameter, values } from '../lib/check.ts'
import { fileIssues, type FileIssue } from '../lib/file-issues.ts'
import type { DialogueFile } from '../talk/schema.ts'
import type { PathsFile } from '../paths/schema.ts'
import { messageCheck } from '../talk/story-check.ts'
import {
  problemsIn,
  leaves,
  sequenceKind,
  type SequenceFile,
  type Sequence,
  readSequence,
} from './sequence-actions-schema.ts'

type About = { dialogue?: readonly DialogueFile[]; paths?: readonly PathsFile[]; items?: readonly string[] }
function suggest(id: string, options: readonly string[]) {
  const match = closeName(id, options)
  return match ? ` Did you mean "${match}"?` : ''
}
function references(file: Sequence, about: About, itemsListed = true) {
  const issues: FileIssue[] = []
  const paths = about.paths?.find((row) => row.id === file.paths)
  if (file.paths && !paths)
    issues.push({
      path: ['paths'],
      message: `No paths file is named "${file.paths}".`,
      fix: 'Use a listed paths file.',
    })
  const places = (paths?.graph?.places ?? paths?.places ?? []).map((row) => row.id)
  for (const { step, path } of leaves(file)) {
    const issue = (key: string, message: string, fix: string) => issues.push({ path: [...path, key], message, fix })
    if (step.type === 'move' && paths && !places.includes(step.to))
      issue(
        'to',
        `The step moves "${step.who}" to "${step.to}", which the paths file "${file.paths}" does not have.`,
        `Use a place of "${file.paths}".` + suggest(step.to, places),
      )
    if (step.type === 'give' && !itemsListed)
      issue('type', '"items.give" needs the "items" extension.', 'Add "items" to "extensions" in automata.json.')
    else if (step.type === 'give' && !about.items?.includes(step.item))
      issue(
        'item',
        `The step gives "${step.item}", which no items file has.`,
        "Use an item's id." + suggest(step.item, about.items ?? []),
      )
    if (step.type !== 'say' || !step.card) continue
    const dialogue = about.dialogue?.find((row) => row.id === step.talk)
    if (!dialogue) issue('talk', `No dialogue file is named "${step.talk}".`, 'Use a listed dialogue file.')
    else if (!dialogue.cards.some((card) => card.id === step.card))
      issue(
        'card',
        `The step says the card "${step.card}" of "${step.talk}", which that file does not have.`,
        `Use the id of a card in "${step.talk}".`,
      )
  }
  return issues
}
/**
 * Checks sequences and their references for problems.
 * @param files - Sequence definitions.
 * @param about - Context for checking steps and links.
 */
export function sequenceProblems(files: readonly SequenceFile[], about: About): string[] {
  const issues = files.flatMap((file) => fileIssues(sequenceKind, file))
  if (issues.length) return issues.map((issue) => issue.message)
  const parsed = files.map(readSequence)
  const lookup = (name: string) => parsed.find((file) => file.id === name)
  return parsed.flatMap((file) =>
    [...problemsIn(file, lookup), ...references(file, about)].map((issue) => issue.message),
  )
}
export const check: NonNullable<Extension['check']> = {
  warnings(files, warn) {
    skippableTalks(values<SequenceFile>(files, 'sequence').map(readSequence), values(files, 'dialogue'), warn)
  },
  files(files, manifest) {
    const about: About = {
      dialogue: values(files, 'dialogue'),
      paths: values(files, 'paths'),
      items: values<{ items: { id: string }[] }>(files, 'items').flatMap((pack) => pack.items.map((item) => item.id)),
    }
    return files.flatMap((file) =>
      file.kind === 'sequence'
        ? references(
            readSequence(file.value as SequenceFile),
            about,
            manifest.extensions?.includes('items') ?? false,
          ).map(({ path, message, fix }) => ({ path, message, fix, file: file.path }))
        : [],
    )
  },
  action(name, params, files) {
    if (name === 'sequences.start' && !values<SequenceFile>(files, 'sequence').some((file) => file.id === params.id))
      return parameter('id', `No sequence is named "${params.id}".`, 'Use a listed sequence id.')
    return []
  },
  *customActions(file) {
    if (file.kind !== 'sequence') return
    for (const { step, path } of leaves(readSequence(file.value as SequenceFile))) {
      if (step.type === 'call') yield { path, action: step }
      if (step.type === 'run')
        for (const [index, action] of step.then.entries())
          if (action.type === 'custom') yield { path: [...path, 'then', index], action }
    }
    for (const [index, trigger] of ((file.value as Sequence).triggers ?? []).entries())
      for (const [at, action] of trigger.then.entries())
        if (action.type === 'custom') yield { path: ['triggers', index, 'then', at], action }
  },
  messages(file, written, language) {
    if (file.kind !== 'sequence') return []
    const { problems, checkWord } = messageCheck(file.path, written, language)
    for (const { step, path } of leaves(readSequence(file.value as SequenceFile))) {
      if (step.type !== 'say') continue
      if (step.words) checkWord([...path, 'words'], step.words)
      if (step.speaker) checkWord([...path, 'speaker'], step.speaker, true)
    }
    return problems
  },
}
