import { type ContentKind, contentValue, readContent } from '@automataframework/core'
import { skillsSchema } from '../../src/entries/skills.ts'
import { recipesKind, shopKind } from '../../src/entries/trade.ts'
import { statsSchema } from '../../src/entries/stats.ts'
import { mapKind } from '../../src/entries/maps.ts'
import { itemsSchema } from '../../src/entries/items.ts'
import { pathsKind } from '../../src/entries/paths.ts'
import { brainKind } from '../../src/entries/brains.ts'
import { placesSchema } from '../../src/entries/levels.ts'
import { goalsSchema } from '../../src/entries/goals.ts'

/** Reads a file of any format, as a game does. */
const reader = <Value>(kind: ContentKind<Value>) => ({
  parse: (file: unknown) => contentValue(kind, file),
  safeParse: (file: unknown) => ({ success: readContent(kind, file).ok }),
})
export const kinds = {
  skills: skillsSchema,
  shop: reader(shopKind),
  recipes: reader(recipesKind),
  stats: statsSchema,
  map: reader(mapKind),
  items: itemsSchema,
  paths: reader(pathsKind),
  brain: reader(brainKind),
  places: placesSchema,
  goals: goalsSchema,
}
