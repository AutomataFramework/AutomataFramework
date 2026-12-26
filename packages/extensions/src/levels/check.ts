import { type Extension, type RulesFile } from '@automataframework/core'
import { parameter, hasId } from '../lib/check.ts'
import type { PlacesFile } from './schema.ts'
export const check: NonNullable<Extension['check']> = {
  *words(file) {
    if (file.kind === 'places') for (const sign of (file.value as PlacesFile).signs) yield sign.words
    if (file.kind === 'rules')
      for (const rule of (file.value as RulesFile).rules)
        for (const action of [...rule.then, ...(rule.else ?? [])])
          if (action.type === 'custom' && action.name === 'signs.show') {
            const value = action.params?.['words']
            if (typeof value === 'string' && value) yield value
          }
  },
  action(name, params, files) {
    if (name === 'levels.change' && 'to' in params) {
      const { to, arrive } = params
      const room = files.find((one) => one.kind === 'places' && (one.value as { id: string }).id === to)
      if (!room)
        return parameter('to', `No places file named "${to}" is listed.`, 'Set "to" to the id of a listed places file.')
      else if (!hasId(room, 'doors', arrive))
        return parameter('arrive', `"${to}" has no door "${arrive}".`, `Set "arrive" to a door id in ${room.path}.`)
    }

    return []
  },
}
