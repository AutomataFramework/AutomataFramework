import {
  type RuleManager,
  type RuleMemory,
  envelope,
  field,
  flagOf,
  itemCountOf,
  removeItem,
  setFlag,
} from '@automataframework/core'
import { z } from 'zod'
import { iconIssues } from '../items/icons.ts'
import { fileIssues, requireValid } from '../lib/file-issues.ts'
import { actions } from './actions.ts'

const name = z.string().min(1)
const node = z.strictObject({
  id: field(name, { label: 'Id' }),
  name: field(name, { label: 'Name', control: 'words' }),
  says: field(name.optional(), { label: 'Explanation', control: 'words' }),
  icon: field(name, { label: 'Picture', reference: 'image' }),
  cost: field(z.int().min(1), { label: 'Cost', unit: 'count' }),
  needs: field(z.array(name).optional(), { label: 'Needs' }),
  at: z.strictObject({
    column: field(z.int().nonnegative(), { label: 'Column', unit: 'tile' }),
    row: field(z.int().nonnegative(), { label: 'Row', unit: 'tile' }),
  }),
})

/** Validates skill definitions. */
export const skillsSchema = z
  .strictObject({
    ...envelope('skills', 1, name),
    points: field(name, { label: 'Item to pay with' }),
    nodes: z.array(node),
  })
  .superRefine(({ nodes }, check) => {
    const issue = (path: (string | number)[], message: string, fix: string) =>
      check.addIssue({ code: 'custom', path: ['nodes', ...path], message, params: { fix } })
    const cells = new Map<string, string>()
    const indexed = new Map<string, number>()
    for (const [index, { id, at }] of nodes.entries()) {
      if (indexed.has(id)) issue([index, 'id'], `repeats the skill id "${id}"`, 'Give each skill its own id.')
      indexed.set(id, index)
      const cell = `${at.column},${at.row}`
      if (cells.has(cell))
        issue([index, 'at'], `puts "${id}" in the same cell as "${cells.get(cell)}"`, 'Change its column or row.')
      cells.set(cell, id)
    }
    const visiting = new Set<string>()
    const done = new Set<string>()
    const visit = (index: number) => {
      const skill = nodes[index]!
      visiting.add(skill.id)
      return { index, skill, links: (skill.needs ?? []).entries() }
    }
    for (const [index, skill] of nodes.entries()) {
      if (done.has(skill.id)) continue
      const stack = [visit(index)]
      while (stack.length) {
        const current = stack.at(-1)!
        const next = current.links.next()
        if (next.done) {
          visiting.delete(current.skill.id)
          done.add(current.skill.id)
          stack.pop()
          continue
        }
        const [at, id] = next.value
        const path = [current.index, 'needs', at]
        const target = indexed.get(id)
        if (target === undefined) issue(path, `names an unknown skill "${id}"`, 'Use a skill id in this file.')
        else if (visiting.has(id))
          issue(
            path,
            `makes "${id}" need itself through "${current.skill.id}"`,
            `Remove "${id}" from "needs" on "${current.skill.id}".`,
          )
        else if (!done.has(id)) stack.push(visit(target))
      }
    }
  })

/** Lists skills and their unlock requirements. */
export type SkillsFile = z.infer<typeof skillsSchema>
/** Describes a skill's availability and unlock state. */
export type SkillStatus = 'locked' | 'open' | 'unlocked'

/**
 * Reports invalid skills and asset references.
 * @param file - Skill definitions.
 * @param items - Available item IDs.
 * @param images - Available image IDs.
 */
export function skillsProblems(file: SkillsFile, items?: ReadonlySet<string>, images?: ReadonlySet<string>) {
  const problems = fileIssues(skillsSchema, file)
  if (problems.length) return problems
  if (images) problems.push(...iconIssues('nodes', file.nodes, images))
  if (items && !items.has(file.points))
    problems.push({
      path: ['points'],
      message: `names an unknown points item "${file.points}"`,
      fix: 'Set "points" to an item in a listed items file.',
    })
  return problems
}

/**
 * Checks progress towards unlocking a skill.
 * @param file - Skill definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Skill ID.
 */
export function skillStatus(file: SkillsFile, memory: RuleMemory, id: string): SkillStatus {
  const skill = file.nodes.find((one) => one.id === id)
  if (!skill) return 'locked'
  if (flagOf(memory, `skill.${id}`)) return 'unlocked'
  return skill.needs?.some((need) => !flagOf(memory, `skill.${need}`)) ? 'locked' : 'open'
}

/**
 * Attempts to unlock a skill under its requirements.
 * @param file - Skill definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Skill ID.
 */
export function unlockSkill(file: SkillsFile, memory: RuleMemory, id: string): boolean {
  const skill = file.nodes.find((one) => one.id === id)
  if (!skill || skillStatus(file, memory, id) !== 'open' || itemCountOf(memory, file.points) < skill.cost) return false
  removeItem(memory, file.points, skill.cost)
  setFlag(memory, `skill.${id}`, true)
  return true
}

/**
 * Registers skill actions after checking item references.
 * @param manager - Rule manager receiving the actions.
 * @param file - Skill definitions.
 * @param items - Available item IDs.
 */
export function registerSkillActions<Subject>(
  manager: RuleManager<Subject>,
  file: SkillsFile,
  items?: ReadonlySet<string>,
): void {
  requireValid(skillsProblems(file, items))
  for (const skill of file.nodes) manager.registerTrigger(`skill.${skill.id}`)
  manager.registerAction(
    'skills.unlock',
    (event, params) => {
      const id = params['id'] as string
      if (unlockSkill(file, event.memory, id)) manager.fire(event.simulation, event.memory, `skill.${id}`, event)
    },
    actions['skills.unlock'],
    { player: true },
  )
}
