import {
  type Simulation,
  hudEvent,
  clamp,
  type RuleManager,
  type RuleMemory,
  envelope,
  field,
  addItem,
  removeItem,
  itemCountOf,
  addQuality,
  flagOf,
  setFlag,
} from '@automataframework/core'
import { z } from 'zod'
import { iconIssues } from './icons.ts'
import { fileIssues, requireValid } from '../lib/file-issues.ts'
import { actions } from './actions.ts'

const identifier = z.string().min(1)
const ownId = field(identifier, { label: 'Id' })
const ownName = field(identifier, { label: 'Name', control: 'words' })
const labels = z.array(z.strictObject({ id: ownId, label: ownName }))
/** Validates inventory item definitions. */
export const itemsSchema = z
  .strictObject({
    ...envelope('items', 1, identifier),
    kinds: labels,
    slots: labels.optional(),
    stats: labels.optional(),
    items: z.array(
      z.strictObject({
        id: ownId,
        name: ownName,
        icon: field(identifier, { label: 'Picture', reference: 'image' }),
        kind: field(identifier, { label: 'Kind' }),
        stack: field(z.int().min(1), { label: 'Most to hold', unit: 'count' }),
        says: field(identifier.optional(), { label: 'Explanation', control: 'words' }),
        slot: field(identifier.optional(), { label: 'Slot' }),
        stats: field(z.record(identifier, z.int()).optional(), {
          label: 'Stats',
          unitless: 'What a stat counts is up to the game',
        }),
        use: z.strictObject({ spends: field(z.boolean().optional(), { label: 'Used up' }) }).optional(),
      }),
    ),
  })
  .superRefine((file, check) => {
    const issue = (path: (string | number)[], message: string, fix: string) =>
      check.addIssue({ code: 'custom', path, message, params: { fix } })
    function ids(list: 'kinds' | 'slots' | 'stats' | 'items') {
      const seen = new Set<string>()
      for (const [index, { id }] of (file[list] ?? []).entries()) {
        if (seen.has(id))
          issue([list, index, 'id'], `repeats the id "${id}"`, `Give each entry in "${list}" its own id.`)
        seen.add(id)
      }
      return seen
    }
    ids('items')
    const kinds = ids('kinds')
    const slots = ids('slots')
    const stats = ids('stats')
    for (const [index, item] of file.items.entries()) {
      if (!kinds.has(item.kind))
        issue(['items', index, 'kind'], `names an unknown kind "${item.kind}"`, 'Use an id from "kinds".')
      if (item.slot && !slots.has(item.slot))
        issue(['items', index, 'slot'], `names an unknown slot "${item.slot}"`, 'Use an id from "slots".')
      for (const stat of Object.keys(item.stats ?? {}))
        if (!stats.has(stat))
          issue(['items', index, 'stats', stat], `names an unknown stat "${stat}"`, 'Use an id from "stats".')
    }
  })
/** Stores the items available to the game. */
export type ItemsFile = z.infer<typeof itemsSchema>
/** Describes one inventory entry. */
export type Item = ItemsFile['items'][number]
/**
 * Finds an item definition by ID.
 * @param file - Item definitions.
 * @param id - Item ID to find.
 */
export const itemOf = (file: ItemsFile, id: string): Item | undefined => file.items.find((item) => item.id === id)

/**
 * Adds items subject to inventory limits.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Item to give.
 * @param count - Quantity requested.
 */
export function giveItem(file: ItemsFile, memory: RuleMemory, id: string, count = 1): number {
  const item = itemOf(file, id)
  if (!item || !Number.isSafeInteger(count) || count <= 0) return 0
  const added = clamp(item.stack - itemCountOf(memory, id), 0, count)
  if (added) addItem(memory, id, added)
  return added
}

/**
 * Takes items from the player's inventory.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Item to take.
 * @param count - Quantity requested.
 */
export function takeItem(file: ItemsFile, memory: RuleMemory, id: string, count = 1): boolean {
  const item = itemOf(file, id)
  if (!item || !Number.isSafeInteger(count) || count <= 0 || itemCountOf(memory, id) < count) return false
  if (item.slot && itemCountOf(memory, id) === count && equippedIn(file, memory, item.slot) === item)
    unequip(file, memory, item.slot)
  removeItem(memory, id, count)
  return true
}

/**
 * Reports invalid items and missing image references.
 * @param file - Item definitions.
 * @param images - Available image IDs.
 */
export function itemsProblems(file: ItemsFile, images?: ReadonlySet<string>) {
  const problems = fileIssues(itemsSchema, file)
  if (problems.length) return problems
  if (images) problems.push(...iconIssues('items', file.items, images))
  return problems
}

/**
 * Lists held items and quantities, optionally filtered by kind.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param kind - Item category to include.
 */
export function heldItems(file: ItemsFile, memory: RuleMemory, kind?: string): { item: Item; count: number }[] {
  return file.items.flatMap((item) => {
    const count = itemCountOf(memory, item.id)
    return count && (kind === undefined || kind === item.kind) ? [{ item, count }] : []
  })
}

/**
 * Finds the item occupying an equipment slot.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param slot - Slot to inspect.
 */
export function equippedIn(file: ItemsFile, memory: RuleMemory, slot: string): Item | undefined {
  return file.items.find((item) => item.slot === slot && flagOf(memory, `equip.${slot}.${item.id}`))
}

function changes(before?: Item, after?: Item): Record<string, number> {
  const delta = new Map<string, number>(Object.entries(after?.stats ?? {}))
  for (const [stat, value] of Object.entries(before?.stats ?? {})) delta.set(stat, (delta.get(stat) ?? 0) - value)
  return Object.fromEntries([...delta].filter(([, value]) => value !== 0))
}

/**
 * Computes the changes from equipping an item.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Candidate equipment ID.
 */
export function equipChange(file: ItemsFile, memory: RuleMemory, id: string): Record<string, number> {
  const item = itemOf(file, id)
  return item?.slot ? changes(equippedIn(file, memory, item.slot), item) : {}
}

function wear(memory: RuleMemory, before?: Item, after?: Item): void {
  if (before === after) return
  if (before) setFlag(memory, `equip.${before.slot}.${before.id}`, false)
  if (after) setFlag(memory, `equip.${after.slot}.${after.id}`, true)
  for (const [stat, value] of Object.entries(changes(before, after))) addQuality(memory, `stat.${stat}`, value)
}

/**
 * Attempts to equip a held item in its slot.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Item to equip.
 */
export function equip(file: ItemsFile, memory: RuleMemory, id: string): boolean {
  const item = itemOf(file, id)
  if (!item?.slot || !itemCountOf(memory, id)) return false
  wear(memory, equippedIn(file, memory, item.slot), item)
  return true
}

/**
 * Removes equipment from a slot.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param slot - Slot to clear.
 */
export function unequip(file: ItemsFile, memory: RuleMemory, slot: string): boolean {
  const item = equippedIn(file, memory, slot)
  if (!item) return false
  wear(memory, item)
  return true
}

/**
 * Attempts to equip or use an inventory item.
 * @param simulation - Simulation that owns the state.
 * @param file - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param id - Item to use.
 */
export function useItem(
  simulation: Simulation,
  file: ItemsFile,
  memory: RuleMemory,
  id: string,
): 'equipped' | 'used' | 'nothing' {
  const item = itemOf(file, id)
  if (!item || !itemCountOf(memory, id)) return 'nothing'
  if (item.slot) return equip(file, memory, id) ? 'equipped' : 'nothing'
  if (!item.use) return 'nothing'
  if (item.use.spends) takeItem(file, memory, id)
  hudEvent(simulation, 'use')
  return 'used'
}

/**
 * Registers inventory operations as rule actions.
 * @param manager - Rule manager receiving the actions.
 * @param file - Item definitions.
 */
export function registerItemActions<Subject>(manager: RuleManager<Subject>, file: ItemsFile): void {
  requireValid(itemsProblems(file))
  for (const item of file.items) if (item.use) manager.registerTrigger(`item.${item.id}`)
  const player = { player: true } as const
  for (const name of ['items.give', 'items.take', 'items.drop'] as const) {
    const change = name === 'items.give' ? giveItem : takeItem
    manager.registerAction(
      name,
      ({ memory }, params) => change(file, memory, params['id'] as string, params['count'] as number | undefined),
      actions[name],
      name === 'items.drop' ? player : undefined,
    )
  }
  manager.registerAction(
    'items.use',
    (event, params) => {
      const id = params['id'] as string
      if (useItem(event.simulation, file, event.memory, id) === 'used')
        manager.fire(event.simulation, event.memory, `item.${id}`, event)
    },
    actions['items.use'],
    player,
  )
  manager.registerAction(
    'equipment.equip',
    ({ memory }, params) => equip(file, memory, params['id'] as string),
    actions['equipment.equip'],
    player,
  )
  manager.registerAction(
    'equipment.unequip',
    ({ memory }, params) => unequip(file, memory, params['slot'] as string),
    actions['equipment.unequip'],
    player,
  )
}
