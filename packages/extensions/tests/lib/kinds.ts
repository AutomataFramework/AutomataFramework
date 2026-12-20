import { skillsSchema } from '../../src/entries/skills.ts'
import { shopSchema } from '../../src/entries/trade.ts'
import { recipesSchema } from '../../src/entries/trade.ts'
import { statsSchema } from '../../src/entries/stats.ts'
import { mapSchema } from '../../src/entries/maps.ts'
import { itemsSchema } from '../../src/entries/items.ts'
import { pathsSchema } from '../../src/entries/paths.ts'
import { brainSchema } from '../../src/entries/brains.ts'
import { placesSchema } from '../../src/entries/levels.ts'
import { goalsSchema } from '../../src/entries/goals.ts'
export const kinds = {
  skills: skillsSchema,
  shop: shopSchema,
  recipes: recipesSchema,
  stats: statsSchema,
  map: mapSchema,
  items: itemsSchema,
  paths: pathsSchema,
  brain: brainSchema,
  places: placesSchema,
  goals: goalsSchema,
}
