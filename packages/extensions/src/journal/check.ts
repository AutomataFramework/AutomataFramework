import type { Extension } from '@automataframework/core'
import { parameter, hasId } from '../lib/check.ts'
import type { GoalsFile } from './schema.ts'
export const check: NonNullable<Extension['check']> = {
  *words(file) {
    if (file.kind === 'goals') for (const goal of (file.value as GoalsFile).goals) yield goal.words
  },
  action(name, params, files) {
    const key = name === 'objective' ? 'goal' : name === 'goals.complete' ? 'id' : undefined
    if (!key || !(key in params)) return []
    const goal = params[key]
    if (!files.some((one) => one.kind === 'goals' && hasId(one, 'goals', goal)))
      return parameter(key, `No goal named "${goal}" is listed.`, `Set "${key}" to a goal in a listed goals file.`)
    return []
  },
}
