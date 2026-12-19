import { z } from 'zod'
import { notice } from '../popups/popups.ts'
import type { RuleManager } from '../rules/manager.ts'
import { type RuleMemory, flagOf, itemCountOf, qualityOf, setFlag } from '../rules/memory.ts'
import { frameworkActionParams } from '../rule-parameters/parameters.ts'

const identifier = z.string().min(1)
const count = z.strictObject({
  id: identifier,
  label: identifier,
  shows: identifier.optional(),
  quality: identifier.optional(),
  item: identifier.optional(),
})
const achievement = z.strictObject({
  id: identifier,
  name: identifier,
  says: identifier.optional(),
  icon: identifier.optional(),
  hidden: z.boolean().optional(),
})
const stats = z.strictObject({
  format: z.literal(1),
  kind: z.literal('stats'),
  id: identifier,
  counts: z.array(count),
  achievements: z.array(achievement),
})
export type StatsFile = z.infer<typeof stats>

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

export const statsSchema = stats.superRefine((file, check) => {
  for (const { path, message, fix } of statsProblems(file))
    check.addIssue({ code: 'custom', path, message, params: { fix } })
})

/** The shell resolves a shows path against the whole state. */
export function statCount(file: StatsFile, memory: RuleMemory, id: string): number | null {
  const entry = file.counts.find((one) => one.id === id)
  if (entry?.item) return itemCountOf(memory, entry.item)
  if (!entry?.quality) return null
  const value = qualityOf(memory, entry.quality)
  return typeof value === 'number' ? value : null
}

export function earned(file: StatsFile, memory: RuleMemory, id: string): boolean {
  return file.achievements.some((one) => one.id === id) && flagOf(memory, `achievement.${id}`)
}

export function earn(file: StatsFile, memory: RuleMemory, id: string, player?: number): boolean {
  const entry = file.achievements.find((one) => one.id === id)
  const flag = `achievement.${id}`
  if (!entry || flagOf(memory, flag)) return false
  setFlag(memory, flag, true)
  notice('achievementEarned', { icon: entry.icon, fills: { name: entry.name }, player })
  return true
}

export function registerStatActions<Subject>(
  manager: RuleManager<Subject>,
  file: StatsFile,
  items?: ReadonlySet<string>,
): void {
  const [problem] = statsProblems(file, items)
  if (problem) throw new Error(`${file.id} ${problem.message}. ${problem.fix}`)
  manager.registerAction(
    'stats.earn',
    ({ memory, player }, params) => earn(file, memory, params['id'] as string, player),
    frameworkActionParams['stats.earn'],
  )
}
