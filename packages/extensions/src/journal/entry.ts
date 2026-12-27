import { journalTabSchema, selectProblems } from './select.ts'
export { journalTabSchema, selectProblems } from './select.ts'
import {
  type Simulation,
  closeName,
  envelope,
  field,
  flagOf,
  notice,
  setFlag,
  uniqueIds,
  type Extension,
  type RuleManager,
  type RuleMemory,
} from '@automataframework/core'
import { z } from 'zod'
import { id } from '../lib/tab.ts'
import { parameter, values } from '../lib/check.ts'
import { messageCheck } from '../talk/story-check.ts'

const word = z.string().min(1)
const ownName = field(word, { label: 'Name', control: 'words' })
const ownId = field(id, { label: 'Id' })
/** Validates discoverable journal entries. */
export const foundSchema = z
  .strictObject({
    ...envelope('found', 1, id),
    groups: z.array(z.strictObject({ id: ownId, label: ownName })).superRefine(uniqueIds),
    counts: field(z.boolean().optional(), { label: 'Shows how many are found' }),
    things: z
      .array(
        z.strictObject({
          id: ownId,
          group: field(id, { label: 'Group' }),
          name: ownName,
          says: field(word.optional(), { label: 'Explanation', control: 'words' }),
          icon: field(word, { label: 'Picture' }),
        }),
      )
      .superRefine(uniqueIds),
  })
  .superRefine(({ groups, things }, check) => {
    const ids = groups.map((group) => group.id)
    for (const [index, thing] of things.entries()) {
      if (ids.includes(thing.group)) continue
      const near = closeName(thing.group, ids)
      check.addIssue({
        code: 'custom',
        path: ['things', index, 'group'],
        message: `The thing "${thing.id}" is in the group "${thing.group}", which this file does not list.`,
        params: { sentence: true, fix: 'Use one of its groups.' + (near ? ` Did you mean "${near}"?` : '') },
      })
    }
  })
/** Lists discoveries that can appear in the journal. */
export type FoundFile = z.infer<typeof foundSchema>
/** Describes a discoverable journal entry. */
export type FoundThing = FoundFile['things'][number]
const key = (file: FoundFile, thingId: string) => `found.${file.id}.${thingId}`
/**
 * Records a discovery in the journal.
 * @param simulation - Simulation that owns the state.
 * @param file - Journal definitions.
 * @param memory - Rule memory for the current run.
 * @param thingId - Entry to discover.
 * @param player - Player making the discovery.
 */
export function findThing(
  simulation: Simulation,
  file: FoundFile,
  memory: RuleMemory,
  thingId: string,
  player?: number,
): boolean {
  const thing = file.things.find((one) => one.id === thingId)
  if (!thing || flagOf(memory, key(file, thingId))) return false
  setFlag(memory, key(file, thingId), true)
  notice(simulation, 'foundNotice', { icon: thing.icon, fills: { name: thing.name }, player })
  return true
}
/**
 * Lists the journal entries already discovered.
 * @param file - Journal definitions.
 * @param memory - Rule memory for the current run.
 */
export function foundThings(file: FoundFile, memory: RuleMemory): FoundThing[] {
  return file.things.filter((thing) => flagOf(memory, key(file, thing.id)))
}
/**
 * Counts discovered journal entries.
 * @param file - Journal definitions.
 * @param memory - Rule memory for the current run.
 */
export function foundCount(file: FoundFile, memory: RuleMemory) {
  return { found: foundThings(file, memory).length, total: file.things.length }
}
const find = z.strictObject({ found: id, id })
/**
 * Registers actions for discovering journal entries.
 * @param manager - Rule manager receiving the actions.
 * @param files - Journal resources.
 */
export function registerJournalActions<Subject>(manager: RuleManager<Subject>, files: readonly FoundFile[]): void {
  manager.registerAction(
    'journal.find',
    (event, params) => {
      const file = files.find((one) => one.id === params.found)
      if (file) findThing(event.simulation, file, event.memory, String(params.id), event.player)
    },
    find,
  )
}
/** Adds journal discoveries and their rule facts. */
export const journal: Extension = {
  name: 'journal',
  prefixes: ['journal.'],
  facts: ['found.'],
  kinds: { found: foundSchema },
  actions: { 'journal.find': find },
  tabs: { journal: journalTabSchema },
  check: {
    files: selectProblems,
    action(name, params, files) {
      if (name !== 'journal.find') return []
      const file = values<FoundFile>(files, 'found').find((one) => one.id === params.found)
      if (!file) return parameter('found', `No found file is named "${params.found}".`, 'Use a listed found file.')
      return file.things.some((one) => one.id === params.id)
        ? []
        : parameter('id', `"${file.id}" has no thing named "${params.id}".`, 'Use a thing from this file.')
    },
    messages(file, written, language) {
      const { problems, checkWord } = messageCheck(file.path, written, language)
      if (file.kind === 'found') {
        const { groups, things } = file.value as FoundFile
        groups.forEach((group, index) => checkWord(['groups', index, 'label'], group.label))
        things.forEach((thing, index) => {
          checkWord(['things', index, 'name'], thing.name)
          if (thing.says) checkWord(['things', index, 'says'], thing.says)
        })
      }
      return problems
    },
  },
}
