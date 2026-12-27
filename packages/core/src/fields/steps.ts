import { isObject } from '../lib/json.ts'

/** Changes one value of a file. A value of another shape comes back as it is, so the schema can say what is wrong. */
export type FieldChange = (value: unknown) => unknown

/**
 * Changes the named fields of a record. A field that is not there stays away.
 * @param changes - Field transformations by name.
 */
export const changeFields =
  (changes: Readonly<Record<string, FieldChange>>): FieldChange =>
  (record) => {
    if (!isObject(record)) return record
    return Object.fromEntries(
      Object.entries(record).map(([name, value]) => [
        name,
        Object.hasOwn(changes, name) ? changes[name]!(value) : value,
      ]),
    )
  }

/**
 * Changes every item of a list, or every value of a record.
 * @param change - Transformation for each value.
 */
export const changeEach =
  (change: FieldChange): FieldChange =>
  (items) => {
    if (Array.isArray(items)) return items.map(change)
    if (!isObject(items)) return items
    return Object.fromEntries(Object.entries(items).map(([name, value]) => [name, change(value)]))
  }

/** The noun for `withIds` in a list of mixed records: `text-2`, `button-3`. */
export const byType = ({ type }: Readonly<Record<string, unknown>>): string => String(type)

/**
 * Gives an id to every record of a list that has none, made of `noun` and its place: `line-3`. Two machines give the
 * same ids, and a second run changes nothing. `noun` may read the record, and `change` runs on each one.
 * @param noun - ID prefix or function choosing it.
 * @param change - Transformation for each record.
 */
export const withIds =
  (
    noun: string | ((record: Readonly<Record<string, unknown>>) => string),
    change: FieldChange = (item) => item,
  ): FieldChange =>
  (list) => {
    if (!Array.isArray(list)) return list
    const taken = new Set(list.map((item) => (isObject(item) ? item.id : undefined)))
    return list.map((item, index) => {
      if (!isObject(item) || item.id !== undefined) return change(item)
      const first = (typeof noun === 'string' ? noun : noun(item)) + '-' + (index + 1)
      let id = first
      for (let turn = 2; taken.has(id); turn++) id = first + '-' + turn
      taken.add(id)
      return change({ id, ...item })
    })
  }
