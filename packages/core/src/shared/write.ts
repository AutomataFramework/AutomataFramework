import type { SharedKey, Simulation } from '../engine/types.ts'

export function writeStore(
  simulation: Simulation,
  key: SharedKey<unknown>,
  kind: 'atom' | 'map' | 'nested',
  fields: readonly string[],
  next: unknown,
) {
  const store = simulation.shared(key) as {
    get(): unknown
    set(value: unknown): void
    setKey(key: string, value: unknown): void
  }
  if (kind === 'nested' && fields.length) return store.setKey(fields.join('.'), next)
  function copy(current: unknown, index: number): unknown {
    const field = fields[index]
    if (field === undefined) return next
    const record = current as Record<string, unknown>
    const child = copy(record[field], index + 1)
    return Array.isArray(current) ? current.with(Number(field), child) : { ...record, [field]: child }
  }
  const root = store.get()
  const first = fields[0]
  if (kind === 'map' && first !== undefined)
    return store.setKey(first, copy((root as Record<string, unknown>)[first], 1))
  store.set(copy(root, 0))
}
