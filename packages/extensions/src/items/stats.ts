import {
  type Simulation,
  notice,
  type RuleManager,
  type RuleMemory,
  envelope,
  field,
  flagOf,
  itemCountOf,
  qualityOf,
  setFlag,
} from '@automataframework/core'
import { z } from 'zod'
import { actions } from './stats-actions.ts'

const identifier = z.string().min(1)
const ownId = field(identifier, { label: 'Id' })
const count = z.strictObject({
  id: ownId,
  label: field(identifier, { label: 'Name', control: 'words' }),
  shows: field(identifier.optional(), { label: 'Where it is in the save' }),
  quality: field(identifier.optional(), { label: 'Quality' }),
  item: field(identifier.optional(), { label: 'Item' }),
})
const achievement = z.strictObject({
  id: ownId,
  name: field(identifier, { label: 'Name', control: 'words' }),
  says: field(identifier.optional(), { label: 'Explanation', control: 'words' }),
  icon: field(identifier.optional(), { label: 'Picture', reference: 'image' }),
  hidden: field(z.boolean().optional(), { label: 'Hidden until earned' }),
})
const stats = z.strictObject({
  ...envelope('stats', 1, identifier),
  counts: z.array(count),
  achievements: z.array(achievement),
})
/** Defines counters and achievements. */
export type StatsFile = z.infer<typeof stats>

/**
 * Reports invalid statistics and item references.
 * @param file - Statistics and achievement definitions.
 * @param items - Available item IDs.
 */
export function statsProblems(file: StatsFile, items?: ReadonlySet<string>) {
  const problems: { path: (string | number)[]; message: string; fix: string }[] = []
  const seen = new Set<string>()
  for (const list of ['counts', 'achievements'] as const) {
    for (const [index, entry] of file[list].entries()) {
      if (seen.has(entry.id))
        problems.push({
          path: [list, index, 'id'],
          message: `repeats "${entry.id}"`,
          fix: 'Give each count and achievement its own id.',
        })
      seen.add(entry.id)
    }
  }
  for (const [index, entry] of file.counts.entries()) {
    const sources = [entry.shows, entry.quality, entry.item].filter(Boolean)
    if (sources.length !== 1)
      problems.push({
        path: ['counts', index],
        message: 'needs one source',
        fix: 'Name exactly one of "shows", "quality" and "item".',
      })
    if (entry.item && items && !items.has(entry.item))
      problems.push({
        path: ['counts', index, 'item'],
        message: `names an unknown item "${entry.item}"`,
        fix: 'Use an item id from a listed items file.',
      })
  }
  return problems
}

/** Validates statistics and achievements. */
export const statsSchema = stats.superRefine((file, check) => {
  for (const { path, message, fix } of statsProblems(file))
    check.addIssue({ code: 'custom', path, message, params: { fix } })
})

/**
 * The shell resolves a shows path against the whole state.
 * @param file - Statistics and achievement definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Counter ID.
 */
export function statCount(file: StatsFile, memory: RuleMemory, id: string): number | null {
  const entry = file.counts.find((one) => one.id === id)
  if (entry?.item) return itemCountOf(memory, entry.item)
  if (!entry?.quality) return null
  const value = qualityOf(memory, entry.quality)
  return typeof value === 'number' ? value : null
}

/**
 * Checks whether an achievement has been earned.
 * @param file - Statistics and achievement definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Achievement ID.
 */
export function earned(file: StatsFile, memory: RuleMemory, id: string): boolean {
  return file.achievements.some((one) => one.id === id) && flagOf(memory, `achievement.${id}`)
}

/**
 * Awards an achievement and reports whether it was newly earned.
 * @param simulation - Simulation that owns the state.
 * @param file - Statistics and achievement definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Achievement ID.
 * @param player - Player receiving the award.
 */
export function earn(
  simulation: Simulation,
  file: StatsFile,
  memory: RuleMemory,
  id: string,
  player?: number,
): boolean {
  const entry = file.achievements.find((one) => one.id === id)
  const flag = `achievement.${id}`
  if (!entry || flagOf(memory, flag)) return false
  setFlag(memory, flag, true)
  notice(simulation, 'achievementEarned', { icon: entry.icon, fills: { name: entry.name }, player })
  return true
}

/**
 * Registers statistics and achievement actions.
 * @param manager - Rule manager receiving the actions.
 * @param file - Statistics and achievement definitions.
 * @param items - Available item IDs.
 */
export function registerStatActions<Subject>(
  manager: RuleManager<Subject>,
  file: StatsFile,
  items?: ReadonlySet<string>,
): void {
  const [problem] = statsProblems(file, items)
  if (problem) throw new Error(`${file.id} ${problem.message}. ${problem.fix}`)
  manager.registerAction(
    'stats.earn',
    ({ simulation, memory, player }, params) => earn(simulation, file, memory, params['id'] as string, player),
    actions['stats.earn'],
  )
}
