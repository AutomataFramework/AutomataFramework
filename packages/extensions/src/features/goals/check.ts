import type { Extension } from '@automataframework/core'
import { parameter, hasId } from '../../lib/check.ts'
import type { GoalsFile } from './schema.ts'
export const check: NonNullable<Extension['check']> = {
  *words(file) {
    if (file.kind === 'goals') for (const goal of (file.value as GoalsFile).goals) yield goal.words
  },
  action(name, params, files) {
    if (name === 'goals.complete' && 'id' in params) {
      const { id } = params
      if (!files.some((one) => one.kind === 'goals' && hasId(one, 'goals', id)))
        return parameter('id', `No goal named "${id}" is listed.`, 'Set "id" to a goal in a listed goals file.')
    }

    return []
  },
}
