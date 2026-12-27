import type { RuleMemory } from '../world/types.ts'
export type { RuleMemory }

/** Creates empty stores for qualities, inventory and fired rules. */
export const createRuleMemory = (): RuleMemory => ({ qualities: {}, items: {}, fired: {} })

// Define an own value even for "__proto__", including after a save has gone through JSON.parse.
export function writeFact<Value>(table: Record<string, Value>, name: string, value: Value): void {
  Object.defineProperty(table, name, { value, enumerable: true, writable: true, configurable: true })
}

/**
 * Reads a named numeric or boolean quality.
 * @param memory - Rule memory to read.
 * @param name - Quality name.
 */
export const qualityOf = (memory: RuleMemory, name: string): number | boolean =>
  Object.hasOwn(memory.qualities, name) ? (memory.qualities[name] ?? 0) : 0

/**
 * Reads a named flag.
 * @param memory - Rule memory to read.
 * @param name - Flag name.
 */
export const flagOf = (memory: RuleMemory, name: string): boolean => qualityOf(memory, name) === true

/**
 * Returns the quantity of an inventory item.
 * @param memory - Rule memory to read.
 * @param name - Item name.
 */
export const itemCountOf = (memory: RuleMemory, name: string): number =>
  Object.hasOwn(memory.items, name) ? (memory.items[name] ?? 0) : 0

/**
 * Sets a named quality in rule memory.
 * @param memory - Rule memory to update.
 * @param name - Quality name.
 * @param value - Replacement value.
 */
export function setQuality(memory: RuleMemory, name: string, value: number | boolean): void {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('A quality needs a finite number.')
  writeFact(memory.qualities, name, value)
}

/**
 * Changes a numeric quality by a relative amount.
 * @param memory - Rule memory to update.
 * @param name - Quality name.
 * @param by - Amount to add.
 */
export function addQuality(memory: RuleMemory, name: string, by: number): void {
  const before = qualityOf(memory, name)
  setQuality(memory, name, (typeof before === 'number' ? before : 0) + by)
}

/**
 * Sets a boolean flag in rule memory.
 * @param memory - Rule memory to update.
 * @param name - Flag name.
 * @param value - New flag state.
 */
export const setFlag = (memory: RuleMemory, name: string, value: boolean): void => setQuality(memory, name, value)

function checkedCount(count: number): number {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Use a whole item count of zero or more.')
  return count
}

/**
 * Adds units of an inventory item.
 * @param memory - Rule memory to update.
 * @param name - Item name.
 * @param count - Quantity to add.
 */
export function addItem(memory: RuleMemory, name: string, count = 1): void {
  writeFact(memory.items, name, checkedCount(itemCountOf(memory, name) + checkedCount(count)))
}

/**
 * Removes units of an inventory item.
 * @param memory - Rule memory to update.
 * @param name - Item name.
 * @param count - Quantity to remove.
 */
export function removeItem(memory: RuleMemory, name: string, count = 1): void {
  writeFact(memory.items, name, Math.max(0, itemCountOf(memory, name) - checkedCount(count)))
}
