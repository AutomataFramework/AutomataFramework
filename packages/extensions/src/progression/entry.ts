import {
  closeName,
  envelope,
  field,
  qualityOf,
  setQuality,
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
/** Validates difficulty levels and their default. */
export const difficultySchema = z
  .strictObject({
    ...envelope('difficulty', 1, id),
    default: field(id, { label: 'First level' }),
    levels: z
      .array(
        z.strictObject({
          id: field(id, { label: 'Id' }),
          name: field(word, { label: 'Name', control: 'words' }),
          says: field(word.optional(), { label: 'Explanation', control: 'words' }),
        }),
      )
      .superRefine(uniqueIds),
  })
  .superRefine((file, check) => {
    const ids = file.levels.map((level) => level.id)
    if (ids.length < 2)
      check.addIssue({
        code: 'custom',
        path: ['levels'],
        message: 'A difficulty file needs at least 2 levels.',
        params: { sentence: true, fix: 'List 2 or more, from the easiest.' },
      })
    else if (!ids.includes(file.default)) {
      const near = closeName(file.default, ids) ?? (ids.length % 2 ? ids[Math.floor(ids.length / 2)] : undefined)
      check.addIssue({
        code: 'custom',
        path: ['default'],
        message: `"default" names the level "${file.default}", which this file does not have.`,
        params: { sentence: true, fix: 'Use one of its levels.' + (near ? ` Did you mean "${near}"?` : '') },
      })
    }
  })
  .meta({
    examples: [
      {
        kind: 'difficulty',
        format: 1,
        id: 'challenge',
        default: 'easy',
        levels: [
          { id: 'easy', name: 'Easy' },
          { id: 'hard', name: 'Hard' },
        ],
      },
    ],
  })
/** Defines available difficulty choices. */
export type DifficultyFile = z.infer<typeof difficultySchema>
const position = (file: DifficultyFile, levelId: string) => file.levels.findIndex((level) => level.id === levelId)
/**
 * Resolves the selected difficulty with a fallback to the default.
 * @param file - Difficulty definitions.
 * @param memory - Rule memory for the current run.
 */
export function difficultyOf(file: DifficultyFile, memory: RuleMemory): string {
  return file.levels[position(file, file.default) + Number(qualityOf(memory, 'difficulty'))]?.id ?? file.default
}
/**
 * Changes the selected difficulty.
 * @param file - Difficulty definitions.
 * @param memory - Rule memory for the current run.
 * @param level - Requested level ID.
 */
export function setDifficulty(file: DifficultyFile, memory: RuleMemory, level: string): boolean {
  const index = position(file, level)
  if (index < 0) return false
  setQuality(memory, 'difficulty', index - position(file, file.default))
  return true
}
const set = z.strictObject({ level: id })
/**
 * Registers difficulty selection actions.
 * @param manager - Rule manager receiving the actions.
 * @param file - Difficulty definitions.
 */
export function registerDifficultyActions<Subject>(manager: RuleManager<Subject>, file: DifficultyFile): void {
  manager.registerAction(
    'difficulty.set',
    (event, params) => setDifficulty(file, event.memory, String(params.level)),
    set,
    { player: true },
  )
}
/** Adds selectable difficulty levels. */
export const difficulty: Extension = {
  name: 'difficulty',
  prefixes: ['difficulty.'],
  facts: ['difficulty'],
  kinds: { difficulty: difficultySchema },
  actions: { 'difficulty.set': set },
  check: {
    action(name, params, files) {
      if (name !== 'difficulty.set') return []
      return values<DifficultyFile>(files, 'difficulty').some((file) =>
        file.levels.some((level) => level.id === params.level),
      )
        ? []
        : parameter('level', `No difficulty level is named "${params.level}".`, 'Use a listed difficulty level.')
    },
    messages(file, written, language) {
      if (file.kind !== 'difficulty') return []
      const { problems, checkWord } = messageCheck(file.path, written, language)
      for (const [index, level] of (file.value as DifficultyFile).levels.entries()) {
        checkWord(['levels', index, 'name'], level.name)
        if (level.says) checkWord(['levels', index, 'says'], level.says)
      }
      return problems
    },
  },
}
