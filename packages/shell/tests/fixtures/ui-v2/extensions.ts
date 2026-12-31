import { goals } from '../../../../extensions/src/entries/goals.ts'
import { items } from '../../../../extensions/src/entries/items.ts'
import { journal } from '../../../../extensions/src/entries/journal.ts'
import { levels } from '../../../../extensions/src/entries/levels.ts'
import { life } from '../../../../extensions/src/entries/life.ts'
import { maps } from '../../../../extensions/src/entries/maps.ts'
import { skills } from '../../../../extensions/src/entries/skills.ts'
import { stats } from '../../../../extensions/src/entries/stats.ts'
import { trade } from '../../../../extensions/src/entries/trade.ts'
import { z } from 'zod'

const shop = z.strictObject({ type: z.literal('shop'), id: z.string() })
export const extensions = [items, life, levels, maps, goals, journal, skills, stats, { ...trade, tabs: { shop } }]
