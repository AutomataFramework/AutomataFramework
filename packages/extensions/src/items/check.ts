import type { Extension, ListedFile } from '@automataframework/core'
import { values, placed, images, parameter } from '../lib/check.ts'
import { type ItemsFile, itemsProblems } from './items.ts'
export const check: NonNullable<Extension['check']> = {
  files(files, manifest) {
    return files.flatMap((file) => {
      if (file.kind !== 'items') return []
      const data = file.value as ItemsFile
      return placed(file, itemsProblems(data, images(manifest)))
    })
  },
  *triggers(file) {
    if (file.kind !== 'items') return
    for (const { id, use } of (file.value as ItemsFile).items) if (use) yield `item.${id}`
  },
  *words(file) {
    if (file.kind !== 'items') return
    const data = file.value as ItemsFile
    for (const list of [data.kinds, data.slots, data.stats]) for (const row of list ?? []) yield row.label
    for (const row of data.items) {
      yield row.name
      if (row.says) yield row.says
    }
  },
  action(name, params, files) {
    const missing = (key: string, kind: string, fix: string) =>
      parameter(key, `No ${kind} named "${params[key]}" is listed.`, fix)
    if (name.startsWith('items.') || name === 'equipment.equip' || name === 'equipment.unequip') {
      const packs = values<ItemsFile>(files, 'items')
      if (name === 'equipment.unequip') {
        if (!packs.some((pack) => pack.slots?.some((slot) => slot.id === params['slot'])))
          return missing('slot', 'slot', 'Use a slot from a listed items file.')
      } else if (!packs.some((pack) => pack.items.some((item) => item.id === params['id'])))
        return missing('id', 'item', 'Use an item from a listed items file.')
    }

    return []
  },
}

export function itemIds(files: readonly ListedFile[]) {
  return new Set(values<ItemsFile>(files, 'items').flatMap((pack) => pack.items.map((item) => item.id)))
}
