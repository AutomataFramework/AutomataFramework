/** Keep this in state.game. A save needs only these three plain tables. */
export type RuleMemory = {
  qualities: Record<string, number | boolean>
  items: Record<string, number>
  fired: Record<string, number>
}

export const createRuleMemory = (): RuleMemory => ({ qualities: {}, items: {}, fired: {} })

// Define an own value even for "__proto__", including after a save has gone through JSON.parse.
export function writeFact<Value>(table: Record<string, Value>, name: string, value: Value): void {
  Object.defineProperty(table, name, { value, enumerable: true, writable: true, configurable: true })
}

export const qualityOf = (memory: RuleMemory, name: string): number | boolean =>
  Object.hasOwn(memory.qualities, name) ? (memory.qualities[name] ?? 0) : 0

export const flagOf = (memory: RuleMemory, name: string): boolean => qualityOf(memory, name) === true

export const itemCountOf = (memory: RuleMemory, name: string): number =>
  Object.hasOwn(memory.items, name) ? (memory.items[name] ?? 0) : 0

export function setQuality(memory: RuleMemory, name: string, value: number | boolean): void {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('A quality needs a finite number.')
  writeFact(memory.qualities, name, value)
}

export function addQuality(memory: RuleMemory, name: string, by: number): void {
  const before = qualityOf(memory, name)
  setQuality(memory, name, (typeof before === 'number' ? before : 0) + by)
}

export const setFlag = (memory: RuleMemory, name: string, value: boolean): void => setQuality(memory, name, value)

function checkedCount(count: number): number {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Use a whole item count of zero or more.')
  return count
}

export function addItem(memory: RuleMemory, name: string, count = 1): void {
  writeFact(memory.items, name, checkedCount(itemCountOf(memory, name) + checkedCount(count)))
}

export function removeItem(memory: RuleMemory, name: string, count = 1): void {
  writeFact(memory.items, name, Math.max(0, itemCountOf(memory, name) - checkedCount(count)))
}
